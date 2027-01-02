# KFEC 홈페이지 — 작업 인수인계 (Claude · 다음 담당자용)

경성대학교 금융투자학회 KFEC 공식 홈페이지. 관리자는 개발자가 아닌 학회 운영진이다.
이 파일은 지금까지 운영진과 정한 규칙과 결정을 모아 둔 것이다. 작업 전에 끝까지 읽고 따른다.

- 사이트: https://kfec-official.github.io/
- 저장소: `kfec-official/kfec-official.github.io` (공개). 2026-12에 `kfec-website` 에서 이름을 바꿨다.
  예전 주소(`/kfec-website/...`)는 `src/pages/kfec-website/[...path].astro`(페이지)와 `404.astro`(PDF 등)가 새 주소로 옮겨 준다. 검색 결과에서 예전 주소가 사라질 때까지 지우지 않는다.
- 비개발자용 설명서: `GUIDE.md` / 개요: `README.md`

## 기술 · 배포
- Astro 7 + Tailwind CSS 4(`@theme`, `@utility`), 정적 사이트. `npm run build` → `dist/` (Node.js 22.23.4 이상)
- 2026-12에 Astro 5 → 7로 올렸다. `astro.config.mjs` 의 `compressHTML: true` 는 지우지 않는다
  (Astro 7 기본값은 글자 사이 띄어쓰기를 지워서 "카페, 인스타그램" 이 "카페,인스타그램" 처럼 붙는다).
  `package.json` 의 `overrides`(css-what, domutils)는 보안 취약점 해결용이다.
- 업그레이드나 큰 변경 뒤에는 이전 빌드와 화면을 픽셀 단위로 비교해 달라진 곳이 없는지 확인한다.
- `main` 에 push 하면 GitHub Actions(`.github/workflows/deploy.yml`)가 GitHub Pages로 배포한다.
  배포 결과는 `gh run list -R kfec-official/kfec-official.github.io` 로 확인한다.
- 주소·하위 경로는 `SITE_URL`, `BASE_PATH` 환경 변수로 정해진다. 링크는 반드시 `url()`(`src/lib/utils.ts`)로 만든다.
- 예약 배포와 시세 파일(`prices.json`) 자동 생성은 운영진 요청으로 2026-12에 없앴다. 저작권 연도는 `Footer.astro` 의 스크립트가 볼 때마다 맞춘다.

## 절대 규칙
1. **그럴듯한 가짜 데이터를 지어내지 않는다.** 모르는 값은 `[기업명]` 같은 대괄호 자리표시로 둔다.
   인원 수, 성과, 수치, 인용문을 만들어 넣지 않는다.
2. **PDF의 휴대폰 번호는 지우고 올린다.** `python3 scripts/redact-phones.py 원본.pdf 결과.pdf`
   (그림으로만 된 PDF는 자동으로 안 되니 눈으로 확인한다.) PDF 작성자 메타데이터는 지우지 않기로 했다.
   그다음 `python3 scripts/shrink-pdf.py 원본.pdf 결과.pdf` 로 화질 손실 없이 용량을 줄인다.
3. **실전 자산운용 활동은 2026-12에 그만두었다.** 소개·커리큘럼 등 어디에도 다시 넣지 않는다.
4. 자산운용 관리 프로그램(`tools/portfolio-manager/`)은 운영진 요청으로 2026-12에 저장소에서 없앴다. 다시 넣지 않는다. (필요하면 커밋 `87520da` 에서 꺼낼 수 있다)
5. 진출 현황에는 이름·부서를 적지 않는다. Members 명단은 수료 기준을 충족한 사람만 적는다.
6. 새 섹션이나 눈에 띄는 디자인 변경은 **먼저 미리보기를 보여 주고 승인받은 뒤** `main` 에 올린다.
   `preview-…` 브랜치에서 작업하고, 컴퓨터·휴대폰 화면을 찍어 보여 준다.
   (사용자가 구체적인 문구 수정을 지시한 경우에는 바로 반영해도 된다.)

## 디자인 규칙
- 색: navy `#06377B`, ink `#0F1B2D`, paper `#F6F5F1`, muted `#4B5563`, line `#DCDFE6` (`src/styles/global.css`)
- 글꼴: Playfair Display(영문 제목), Noto Serif KR, Noto Sans KR.
  빌드할 때 `scripts/subset-fonts.mjs` 가 굵기마다 실제로 쓰인 글자만 담은 글꼴을 만들어 넣는다(약 95KB). 실패하면 구글 글꼴로 자동 대체된다.
  어떤 글자가 어느 굵기인지는 태그의 class로 짐작하고, 빗나간 글자는 `-rest` 글꼴이 필요할 때만 받아져 채운다.
  글꼴·굵기를 정하는 class를 새로 만들면 그 파일의 `collect()` 에도 추가한다(안 해도 화면은 정상이고 조금 느려질 뿐이다).
  새 굵기를 쓰려면 그 파일의 `FONTS` 와 `BaseLayout.astro` 의 예비 주소에 함께 추가한다. 배포 로그의 `[kfec-subset-fonts]` 줄로 확인한다.
- 연구소 같은 차분한 분위기. **그라데이션·이모지·과한 애니메이션 금지.**
  움직임은 은은하게, `prefers-reduced-motion` 이면 모두 멈춘다.
- **제목·섹션 이름은 영어, 내용·라벨·버튼은 한국어.** 한국어 설명은 컴퓨터 화면에서 한 줄이 되게 짧게 쓴다.
- 상단 메뉴: ABOUT · RESEARCH · ACHIEVEMENTS · MEMBERS · RECRUITMENT (영어만, 모바일 메뉴와 하단도 영어만)
- 접근성: 진짜 `button`/`a`, 이미지 alt, 글자 대비 4.5:1 이상, `lang="ko"`
- 좁은 화면에서 `학술·교육`, `BUFF(...)` 같은 말이 갈라지지 않게 `·`, `(` 앞뒤에 U+2060(단어 결합자)을 넣는다.
  (`AchievementsByYear.astro`, `research/index.astro` 의 `keep()` 참고)

## 페이지별 결정 사항
- **Research:** 카드에는 분류 + 기업·산업·주제 이름 + PDF 다운로드만 보인다(요약·의견·팀·날짜 표시 안 함).
  정렬은 기업분석 → 산업분석 → 매크로분석, 같은 분류 안에서는 `date`(기업분석은 **주가 기준일**) 최신순.
  PDF는 `.md` 와 같은 이름으로 `public/reports/` 에 두면 자동 연결된다.
  다운로드 저장 이름은 영문(`KFEC_파일이름.pdf`)이다. 한글 이름은 일부 브라우저가 `download` 라는 확장자 없는 파일로 저장해서 바꿨다.
  카카오톡·인스타그램 등 앱 안 브라우저에서는 `download` 속성을 빼서 PDF가 바로 열린다(`DownloadGuard.astro`).
  다운로드는 브라우저 기준 1분에 5회로 제한한다(서버 차단이 아님).
- **DISCLAIMER(리서치 맨 아래)와 하단 한 줄 안내:** `src/data/site.json` 의 `researchDisclaimer`, `footerNotice`.
  문구는 운영진이 직접 정했다(특히 "법적 책임소재의 증빙자료로 사용될 수 없습니다"). 임의로 바꾸지 않는다.
- **Achievements:** 연도별 묶음, 최신 연도 먼저. 창립 연도에 FOUNDED 줄(`site.json` 의 `founded`, 2025.09.01).
- **Members:** 회장단은 임기별(제1대, 제2대 …)로 묶고 현재 임기만 펼친다. 명단은 기수별로 접혀 있고 최신 기수가 위, 인원 수는 표시하지 않는다.
- **Recruitment:** 활동 기간 칸은 "필수 1년(2학기)", "권장 1년 6개월(3학기)". 모집 절차(Process)는 2027-01에 없애고 How to Apply에 모집 공지 채널(네이버 카페·인스타그램·에브리타임)만 둔다. 면접은 보지 않는다.
  수료 기준(Completion)은 1년(2학기) 이상 활동 + 4가지 중 2가지 이상 충족.
- **화면 구성(2026-12 개편):** 본문 섹션은 `Section.astro`(컴퓨터: 왼쪽 영문 제목 + 오른쪽 내용, 휴대폰: 위아래)로 통일한다.
  번호(01, 02…)는 Curriculum처럼 실제 순서가 있는 곳에만 쓴다.
  카드가 여러 장인 홈 Latest Research만 `wide`(제목 위, 내용 전체 폭)를 쓴다.
  페이지 상단 띠에는 여의도 스카이라인 선 그림(`SkylineOutline.astro`)을 넣는다(컴퓨터 화면만).
- 홈의 About KFEC에는 활동 이름만 보인다(`namesOnly`). 설명은 About의 What We Do에만 둔다. About 정보표는 학회명·창립·소속만.
- 홈 히어로 오른쪽은 여의도 야경 SVG(`YeouidoSkyline.astro`). 창문 불빛 움직임은 운영진 요청으로 줄여 둔 상태다.

## 운영진이 하지 않기로 한 것 (다시 제안하지 않음)
- 시세 칸(MarketStrip), 모집 기간 알림 띠, 리서치 카드에 PDF 표지 그림, 리서치 카드를 건물·창문 무늬 표지로 바꾸기, 공유 버튼

## 데이터 파일 (운영진이 GitHub 웹에서 직접 고침)
| 내용 | 파일 |
| --- | --- |
| 리포트 | `src/content/reports/*.md` (title, category, date만) + `public/reports/*.pdf` |
| Achievements | `src/data/achievements.json` |
| 회장단 · 명단 | `src/data/leadership.json`, `src/data/members.json` |
| 커리큘럼 · 주요 활동 · FAQ | `src/data/curriculum.json`, `src/data/activities.json`, `src/data/faq.json` |
| 기본 정보 · 인증 코드 · 안내 문구 | `src/data/site.json` |

데이터 파일의 구조를 바꾸면 `GUIDE.md` 의 설명도 함께 고친다.

## 작업 후 확인
- `npm run build` 성공
- 컴퓨터·휴대폰 화면 캡처로 직접 확인(Playwright). 화면 폭 320~1440px에서 글자가 어색하게 끊기거나 화면 밖으로 나가지 않는지 확인
- 다운로드·메뉴 등 동작 확인, 배포 후 실제 사이트에서 반영 확인

## 검색 등록
- 구글 서치 콘솔, 네이버 서치어드바이저에 새 주소로 등록했다. 인증 코드는 `site.json` 에 있다.
- 사이트맵: `https://kfec-official.github.io/sitemap-index.xml`, 404 페이지는 검색 제외(noindex).
