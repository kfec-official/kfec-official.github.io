// 자산운용 관리 프로그램(tools/portfolio-manager)용 시세 파일을 만듭니다.
// GitHub Actions 배포 때 실행되어 사이트의 /prices.json 으로 공개됩니다.
//
//   node scripts/fetch-prices.mjs [출력경로]
//
// 조회할 종목은 저장소 변수 PRICE_SYMBOLS 에 쉼표로 적습니다. 예) 005930,000660,MSFT,7203.T
//   - 6자리 국내 코드(005930, 0091C0 등): 네이버 증권 (코스피·코스닥·ETF)
//   - 그 밖의 코드: Yahoo Finance (해외 주식·ETF, 예: MSFT, 7203.T)
// 환율, 지수(KOSPI·KOSDAQ·S&P500·NASDAQ), 국내 금(KRX 원/g), 국제 금($/oz)은 항상 조회합니다.
// 일부 조회가 실패해도 오류로 끝내지 않고 errors 에 기록합니다 (홈페이지 배포를 막지 않기 위해).

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const OUT = process.argv[2] || 'public/prices.json';
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; price-fetcher)', Accept: 'application/json' };
const num = (s) => parseFloat(String(s ?? '').replace(/,/g, ''));
const KR_CODE = /^[0-9][0-9A-Z]{5}$/;

async function getJson(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      last = e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
  throw last;
}

async function naverStock(code) {
  const d = await getJson(`https://m.stock.naver.com/api/stock/${code}/basic`);
  const price = num(d.closePrice);
  if (!(price > 0)) throw new Error('가격 없음');
  return { price, currency: 'KRW', name: d.stockName, time: d.localTradedAt, src: 'naver' };
}
async function naverIndex(code) {
  const d = await getJson(`https://m.stock.naver.com/api/index/${code}/basic`);
  const ch = num(d.fluctuationsRatio);
  return { value: num(d.closePrice), change: Number.isFinite(ch) ? ch : null, time: d.localTradedAt };
}
async function naverGold() {
  const d = await getJson('https://m.stock.naver.com/front-api/marketIndex/productDetail?category=metals&reutersCode=M04020000');
  return { price: num(d.result.closePrice), time: d.result.localTradedAt };
}
async function yahoo(sym) {
  const d = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`);
  const m = d?.chart?.result?.[0]?.meta;
  if (!m || !(m.regularMarketPrice > 0)) throw new Error('가격 없음');
  return {
    price: m.regularMarketPrice, currency: m.currency, name: m.shortName || m.longName || sym,
    prevClose: m.chartPreviousClose ?? m.previousClose ?? null,
    time: new Date(m.regularMarketTime * 1000).toISOString(), src: 'yahoo',
  };
}

async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

const symbols = [...new Set(String(process.env.PRICE_SYMBOLS || '')
  .split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))];

const out = { updatedAt: new Date().toISOString(), prices: {}, fx: {}, index: {}, indexChange: {}, fxChange: {}, gold: {}, errors: [] };
const pctOf = (p, prev) => (p > 0 && prev > 0 ? (p / prev - 1) * 100 : null);
const tryIt = async (label, fn) => {
  try { await fn(); } catch (e) { out.errors.push(`${label}: ${e.message || e}`); }
};

await pool(symbols, 4, (s) => tryIt(s, async () => {
  out.prices[s] = KR_CODE.test(s.toUpperCase()) ? await naverStock(s.toUpperCase()) : await yahoo(s);
}));
await pool([['USD', 'KRW=X'], ['JPY', 'JPYKRW=X'], ['EUR', 'EURKRW=X'], ['CNY', 'CNYKRW=X']], 4,
  ([k, sym]) => tryIt(`환율 ${k}`, async () => { const y = await yahoo(sym); out.fx[k] = y.price; const c = pctOf(y.price, y.prevClose); if (c != null) out.fxChange[k] = c; }));
await pool([['KOSPI', () => naverIndex('KOSPI')], ['KOSDAQ', () => naverIndex('KOSDAQ')],
  ['S&P500', async () => { const y = await yahoo('^GSPC'); return { value: y.price, change: pctOf(y.price, y.prevClose) }; }],
  ['NASDAQ', async () => { const y = await yahoo('^IXIC'); return { value: y.price, change: pctOf(y.price, y.prevClose) }; }]], 4,
  ([k, fn]) => tryIt(`지수 ${k}`, async () => { const r = await fn(); out.index[k] = r.value; if (r.change != null) out.indexChange[k] = r.change; }));
await tryIt('국내 금', async () => { const g = await naverGold(); out.gold.krxPerGram = g.price; out.gold.time = g.time; });
await tryIt('국제 금', async () => { out.gold.intlUsdOz = (await yahoo('GC=F')).price; });

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(out, null, 1));
console.log(`prices.json: 종목 ${Object.keys(out.prices).length}/${symbols.length}, 환율 ${Object.keys(out.fx).length}, 지수 ${Object.keys(out.index).length}, 오류 ${out.errors.length}`);
if (out.errors.length) console.log(out.errors.join('\n'));
