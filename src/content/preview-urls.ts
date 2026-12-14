import fs from 'node:fs/promises';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import { visit } from 'unist-util-visit';
import {
  getBarePreviewUrl,
  getLinkPreviewMarker,
  preprocessMarkdownForOg,
} from '@/libs/ogLinkPreview';
import { parsePreviewUrl } from '@/libs/ogPreviewUrl';
import { findDiaryBySlug, getDiaryList, parseDiaryContent } from './diary.service';
import { generatePostList, readPostData } from './post.service';
import { getProjectData, getProjectList } from './project.service';

const parser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkBreaks)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw);

export async function collectPreviewUrls(includeDrafts = false): Promise<Set<string>> {
  const [{ posts }, { projects }, diaries] = await Promise.all([
    generatePostList({ includeDrafts }),
    getProjectList(),
    getDiaryList(),
  ]);
  const markdown = await Promise.all([
    ...posts.map(async post => (await readPostData(post)).body.join('\n')),
    ...projects.map(async ({ slug }) => (await getProjectData(slug)).body.join('\n')),
    ...diaries.map(async ({ meta }) => {
      const file = await findDiaryBySlug(meta.date);
      return parseDiaryContent(await fs.readFile(file, 'utf8'), file).body.join('\n');
    }),
  ]);

  const urls = new Set<string>();
  for (const body of markdown) {
    const tree = parser.runSync(parser.parse(preprocessMarkdownForOg(body)));
    visit(tree, 'element', node => {
      const candidate = node.tagName === 'span' ? getLinkPreviewMarker(node) : undefined;
      const value = candidate ?? (node.tagName === 'p' ? getBarePreviewUrl(node) : undefined);
      const url = value && parsePreviewUrl(value);
      if (url) urls.add(url.href);
    });
  }
  return urls;
}
