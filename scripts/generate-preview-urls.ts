import fs from 'node:fs/promises';
import path from 'node:path';
import { collectPreviewUrls } from '@/content/preview-urls';

export async function writePreviewUrls() {
  const urls = await collectPreviewUrls();
  await fs.writeFile(
    path.join(process.cwd(), 'public/og-urls.json'),
    JSON.stringify([...urls].sort()),
    'utf8',
  );
  console.log('✅ JSON 파일 생성 완료: og-urls.json');
}
