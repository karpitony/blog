import type { Element } from 'hast';

/**
 * 마크다운 전처리: <!-- og --> / <!-- og-only --> / <!-- no-og --> 코멘트를 처리
 *
 * - `<!-- og -->URL` → 원래 링크 유지 + 아래에 카드 표시
 * - `<!-- og-only -->URL` → 카드만 표시 (원래 링크 숨김)
 * - `<!-- no-og -->` → 다음 베어 URL의 자동 카드 렌더링 억제
 */
export function preprocessMarkdownForOg(text: string): string {
  // <!-- og-only --> + URL → 카드만 표시 (og-only를 먼저 처리해야 og와 충돌 방지)
  text = text.replace(
    /<!--\s*og-only\s*-->\s*(https?:\/\/[^\s<)\]]+)/gi,
    '<span data-link-preview="$1"></span>',
  );

  // <!-- og --> + URL → 원래 링크 유지 + 카드 아래에 추가
  // no-og 마커로 베어 URL 자동감지 억제 + 별도 블록에 카드 삽입
  text = text.replace(
    /<!--\s*og\s*-->\s*(https?:\/\/[^\s<)\]]+)/gi,
    '<span data-og-control="no-og" style="display:none"></span>$1\n\n<span data-link-preview="$1"></span>',
  );

  // <!-- no-og --> → 자동 감지 억제 마커
  text = text.replace(
    /<!--\s*no-og\s*-->/gi,
    '<span data-og-control="no-og" style="display:none"></span>',
  );

  return text;
}

export function getLinkPreviewMarker(node: Element | undefined): string | undefined {
  const url = node?.properties.dataLinkPreview;
  return typeof url === 'string' ? url : undefined;
}

export function getBarePreviewUrl(node: Element | undefined): string | undefined {
  const children = node?.children.filter(child => {
    if (child.type === 'text') return Boolean(child.value.trim());
    return child.type === 'element' && child.tagName !== 'br';
  });

  if (children?.length !== 1) return;
  const [link] = children;
  if (link.type !== 'element' || link.tagName !== 'a') return;
  const { href } = link.properties;
  const [label] = link.children;
  if (
    typeof href === 'string' &&
    /^https?:\/\//i.test(href) &&
    label?.type === 'text' &&
    label.value === href
  ) {
    return href;
  }
}
