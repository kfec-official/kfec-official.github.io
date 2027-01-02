"""PDF 용량을 화질 손실 없이 줄입니다. (JPEG 그림은 픽셀을 바꾸지 않고 압축만 다시 합니다)

사용: pip install pymupdf mozjpeg-lossless-optimization
      python3 scripts/shrink-pdf.py 원본.pdf 결과.pdf
전화번호를 지운 뒤(redact-phones.py)에 실행합니다. 모든 쪽의 화면이 원본과 같은지 확인하고, 다르면 저장하지 않습니다.
"""
import os
import sys

import mozjpeg_lossless_optimization as mozjpeg
import pymupdf

src, dst = sys.argv[1:3]
doc = pymupdf.open(src)
for x in range(1, doc.xref_length()):
    if not doc.xref_is_stream(x) or doc.xref_get_key(x, "Filter")[1] != "/DCTDecode":
        continue
    raw = doc.xref_stream_raw(x)
    try:
        small = mozjpeg.optimize(raw)
    except Exception:
        continue
    if len(small) < len(raw) * 0.99:
        parms = doc.xref_get_key(x, "DecodeParms")
        doc.update_stream(x, small, new=0, compress=0)
        doc.xref_set_key(x, "Filter", "/DCTDecode")
        if parms[0] != "null":
            doc.xref_set_key(x, "DecodeParms", parms[1])
data = doc.tobytes(garbage=4, deflate=True, deflate_images=True, deflate_fonts=True, use_objstms=1)

a, b = pymupdf.open(src), pymupdf.open(stream=data, filetype="pdf")
if len(a) != len(b) or any(
    p.get_pixmap(dpi=100).samples != q.get_pixmap(dpi=100).samples or p.get_text() != q.get_text() for p, q in zip(a, b)
):
    sys.exit("원본과 다르게 보이는 쪽이 있어 저장하지 않았습니다.")
if len(data) >= os.path.getsize(src):
    sys.exit("더 줄일 것이 없어 저장하지 않았습니다.")
with open(dst, "wb") as f:
    f.write(data)
print(f"{os.path.getsize(src) / 1e6:.1f}MB → {len(data) / 1e6:.1f}MB")
