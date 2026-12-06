"""Concrete fault-tolerant adapters for Spices Board, Tea Board, and MPEDA."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd

from .common import fetch_board_html, load_csv_override, parse_export_tables_generic


@dataclass(frozen=True)
class BoardConfig:
    slug: str
    label: str
    urls: tuple[str, ...]
    default_usd_multiplier: float = 1_000_000.0
    default_qty_multiplier: float = 1.0


BOARD_ADAPTERS: dict[str, BoardConfig] = {
    "spices": BoardConfig(
        slug="spices",
        label="Spices Board",
        urls=(
            "https://www.indianspices.com/pages/data/spices-est.html",
            "https://www.indianspices.com/export-import-data.html",
        ),
        default_usd_multiplier=1_000_000.0,
        default_qty_multiplier=1.0,
    ),
    "tea": BoardConfig(
        slug="tea",
        label="Tea Board",
        urls=(
            "https://www.teaboard.gov.in/TEABOARDPAGE/MjA=",
            "https://www.teaboard.gov.in/",
        ),
        default_usd_multiplier=1_000_000.0,
        default_qty_multiplier=1_000_000.0,
    ),
    "mpeda": BoardConfig(
        slug="mpeda",
        label="MPEDA",
        urls=(
            "https://mpeda.gov.in/?page_id=438",
            "https://mpeda.gov.in/?page_id=429",
        ),
        default_usd_multiplier=1_000_000.0,
        default_qty_multiplier=1.0,
    ),
}


def _safe_err(exc: Exception) -> str:
    return str(exc).encode("ascii", errors="replace").decode("ascii")


async def run_board_adapter(
    config: BoardConfig, headless: bool = True
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    1. Checks for an official local CSV drop in `scraper/sources/overrides/<slug>.csv`.
    2. Otherwise attempts live HTML table scraping across the board's candidate URLs.
    3. Never generates fake rows on failure: returns empty DataFrame + available=False.
    """
    try:
        override_df = load_csv_override(config.slug, config.label)
        if override_df is not None and not override_df.empty:
            return override_df, {
                "available": True,
                "mode": "official-csv-override",
                "source": f"scraper/sources/overrides/{config.slug}.csv",
                "recordCount": int(override_df["name"].nunique()),
            }
    except Exception as exc:
        print(f"[{config.label}] CSV override warning: {_safe_err(exc)}")

    last_err = "No parseable HTML export table found."
    for url in config.urls:
        try:
            html = await fetch_board_html(url, headless=headless)
            df = parse_export_tables_generic(
                html,
                board_label=config.label,
                default_usd_multiplier=config.default_usd_multiplier,
                default_qty_multiplier=config.default_qty_multiplier,
            )
            if not df.empty:
                return df, {
                    "available": True,
                    "mode": "live-html",
                    "source": url,
                    "recordCount": int(df["name"].nunique()),
                }
            last_err = f"No structured commodity table found at {url}"
        except Exception as exc:
            last_err = f"{url}: {_safe_err(exc)}"

    print(
        f"[{config.label}] Scrape skipped/unavailable ({last_err}) "
        "— no synthetic rows generated."
    )
    return (
        pd.DataFrame(
            columns=["name", "year", "fy_end", "value_usd", "quantity_mt", "value_inr_cr", "board"]
        ),
        {
            "available": False,
            "mode": "unavailable",
            "source": config.urls[0],
            "recordCount": 0,
            "note": last_err,
        },
    )


async def scrape_optional_boards(
    board_slugs: list[str], headless: bool = True
) -> tuple[list[pd.DataFrame], dict[str, Any]]:
    frames: list[pd.DataFrame] = []
    telemetry: dict[str, Any] = {}

    for slug in board_slugs:
        cfg = BOARD_ADAPTERS.get(slug)
        if not cfg:
            print(f"Unknown board slug '{slug}' — skipping.")
            continue
        df, status = await run_board_adapter(cfg, headless=headless)
        telemetry[cfg.label] = status
        if not df.empty:
            frames.append(df)

    return frames, telemetry