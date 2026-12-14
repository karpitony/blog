import { NextRequest, NextResponse } from 'next/server';
import { collectPreviewUrls } from '@/content/preview-urls';
import { fetchPreviewHtml } from '@/libs/fetchPreviewHtml';
import { parsePreviewUrl } from '@/libs/ogPreviewUrl';
import previewUrls from '@/public/og-urls.json';

export const runtime = 'nodejs';

const publishedUrls = new Set(previewUrls);

interface OgData {
  title: string;
  description: string;
  image: string;
  favicon: string;
  siteName: string;
}

function extractMetaContent(html: string, property: string): string {
  // Match both property="og:..." and name="..." patterns
  const patterns = [
    new RegExp(`<meta[^>]*property=["']${property}["'][^>]*content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*property=["']${property}["']`, 'i'),
    new RegExp(`<meta[^>]*name=["']${property}["'][^>]*content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*name=["']${property}["']`, 'i'),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1];
  }
  return '';
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1]?.trim() || '';
}

function resolveUrl(base: URL, relative: string): string {
  return relative ? (parsePreviewUrl(relative, base)?.href ?? '') : '';
}

export async function GET(request: NextRequest) {
  const value = request.nextUrl.searchParams.get('url');
  const url = value && parsePreviewUrl(value);

  if (!url) {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  const allowedUrls =
    process.env.NODE_ENV === 'development' ? await collectPreviewUrls(true) : publishedUrls;
  if (!allowedUrls.has(url.href)) {
    return NextResponse.json({ error: 'Preview is unavailable' }, { status: 404 });
  }

  try {
    const html = await fetchPreviewHtml(url);

    const ogImage = extractMetaContent(html, 'og:image');
    const favicon =
      html.match(/<link[^>]*rel=["'](?:icon|shortcut icon)["'][^>]*href=["']([^"']*)["']/i)?.[1] ||
      '/favicon.ico';

    const data: OgData = {
      title:
        extractMetaContent(html, 'og:title') ||
        extractMetaContent(html, 'twitter:title') ||
        extractTitle(html),
      description:
        extractMetaContent(html, 'og:description') ||
        extractMetaContent(html, 'twitter:description') ||
        extractMetaContent(html, 'description'),
      image: resolveUrl(url, ogImage),
      favicon: resolveUrl(url, favicon),
      siteName: extractMetaContent(html, 'og:site_name') || url.hostname,
    };

    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Preview is unavailable' },
      { status: 502, headers: { 'Cache-Control': 'public, s-maxage=300' } },
    );
  }
}
