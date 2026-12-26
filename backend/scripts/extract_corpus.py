#!/usr/bin/env python3
"""Extract BRRI Adhunik Dhaner Chash (25th ed., June 2025) PDF to Unicode text.

Uses pdfminer.six for font-aware span extraction (filtering out off-page
Illustrator pasteboard text outside the page CropBox/MediaBox) and the
installed `bijoy-unicode` package to convert only Bijoy-encoded spans.
English text, units, and chemical names in non-Bijoy fonts are left untouched.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Iterable

import bijoy_unicode
from pdfminer.high_level import extract_pages
from pdfminer.layout import LTAnno, LTChar, LTTextLine

REPO_ROOT = Path(__file__).resolve().parents[2]
PDF_PATH = REPO_ROOT / "backend" / "corpus" / "443743b8da2149879c5bec2f3be8a138.pdf"
OUT_DIR = REPO_ROOT / "backend" / "corpus" / "text" / "brri-2025"
STATS_PATH = OUT_DIR / "_extraction_stats.json"

BANGLA_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
FOOTER_PAGE_RE = re.compile(
    r"(?:আধুনিক\s+ধানের\s+চাষ\s+([০-৯]+)|([০-৯]+)\s+আধুনিক\s+ধানের\s+চাষ)"
)
CID_RE = re.compile(r"\(cid:\d+\)")


def walk_text_lines(element: object) -> Iterable[LTTextLine]:
    """Yield all LTTextLine objects nested inside a pdfminer layout tree."""
    if isinstance(element, LTTextLine):
        yield element
    elif hasattr(element, "__iter__"):
        for child in element:  # type: ignore[union-attr]
            yield from walk_text_lines(child)


def convert_line(line: LTTextLine) -> tuple[str, list[str], list[str], list[str]]:
    """Convert a single LTTextLine, converting only Bijoy-font runs.

    Returns (unicode_text, unknown_chars, cid_tokens, pua_chars).
    """
    runs: list[tuple[bool, str]] = []
    cur_bijoy: bool | None = None
    cur_chars: list[str] = []

    for item in line:
        if isinstance(item, LTChar):
            is_bijoy = bijoy_unicode.is_bijoy_font(item.fontname)
            if cur_bijoy is None:
                cur_bijoy = is_bijoy
            elif is_bijoy != cur_bijoy:
                runs.append((cur_bijoy, "".join(cur_chars)))
                cur_chars = []
                cur_bijoy = is_bijoy
            cur_chars.append(item.get_text())
        elif isinstance(item, LTAnno):
            cur_chars.append(item.get_text())

    if cur_chars and cur_bijoy is not None:
        runs.append((cur_bijoy, "".join(cur_chars)))

    out_parts: list[str] = []
    unknowns: list[str] = []
    cids: list[str] = []
    puas: list[str] = []

    for is_bijoy, raw_text in runs:
        for m in CID_RE.finditer(raw_text):
            cids.append(m.group(0))
        if is_bijoy:
            res = bijoy_unicode.convert_with_report(raw_text, "bijoy-to-unicode")
            converted = res["text"]
            unknowns.extend(res["unknown"])
            out_parts.append(converted)
        else:
            out_parts.append(raw_text)

    joined = "".join(out_parts).strip()
    for ch in joined:
        code = ord(ch)
        if 0xE000 <= code <= 0xF8FF or ch == "\ufffd":
            puas.append(f"U+{code:04X}")

    return joined, unknowns, cids, puas


def detect_printed_page(rows: list[tuple[float, str]]) -> str | None:
    """Detect printed page number from header/footer rows (y0 < 70)."""
    for y0, text in rows:
        if y0 < 70:
            m = FOOTER_PAGE_RE.search(text)
            if m:
                bn_num = m.group(1) or m.group(2)
                return f"{bn_num.translate(BANGLA_DIGITS)} ({bn_num})"
    return None


def extract_all() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stats: list[dict[str, object]] = []

    for page_num, page_layout in enumerate(extract_pages(PDF_PATH), 1):
        px0, py0, px1, py1 = page_layout.bbox
        visible_lines: list[LTTextLine] = []
        for line in walk_text_lines(page_layout):
            cx = (line.x0 + line.x1) / 2
            cy = (line.y0 + line.y1) / 2
            if px0 <= cx <= px1 and py0 <= cy <= py1:
                visible_lines.append(line)

        # Group lines into visual rows by vertical midpoint (tolerance 3.5 pt).
        visible_lines.sort(key=lambda l: -((l.y0 + l.y1) / 2))
        visual_rows: list[list[LTTextLine]] = []
        for line in visible_lines:
            ymid = (line.y0 + line.y1) / 2
            if visual_rows:
                prev_ymid = sum((x.y0 + x.y1) / 2 for x in visual_rows[-1]) / len(
                    visual_rows[-1]
                )
                if abs(ymid - prev_ymid) <= 3.5:
                    visual_rows[-1].append(line)
                    continue
            visual_rows.append([line])

        page_unknowns: list[str] = []
        page_cids: list[str] = []
        page_puas: list[str] = []
        rendered_rows: list[tuple[float, str]] = []
        pipe_rows = 0

        for row in visual_rows:
            row.sort(key=lambda l: l.x0)
            parts: list[str] = []
            prev_x1: float | None = None
            for seg in row:
                text, unks, cids, puas = convert_line(seg)
                page_unknowns.extend(unks)
                page_cids.extend(cids)
                page_puas.extend(puas)
                if not text:
                    continue
                if prev_x1 is not None:
                    gap = seg.x0 - prev_x1
                    parts.append(" | " if gap > 10.0 else " ")
                parts.append(text)
                prev_x1 = seg.x1

            row_text = "".join(parts).strip()
            if row_text:
                if " | " in row_text:
                    pipe_rows += 1
                rendered_rows.append((min(s.y0 for s in row), row_text))

        printed_page = detect_printed_page(rendered_rows)
        header = f"[PDF page: {page_num:03d} | Printed page: {printed_page or 'none'}]"
        body = "\n".join(text for _, text in rendered_rows)
        content = f"{header}\n\n{body}\n" if body else f"{header}\n\n[EMPTY PAGE]\n"

        out_file = OUT_DIR / f"page-{page_num:03d}.txt"
        out_file.write_text(content, encoding="utf-8")

        stats.append(
            {
                "pdf_page": page_num,
                "printed_page": printed_page,
                "row_count": len(rendered_rows),
                "pipe_rows": pipe_rows,
                "char_count": len(body),
                "unknown": sorted(set(page_unknowns)),
                "cids": sorted(set(page_cids)),
                "pua": sorted(set(page_puas)),
                "has_table_word": ("সারণী" in body or "সারণি" in body),
            }
        )

    STATS_PATH.write_text(
        json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    empty = [s["pdf_page"] for s in stats if s["row_count"] == 0]
    broken = [
        s["pdf_page"] for s in stats if s["unknown"] or s["cids"] or s["pua"]
    ]
    print(f"Extracted {len(stats)} pages to {OUT_DIR}")
    print(f"Empty pages: {empty}")
    print(f"Pages with unknown/cid/pua chars: {broken}")


if __name__ == "__main__":
    extract_all()
