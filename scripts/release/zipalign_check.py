"""zipalign -c equivalent: stored entries 4-byte aligned, stored .so 16 KiB (or 4 KiB) aligned."""
import struct, sys, zipfile
p = sys.argv[1]
data = open(p, "rb").read()
bad = 0
with zipfile.ZipFile(p) as z:
    for i in z.infolist():
        if i.compress_type != zipfile.ZIP_STORED:
            continue
        off = i.header_offset
        n, e = struct.unpack("<HH", data[off + 26: off + 30])
        start = off + 30 + n + e
        need = 4096 if i.filename.endswith(".so") else 4
        if start % need:
            bad += 1
            print("misaligned", i.filename, start)
print("OK" if not bad else f"{bad} misaligned")
