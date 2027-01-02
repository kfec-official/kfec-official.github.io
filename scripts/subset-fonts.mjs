// 사이트에 실제로 쓰인 글자만 담은 작은 글꼴 파일을 만듭니다. (npm run build 때 자동 실행)
//
// 한국어 글꼴은 전체가 수십 MB 라서, 쓰이지 않는 글자를 빼면 훨씬 빨리 열립니다.
// 굵기마다 실제로 쓰는 글자는 더 적어서, 글꼴마다 '주로 쓰는 글자'와 '나머지 글자' 파일로 나눕니다.
// 나머지 파일은 그 글자가 화면에 나올 때만 브라우저가 알아서 받으므로, 빠지는 글자는 없습니다.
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
// 태그의 class 로 글꼴과 굵기를 짐작합니다 (틀려도 '나머지 글자' 파일이 채워 줍니다)
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const WEIGHT = { 'font-normal': 400, 'font-medium': 500, 'font-bold': 700, 'font-black': 900 };

/** 그 굵기의 글꼴이 없으면 브라우저처럼 가장 가까운 굵기에 담습니다 */
function add(used, family, weight, text) {
  const near = FONTS.filter((f) => f.family === family).sort((a, b) => Math.abs(a.weight - weight) - Math.abs(b.weight - weight))[0];
  used.set(near, (used.get(near) ?? ' ') + text);
}

/** rest 글자들을 CSS unicode-range 로. 사이에 main 글자가 없으면 한 구간으로 묶어 짧게 씁니다 */
function toRange(rest, main) {
  const hex = (c) => c.codePointAt(0).toString(16);
  const runs = [];
  for (const c of rest) {
    const last = runs.at(-1);
    if (last && !main.some((m) => m > last[1] && m < c)) last[1] = c;
    else runs.push([c, c]);
  }
  return runs.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(',');
}

/** HTML 한 장에서 '글꼴 굵기' → 쓰인 글자 모음을 만듭니다 */
function collect(html, used) {
  const body = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->|<(script|style|noscript)\b[\s\S]*?<\/\1>/g, '');
  const stack = [{ tag: '', family: 'Noto Sans KR', weight: 400, upper: false }];
  for (const [, close, tag, attrs, text] of body.matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>([^<]*)/gi)) {
    if (close) {
      const i = stack.findLastIndex((e) => e.tag === tag);
      if (i > 0) stack.length = i;
    } else if (!VOID.has(tag) && !attrs.endsWith('/')) {
      const cls = (attrs.match(/\bclass="([^"]*)"/)?.[1] ?? '').split(/\s+/);
      const now = { ...stack.at(-1), tag };
      if (/^h[1-3]$/.test(tag)) now.family = 'Playfair Display';
      if (/^(h[1-3]|b|strong)$/.test(tag)) now.weight = 700;
      if (cls.includes('uppercase')) now.upper = true;
      if (cls.includes('font-serif')) now.family = 'Noto Serif KR';
      if (cls.includes('font-display')) now.family = 'Playfair Display';
      if (cls.includes('font-sans')) now.family = 'Noto Sans KR';
      if (cls.some((c) => c.startsWith('btn'))) now.weight = 700;
      for (const c of cls) if (WEIGHT[c]) now.weight = WEIGHT[c];
      stack.push(now);
    }
    const { family, weight, upper } = stack.at(-1);
    const t = upper ? visible(text).toUpperCase() : visible(text);
    add(used, family, weight, t);
    // 영문 글꼴에는 한글이 없어서 한글은 본명조로 나옵니다 (global.css 의 --font-display)
    if (family === 'Playfair Display') add(used, 'Noto Serif KR', weight, t.replace(/[\0-\u1fff]/g, ''));
  }
}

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
          const html = await Promise.all(pages.map((f) => fs.readFile(f, 'utf8')));
          const js = await Promise.all((await list(out, '.js')).map((f) => fs.readFile(f, 'utf8')));
          const chars = [...new Set(ASCII + '\u00a0–—·…“”‘’©×→' + [...html, ...js].map(visible).join(''))].filter((c) => c >= ' ').sort();
          const used = new Map();
          html.forEach((h) => collect(h, used));
          await fs.mkdir(path.join(out, '_astro/fonts'), { recursive: true });
          const make = async (f, src, list, suffix) => {
            const buf = await subsetFont(src, list.join(''), { targetFormat: 'woff2' });
            const name = `${path.basename(f.file, '.ttf')}${suffix}.${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.woff2`;
            await fs.writeFile(path.join(out, '_astro/fonts', name), buf);
            return { size: buf.length, href: `${base}_astro/fonts/${name}` };
          };
          const made = await Promise.all(FONTS.map(async (f) => {
            const src = await fs.readFile(fileURLToPath(import.meta.resolve(`@expo-google-fonts/${f.file}`)));
            const all = f.latin ? chars.filter((c) => c < '\u2e80') : chars;
            const mine = new Set(used.get(f) ?? ' ');
            const main = all.filter((c) => mine.has(c));
            const rest = all.filter((c) => !mine.has(c));
            return {
              ...f, count: main.length,
              main: await make(f, src, main, ''),
              rest: rest.length ? { ...(await make(f, src, rest, '-rest')), range: toRange(rest, main) } : null,
            };
          }));
          // 나중에 적은 '나머지' 글꼴이 unicode-range 안의 글자만 맡고, 그 밖은 모두 첫 번째 글꼴이 맡습니다
          const face = (f, href, range) => `@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};font-display:swap;src:url(${href}) format("woff2")${range ? `;unicode-range:${range}` : ''}}`;
          const css = made.map((f) => face(f, f.main.href) + (f.rest ? face(f, f.rest.href, f.rest.range) : '')).join('');
          const block = made.filter((f) => f.preload).map((f) => `<link rel="preload" as="font" type="font/woff2" href="${f.main.href}" crossorigin>`).join('') + `<style>${css}</style>`;
          await Promise.all(pages.map((p, i) => {
            const h = html[i], a = h.indexOf(START), b = h.indexOf(END);
            return a >= 0 && b > a ? fs.writeFile(p, h.slice(0, a) + block + h.slice(b + END.length)) : null;
          }));
logger.info(`글자 ${chars.length}자, 글꼴 ${made.map((f) => `${f.family} ${f.weight}: ${f.count}자 ${Math.round(f.main.size / 1024)}KB`).join(', ')}`);
        } catch (e) {
          logger.warn(`글꼴 만들기 실패 — 구글 글꼴로 표시합니다: ${e.message}`);
        }
      },
    },
  };
}
