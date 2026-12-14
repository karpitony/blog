import { lookup } from 'node:dns';
import { get as httpGet, type IncomingMessage } from 'node:http';
import { get as httpsGet } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const nonPublicAddresses = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const) {
  nonPublicAddresses.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const) {
  nonPublicAddresses.addSubnet(network, prefix, 'ipv6');
}
const ipv6GlobalUnicast = new BlockList();
ipv6GlobalUnicast.addSubnet('2000::', 3, 'ipv6');

const lookupPublicAddress: LookupFunction = (hostname, options, callback) => {
  // Connect only to addresses from this DNS result.
  lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0);
    const publicAddresses = addresses.filter(({ address, family }) =>
      family === 4
        ? !nonPublicAddresses.check(address, 'ipv4')
        : ipv6GlobalUnicast.check(address, 'ipv6') && !nonPublicAddresses.check(address, 'ipv6'),
    );
    const [first] = publicAddresses;
    if (!first) return callback(new Error('No public IP address'), '', 0);
    if (options.all) return callback(null, publicAddresses);
    callback(null, first.address, first.family);
  });
};

const MAX_HTML_BYTES = 512 * 1024;

export async function fetchPreviewHtml(url: URL): Promise<string> {
  // Literal IPs bypass the HTTP client's DNS lookup.
  if (url.hostname.startsWith('[') || isIP(url.hostname) || !url.hostname.includes('.')) {
    throw new Error('A public hostname is required');
  }

  const get = url.protocol === 'https:' ? httpsGet : httpGet;
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    get(
      url,
      {
        agent: false,
        lookup: lookupPublicAddress,
        signal: AbortSignal.timeout(6000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Yuniversebot/1.0; +https://yunseok.vercel.app)',
          Accept: 'text/html, application/xhtml+xml',
          'Accept-Encoding': 'identity',
        },
      },
      resolve,
    ).once('error', reject);
  });

  try {
    const status = response.statusCode ?? 0;
    const contentType = response.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
    const encoding = response.headers['content-encoding'];
    if (
      status < 200 ||
      status >= 300 ||
      (contentType !== 'text/html' && contentType !== 'application/xhtml+xml') ||
      (encoding && encoding !== 'identity') ||
      Number(response.headers['content-length']) > MAX_HTML_BYTES
    ) {
      throw new Error('Unsupported preview response');
    }

    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response) {
      bytes += chunk.length;
      if (bytes > MAX_HTML_BYTES) throw new Error('Preview HTML is too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    response.destroy();
  }
}
