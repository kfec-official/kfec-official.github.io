"""리서치 PDF 첫 페이지로 표지 미리보기 이미지를 만듭니다.

public/reports/이름.pdf  ->  public/reports/covers/이름.jpg
배포할 때 자동으로 실행되므로 직접 실행할 필요는 없습니다.
"""
import pathlib
import pymupdf

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'public' / 'reports'
OUT = SRC / 'covers'
OUT.mkdir(exist_ok=True)
WIDTH = 360  # 화면에는 약 120px 로 보이며, 선명하게 3배로 만듭니다

for pdf in sorted(SRC.glob('*.pdf')):
    out = OUT / f'{pdf.stem}.jpg'
    if out.exists() and out.stat().st_mtime >= pdf.stat().st_mtime:
        continue
    try:
        with pymupdf.open(pdf) as doc:
            page = doc[0]
            zoom = WIDTH / page.rect.width
            pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
            pix.save(out, jpg_quality=82)
        print('표지 생성:', out.name)
    except Exception as e:  # 표지를 못 만들어도 배포는 계속 (기본 표지로 표시)
        print('표지 실패:', pdf.name, e)
