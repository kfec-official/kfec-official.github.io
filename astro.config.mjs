// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import subsetFonts from './scripts/subset-fonts.mjs';

// 배포 주소 설정
// - GitHub Pages: 워크플로(.github/workflows/deploy.yml)가 SITE_URL·BASE_PATH를 자동으로 넣어 줍니다.
// - Vercel: 별도 설정 없이 동작합니다. (자체 도메인을 쓰면 SITE_URL 환경 변수만 지정)
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site =
  process.env.SITE_URL ||
  (vercelHost ? `https://${vercelHost}` : 'http://localhost:4321');
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  // Astro 7부터 기본 공백 처리 방식이 바뀌어(JSX 규칙) 글자 사이 띄어쓰기가 사라지는 곳이 생겨,
  // 이전(Astro 5)과 같은 방식으로 고정합니다.
  compressHTML: true,
  // 예전 주소 안내 페이지(/kfec-website/...)는 사이트맵에서 뺍니다
  integrations: [sitemap({ filter: (page) => !page.includes('/kfec-website/') }), subsetFonts()],
  vite: {
    plugins: [tailwindcss()],
  },
});
