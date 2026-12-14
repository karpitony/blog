export function parsePreviewUrl(value: string, base?: URL): URL | null {
  try {
    const url = new URL(value, base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) {
      return null;
    }
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}
