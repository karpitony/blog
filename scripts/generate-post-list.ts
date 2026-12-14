import path from 'path';
import fs from 'fs/promises';
import { generatePostList } from '@/content/post.service';
import { generateDiaryList } from '@/content/diary.service';

async function writeJsonPublic<T>(filename: string, data: T) {
  const filePath = path.join(process.cwd(), 'public', filename);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export default async function generatePostAndDiaryList(development: boolean) {
  const diaryList = await generateDiaryList();
  await writeJsonPublic('diaryList.json', diaryList);
  console.log('✅ JSON 파일 생성 완료: diaryList.json');

  // 개발 서버는 Markdown을 직접 읽어 초고가 공개 JSON에 들어가지 않게 한다.
  if (!development) {
    const postList = await generatePostList();
    await writeJsonPublic('postList.json', postList);
    console.log('✅ JSON 파일 생성 완료: postList.json');
  }
}
