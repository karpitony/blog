import generatePostAndDiaryList from './generate-post-list';
import generateProjectList from './generate-project-list';
import copyOnlyImages from './copy-assets';
import generateImageInfo from './generate-image-info';
import { writePreviewUrls } from './generate-preview-urls';

async function main() {
  const development = process.argv.includes('--development');
  await Promise.all([
    generatePostAndDiaryList(development),
    generateProjectList,
    copyOnlyImages,
    generateImageInfo,
  ]);
  await writePreviewUrls();
}

export default main()
  .then(() => console.log('✅ 모든 작업 완료'))
  .catch(err => {
    console.error('❌ 작업 중 오류 발생:', err);
    process.exit(1);
  });
