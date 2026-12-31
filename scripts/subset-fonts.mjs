// 사이트에 실제로 쓰인 글자만 담은 작은 글꼴 파일을 만듭니다. (npm run build 때 자동 실행)
//
// 한국어 글꼴은 전체가 수십 MB 라서, 쓰이지 않는 글자를 빼면 훨씬 빨리 열립니다.
// 글을 고치거나 새로 올리면 그때마다 다시 만들어지므로 따로 할 일은 없습니다.
// 실패하면 BaseLayout.astro 의 구글 글꼴 주소가 그대로 남아, 사이트는 정상으로 보입니다.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

// preload: 첫 화면에 바로 쓰여서 먼저 받을 글꼴
const FONTS = [
  { family: 'Noto Sans KR', weight: 400, file: 'noto-sans-kr/400Regular/NotoSansKR_400Regular.ttf', preload: true },
  { family: 'Noto Sans KR', weight: 500, file: 'noto-sans-kr/500Medium/NotoSansKR_500Medium.ttf' },
  { family: 'Noto Sans KR', weight: 700, file: 'noto-sans-kr/700Bold/NotoSansKR_700Bold.ttf', preload: true },
  { family: 'Noto Serif KR', weight: 700, file: 'noto-serif-kr/700Bold/NotoSerifKR_700Bold.ttf' },
  { family: 'Playfair Display', weight: 700, file: 'playfair-display/700Bold/PlayfairDisplay_700Bold.ttf', latin: true, preload: true },
  { family: 'Playfair Display', weight: 900, file: 'playfair-display/900Black/PlayfairDisplay_900Black.ttf', latin: true },
];
const START = '<!--fonts:start-->';
const END = '<!--fonts:end-->';
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

async function list(dir, ext) {
  const all = await fs.readdir(dir, { recursive: true });
  return all.filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
}

/** 화면에 나올 수 있는 글자만 (주석은 제외, 스크립트가 띄우는 안내 문구는 포함) */
const visible = (t) =>
  t.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\\u([0-9a-f]{4})/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));

export default function subsetFonts() {
  let base = '/';
  return {
    name: 'kfec-subset-fonts',
    hooks: {
      'astro:config:done': ({ config }) => { base = config.base.replace(/\/?$/, '/'); },
      'astro:build:done': async ({ dir, logger }) => {
        try {
          const out = fileURLToPath(dir);
          const pages = await list(out, '.html');
          const texts = await Promise.all([...pages, ...(await list(out, '.js'))].map((f) => fs.readFile(f, 'utf8')));
          const chars = [...new Set(ASCII + '\u00a0–—·…“”‘’©×→' + texts.map(visible).join(''))].filter((c) => c >= ' ').sort();
          await fs.mkdir(path.join(out, '_astro/fonts'), { recursive: true });
          const made = await Promise.all(FONTS.map(async (f) => {
            const src = await fs.readFile(fileURLToPath(import.meta.resolve(`@expo-google-fonts/${f.file}`)));
            const text = (f.latin ? chars.filter((c) => c < '\u2e80') : chars).join('');
            const buf = await subsetFont(src, text, { targetFormat: 'woff2' });
            const name = `${path.basename(f.file, '.ttf')}.${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.woff2`;
            await fs.writeFile(path.join(out, '_astro/fonts', name), buf);
            return { ...f, size: buf.length, href: `${base}_astro/fonts/${name}` };
          }));
          const css = made.map((f) => `@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};font-display:swap;src:url(${f.href}) format("woff2")}`).join('');
          const block = made.filter((f) => f.preload).map((f) => `<link rel="preload" as="font" type="font/woff2" href="${f.href}" crossorigin>`).join('') + `<style>${css}</style>`;
          for (const p of pages) {
            const html = await fs.readFile(p, 'utf8');
            const a = html.indexOf(START), b = html.indexOf(END);
            if (a >= 0 && b > a) await fs.writeFile(p, html.slice(0, a) + block + html.slice(b + END.length));
          }
          logger.info(`글자 ${chars.length}자, 글꼴 ${made.map((f) => `${f.family} ${f.weight}: ${Math.round(f.size / 1024)}KB`).join(', ')}`);
        } catch (e) {
          logger.warn(`글꼴 만들기 실패 — 구글 글꼴로 표시합니다: ${e.message}`);
        }
      },
    },
  };
}
