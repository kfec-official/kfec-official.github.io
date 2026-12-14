"""리서치 PDF에서 휴대폰 번호를 지웁니다. (올리기 전에 운영진·담당자가 직접 실행)

사용법:
    pip install pymupdf
    python3 scripts/redact-phones.py 원본.pdf 결과.pdf

- 글자로 된 PDF: 010-1234-5678 같은 휴대폰 번호를 찾아 그 자리의 글자만 지웁니다.
  (그림·표·선은 그대로 둡니다)
- 그림으로만 된 PDF(스캔본 등): 글자를 읽을 수 없어 자동으로 지울 수 없습니다.
  -> 결과에 '그림 PDF' 라고 나오면 눈으로 확인하고, 번호가 있으면 직접 가려 주세요.
- 다 끝나면 결과 파일을 열어 지워졌는지 꼭 확인한 뒤 public/reports/ 에 올리세요.
"""
import re
import sys

import pymupdf

PHONE = re.compile(r'01[016789][-. )]*\d{3,4}[-. ]*\d{4}')


def main(src: str, dst: str) -> int:
    doc = pymupdf.open(src)
    text = ''.join(page.get_text() for page in doc)
    if not text.strip():
        print('그림 PDF입니다. 글자를 읽을 수 없어 자동으로 지우지 못했습니다. 눈으로 확인해 주세요.')
        return 2

    found = 0
    for page in doc:
        hits = set(PHONE.findall(page.get_text()))
        for number in hits:
            for rect in page.search_for(number):
                page.add_redact_annot(rect, fill=None)
                found += 1
        if hits:
            # 번호 글자만 지우고 그림·선은 건드리지 않음
            page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE)

    doc.save(dst, garbage=3, deflate=True)
    left = sum(len(PHONE.findall(page.get_text())) for page in pymupdf.open(dst))
    print(f'지운 곳: {found}군데 / 남은 번호: {left}개 -> {dst}')
    return 0 if left == 0 else 1


if __name__ == '__main__':
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(64)
    sys.exit(main(sys.argv[1], sys.argv[2]))
