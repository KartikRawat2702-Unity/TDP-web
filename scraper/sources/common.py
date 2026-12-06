"""Shared resilient fetch, CSV override, and HTML table parsing helpers for board adapters."""

from __future__ import annotations

from contextlib import suppress
from datetime import datetime
from io import StringIO
from pathlib import Path
import re
from typing import Any
from urllib.request import Request, urlopen

import pandas as pd
from playwright.async_api import async_playwright


FY_RE = re.compile(r"\b(20\d{2})\s*[-/]\s*(\d{2,4})\b")
CAL_RE = re.compile(r"\b(20\d{2})\b")

OVERRIDES_DIR = Path(__file__).resolve().parent / "overrides"


def clean_text(value: Any) -> str:
    if pd.isna(value):
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def to_float(value: Any) -> float:
    if pd.isna(value):
        return 0.0
    raw = re.sub(r"[^0-9.\-]", "", str(value))
    if raw in {"", ".", "-", "-."}:
        return 0.0
    try:
        return float(raw)
    except ValueError:
        return 0.0


def parse_fy(text: str) -> tuple[str, int]:
    m = FY_RE.search(text)
    if m:
        start = int(m.group(1))
        end_str = m.group(2)
        end = (start // 100) * 100 + int(end_str) if len(end_str) == 2 else int(end_str)
        if end < start:
            end += 100
        return f"{start}-{str(end)[-2:]}", end
    c = CAL_RE.search(text)
    if c:
        yr = int(c.group(1))
        return str(yr), yr
    now_yr = datetime.now().year
    return f"{now_yr - 1}-{str(now_yr)[-2:]}", now_yr


async def fetch_board_html(url: str, headless: bool = True, timeout_ms: int = 45_000) -> str:
    """Fast urllib fetch first, falling back to Playwright Chromium if JS rendering is required."""
    with suppress(Exception):
        req = Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urlopen(req, timeout=25) as resp:
            ctype = (resp.headers.get("Content-Type") or "").lower()
            if "pdf" in ctype or "excel" in ctype or "octet-stream" in ctype:
                raise RuntimeError(f"Non-HTML content-type: {ctype}")
            body = resp.read().decode("utf-8", errors="replace")
            if "<table" in body.lower():
                return body

    browser = None
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(headless=headless)
            page = await browser.new_page()
            await page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            await page.wait_for_timeout(2500)
            return await page.content()
    finally:
        if browser:
            with suppress(Exception):
                await browser.close()


def load_csv_override(board_slug: str, board_label: str) -> pd.DataFrame | None:
    """
    Allows dropping an official CSV exported from Spices Board / Tea Board / MPEDA
    into `scraper/sources/overrides/<board_slug>.csv` with columns:
      name, year, value_usd, quantity_mt [, value_inr_cr]
    """
    csv_path = OVERRIDES_DIR / f"{board_slug}.csv"
    if not csv_path.exists():
        return None

    df = pd.read_csv(csv_path)
    df.columns = [clean_text(c).lower() for c in df.columns]
    required = {"name", "year", "value_usd"}
    if not required.issubset(set(df.columns)):
        raise ValueError(f"{csv_path.name} missing required columns: {sorted(required)}")

    records: list[dict[str, Any]] = []
    for _, row in df.iterrows():
        name = clean_text(row["name"])
        val_usd = to_float(row["value_usd"])
        if not name or val_usd <= 0:
            continue
        fy_label, fy_end = parse_fy(clean_text(row["year"]))
        records.append(
            {
                "name": name,
                "year": fy_label,
                "fy_end": fy_end,
                "value_usd": round(val_usd, 2),
                "quantity_mt": round(to_float(row.get("quantity_mt", 0.0)), 2),
                "value_inr_cr": round(to_float(row.get("value_inr_cr", 0.0)), 2),
                "board": board_label,
            }
        )
    return pd.DataFrame(records)


def parse_export_tables_generic(
    html: str,
    board_label: str,
    default_usd_multiplier: float = 1_000_000.0,
    default_qty_multiplier: float = 1.0,
) -> pd.DataFrame:
    """Generic parser for Indian export-board HTML tables containing commodity + USD/INR/Qty."""
    tables = pd.read_html(StringIO(html), flavor="lxml")
    page_fy, page_fy_end = parse_fy(html)
    records: list[dict[str, Any]] = []

    skip_words = ("total", "source", "note", "item", "spice", "commodity", "sl.no", "s.no")

    for tbl in tables:
        if tbl.empty or len(tbl.columns) < 2 or len(tbl) < 2:
            continue

        headers = []
        for col in tbl.columns:
            if isinstance(col, tuple):
                parts = [clean_text(p) for p in col if clean_text(p) and not str(p).startswith("Unnamed")]
                headers.append(" | ".join(parts).lower())
            else:
                headers.append(clean_text(col).lower())

        name_col = next(
            (i for i, h in enumerate(headers) if any(k in h for k in ("item", "spice", "product", "commodity", "variety"))),
            None,
        )
        usd_col = next(
            (i for i, h in enumerate(headers) if "usd" in h or "us$" in h or "dollar" in h),
            None,
        )
        inr_col = next(
            (i for i, h in enumerate(headers) if "crore" in h or "rs" in h or "inr" in h or "lakh" in h),
            None,
        )
        qty_col = next(
            (i for i, h in enumerate(headers) if any(k in h for k in ("qty", "quantity", "ton", "mt", "kg"))),
            None,
        )

        if name_col is None or (usd_col is None and inr_col is None):
            continue

        usd_mult = default_usd_multiplier
        if usd_col is not None:
            uh = headers[usd_col]
            if "billion" in uh:
                usd_mult = 1_000_000_000.0
            elif "million" in uh or "mn" in uh:
                usd_mult = 1_000_000.0
            elif "thousand" in uh:
                usd_mult = 1_000.0

        qty_mult = default_qty_multiplier
        if qty_col is not None:
            qh = headers[qty_col]
            if "000" in qh or "thousand" in qh:
                qty_mult = 1_000.0
            elif "kg" in qh and "mt" not in qh:
                qty_mult = 0.001

        for _, row in tbl.iterrows():
            name = clean_text(row.iloc[name_col])
            low = name.lower()
            if not name or any(w in low for w in skip_words) or re.fullmatch(r"[\d.,\-/%]+", low):
                continue

            val_usd = to_float(row.iloc[usd_col]) * usd_mult if usd_col is not None else 0.0
            val_inr_cr = 0.0
            if inr_col is not None:
                raw_inr = to_float(row.iloc[inr_col])
                val_inr_cr = raw_inr * 0.01 if "lakh" in headers[inr_col] else raw_inr
            if val_usd <= 0 and val_inr_cr > 0:
                val_usd = (val_inr_cr * 1e7) / 85.5

            qty_mt = to_float(row.iloc[qty_col]) * qty_mult if qty_col is not None else 0.0
            if val_usd > 0:
                records.append(
                    {
                        "name": name,
                        "year": page_fy,
                        "fy_end": page_fy_end,
                        "value_usd": round(val_usd, 2),
                        "quantity_mt": round(qty_mt, 2),
                        "value_inr_cr": round(val_inr_cr, 2),
                        "board": board_label,
                    }
                )

    if len(records) < 2:
        return pd.DataFrame(
            columns=["name", "year", "fy_end", "value_usd", "quantity_mt", "value_inr_cr", "board"]
        )
    return pd.DataFrame(records)