#!/usr/bin/env python3
"""Generate the Goshawk-colored ASCII Fastfetch logo.

Samples the official Goshawk logo artwork (start-button.png) using pure Python
stdlib (no Pillow required) and applies its exact 5-tone palette ($1-$5) onto
the custom Goshawk ASCII silhouette for Fastfetch (`type: file`).
"""

from __future__ import annotations

import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC_PNG = ROOT / "airootfs" / "usr" / "share" / "icons" / "Goshawk" / "start-button.png"
OUT_TXT = ROOT / "airootfs" / "usr" / "share" / "apexos" / "fastfetch-logo.txt"

ASCII_LOGO_RAW = """\
    :                                               ..
    ::..:                                   .:..:::.
    --.:- :. .                           .----==:....
    -=---:-:::.                       ...-+=---=-:
    :*===+=:=.:-.                  .---:.:+==::::::.
     -.-.*=+-+=.-=:             .=====-:.+**+-...
      :--.:-==+=---:.         :=+--+=-.-+++===-:.
     --=-+=-.. .-++=-:..    .:=*:++: -*#*+==-=:
      -=++++=+*++==:--=---  .=** *+=.*+*++=:
        -=******+*##*=.=#+.:=**+:++=.:*+==
            :=*###*-:.::.:-+**==*+-:-==--:.
               *- .-=-:-++#*.+#** :*.==: .
                :--=+*+**+--=+=- -+=--:
              ---=+*#*=#===***%#*-*=.
            :--=*#%%%#==**++**##+--===:.
           :=+=#*:=****##*#*--==%+.-*+-.-:---..
           :++%*##*=:    :-. :-=++-:--::.:==--:=-=-:.
             -==:         .+*..=+*+.**==-=**====.-#-:
             :.         -+-  :- :-.  =+==-=-+#+-=*+:
                    .=+=- .::-:.      -*-==-=.=%%#=::
                     ::.:-:--  :.      .+--+-:==:-=-
                        : ::
"""


def read_png_rgba8(path: pathlib.Path) -> tuple[int, int, list[bytearray]]:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a valid PNG: {path}")

    pos = 8
    idat = bytearray()
    width = height = bit_depth = color_type = 0
    while pos < len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type = struct.unpack(">IIBB", chunk[:10])
        elif ctype == b"IDAT":
            idat.extend(chunk)
        elif ctype == b"IEND":
            break

    if color_type != 6 or bit_depth not in (8, 16):
        raise ValueError(f"Unsupported PNG format: bit_depth={bit_depth}, color_type={color_type}")

    ch_bytes = bit_depth // 8
    bpp = 4 * ch_bytes
    stride = width * bpp
    raw = zlib.decompress(bytes(idat))

    rows: list[bytearray] = []
    prev = bytearray(stride)
    idx = 0
    for _ in range(height):
        ftype = raw[idx]
        idx += 1
        row = bytearray(raw[idx : idx + stride])
        idx += stride
        if ftype == 1:
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 0xFF
        elif ftype == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 0xFF
        elif ftype == 3:
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev[i]
                row[i] = (row[i] + ((a + b) >> 1)) & 0xFF
        elif ftype == 4:
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                row[i] = (row[i] + pr) & 0xFF

        if ch_bytes == 2:
            row8 = bytearray(width * 4)
            row8[0::4] = row[0::8]
            row8[1::4] = row[2::8]
            row8[2::4] = row[4::8]
            row8[3::4] = row[6::8]
            rows.append(row8)
        else:
            rows.append(row)
        prev = row

    return width, height, rows


def classify_goshawk_color(rgb: tuple[float, float, float] | None) -> str:
    """Map an RGB sample to Fastfetch color slots $1..$5 matching start-button.png."""
    if rgb is None:
        return "1"
    r, g, b = rgb
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    sat = max(r, g, b) - min(r, g, b)
    # $3 = crisp white feather tips / eye highlights
    if lum > 218 and sat < 55:
        return "3"
    # Warm plumage: $5 = warm gold highlight, $2 = rich goshawk amber-orange
    if r - b > 22:
        if g > 158 and lum > 170:
            return "5"
        return "2"
    # Cool plumage: $4 = deep cobalt blue shafts/bars/beak, $1 = bright sky cyan
    if b >= r:
        if g < 150 and lum < 145:
            return "4"
        return "1"
    return "1"


def generate_colored_ascii() -> tuple[str, list[list[tuple[str, str]]]]:
    raw_lines = ASCII_LOGO_RAW.splitlines()
    while raw_lines and not raw_lines[-1].strip():
        raw_lines.pop()

    min_lead = min(len(line) - len(line.lstrip(" ")) for line in raw_lines if line.strip())
    trimmed = [line[min_lead:].rstrip() for line in raw_lines]
    rows_n = len(trimmed)
    cols_n = max(len(line) for line in trimmed)

    w, h, rows = read_png_rgba8(SRC_PNG)
    min_x, min_y, max_x, max_y = w, h, 0, 0
    for y in range(h):
        rb = rows[y]
        for x in range(w):
            if rb[x * 4 + 3] > 20:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    crop_w = max_x - min_x + 1
    crop_h = max_y - min_y + 1

    def sample_cell_rgb(row_idx: int, col_idx: int) -> tuple[float, float, float] | None:
        x0 = max(min_x, min_x + int((col_idx - 0.35) * crop_w / cols_n))
        x1 = min(max_x + 1, min_x + int((col_idx + 1.35) * crop_w / cols_n))
        y0 = max(min_y, min_y + int((row_idx - 0.35) * crop_h / rows_n))
        y1 = min(max_y + 1, min_y + int((row_idx + 1.35) * crop_h / rows_n))
        r_s = g_s = b_s = w_s = 0.0
        for yy in range(y0, max(y0 + 1, y1)):
            rb = rows[yy]
            for xx in range(x0, max(x0 + 1, x1)):
                pa = rb[xx * 4 + 3]
                if pa < 40:
                    continue
                pr, pg, pb = rb[xx * 4], rb[xx * 4 + 1], rb[xx * 4 + 2]
                lum = 0.299 * pr + 0.587 * pg + 0.114 * pb
                sat = max(pr, pg, pb) - min(pr, pg, pb)
                wt = (pa / 255.0) * (1.0 + 1.5 * (sat / 255.0))
                if lum < 35:
                    wt *= 0.2
                r_s += pr * wt
                g_s += pg * wt
                b_s += pb * wt
                w_s += wt
        if w_s == 0:
            return None
        return (r_s / w_s, g_s / w_s, b_s / w_s)

    fastfetch_lines: list[str] = []
    structured_rows: list[list[tuple[str, str]]] = []
    cur_global_code: str | None = None

    for ri, line in enumerate(trimmed):
        out_chars: list[str] = []
        row_segs: list[tuple[str, str]] = []
        seg_buf: list[str] = []
        seg_code: str | None = None

        for ci, ch in enumerate(line):
            if ch == " ":
                out_chars.append(" ")
                seg_buf.append(" ")
                continue
            code = classify_goshawk_color(sample_cell_rgb(ri, ci))
            if code != cur_global_code:
                out_chars.append(f"${code}")
                cur_global_code = code
            out_chars.append(ch)

            if seg_code is None:
                seg_code = code
            elif code != seg_code:
                row_segs.append(("".join(seg_buf), seg_code))
                seg_buf = []
                seg_code = code
            seg_buf.append(ch)

        if seg_buf:
            row_segs.append(("".join(seg_buf), seg_code or "1"))
        fastfetch_lines.append("".join(out_chars))
        structured_rows.append(row_segs)

    return "\n".join(fastfetch_lines) + "\n", structured_rows


def main() -> None:
    logo_txt, _ = generate_colored_ascii()
    OUT_TXT.parent.mkdir(parents=True, exist_ok=True)
    OUT_TXT.write_text(logo_txt, encoding="utf-8")
    lines = logo_txt.splitlines()
    print(f"Wrote {OUT_TXT} ({len(lines)} rows, {len(logo_txt)} bytes)")


if __name__ == "__main__":
    main()
