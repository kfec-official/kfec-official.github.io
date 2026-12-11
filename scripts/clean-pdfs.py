"""배포 직전에 dist/reports 의 PDF를 점검·정리합니다. (자동 실행, 직접 실행할 필요 없음)

1. PDF 속 숨은 정보(작성자 이름, 만든 프로그램 등 메타데이터)를 지웁니다.
   내용·페이지는 그대로이며, 배포되는 사본만 바꿉니다(저장소 원본은 그대로).
2. 전화번호처럼 보이는 글자가 있으면 경고를 남깁니다. (배포는 계속)
   -> GitHub Actions 기록에서 '경고' 를 확인하고, 해당 PDF의 번호를 지운 뒤 다시 올리세요.
"""
import glob, os, re, sys
import pymupdf

PHONE = re.compile(r'01[016789][-. )]*\d{3,4}[-. ]*\d{4}')
root = sys.argv[1] if len(sys.argv) > 1 else 'dist/reports'

for f in sorted(glob.glob(os.path.join(root, '*.pdf'))):
    name = os.path.basename(f)
    try:
        d = pymupdf.open(f)
        text = ''.join(p.get_text() for p in d)
        phones = PHONE.findall(text)
        if phones:
            print(f'::warning title=PDF 전화번호 의심::{name} 에서 전화번호로 보이는 글자 {len(phones)}개를 찾았습니다. 확인 후 지워 주세요.')
        if not text.strip():
            print(f'참고: {name} 은 글자가 없는 그림 PDF라 전화번호를 자동으로 확인할 수 없습니다.')
        md = d.metadata or {}
        if any(md.get(k) for k in ('author', 'creator', 'producer', 'title', 'subject', 'keywords')) or d.get_xml_metadata():
            d.set_metadata({})
            d.del_xml_metadata()
            tmp = f + '.tmp'
            d.save(tmp, garbage=3, deflate=True, use_objstms=1)
            d.close()
            # 더 커지면 원래 파일을 둡니다
            if os.path.getsize(tmp) <= os.path.getsize(f) * 1.05:
                os.replace(tmp, f)
                print(f'정리: {name}')
            else:
                os.remove(tmp)
                print(f'건너뜀(용량 증가): {name}')
    except Exception as e:
        print(f'건너뜀(오류): {name} {e}')
