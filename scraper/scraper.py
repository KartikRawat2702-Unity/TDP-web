"""
APEDA / AgriExchange multi-year and country-wise export-data pipeline.

Primary multi-year source:
  https://agriexchange.apeda.gov.in/India/ExportSummery/Index
  (APEDA Products Export Statement - 3 consecutive financial years)

Single-year fallback source:
  https://agriexchange.apeda.gov.in/India/ExportSummary/Index

Country-wise & INR source (fault-tolerant, isolated):
  https://agriexchange.apeda.gov.in/India/ExportAnalyticalReport/Index
"""

from __future__ import annotations

import argparse
import asyncio
from contextlib import suppress
from datetime import datetime, timezone
from io import StringIO
import json
from pathlib import Path
import re
from typing import Any
from urllib.request import Request, urlopen
import sys

_SCRAPER_DIR = str(Path(__file__).resolve().parent)
if _SCRAPER_DIR not in sys.path:
    sys.path.insert(0, _SCRAPER_DIR)

from sources import BOARD_ADAPTERS, scrape_optional_boards
import pandas as pd
from playwright.async_api import async_playwright


DEFAULT_MULTI_YEAR_URL = "https://agriexchange.apeda.gov.in/India/ExportSummery/Index"
DEFAULT_SUMMARY_URL = "https://agriexchange.apeda.gov.in/India/ExportSummary/Index"
DEFAULT_COUNTRY_URL = "https://agriexchange.apeda.gov.in/India/ExportAnalyticalReport/Index"
DEFAULT_ENRICHMENT_PATH = (
    Path(__file__).resolve().parents[1] / "TDP-main" / "data" / "commodity_enrichment.json"
)
MIN_YOY_BASE_USD = 50_000_000.0
DEFAULT_USD_INR_RATE = 85.5

FY_PATTERN = re.compile(r"\b(20\d{2})\s*[-/]\s*(\d{2,4})\b")
CAL_YEAR_PATTERN = re.compile(r"\b(20\d{2})\b")
COUNTRY_ENTRY_PATTERN = re.compile(
    r"([A-Za-z][A-Za-z0-9\s.,&'\-/()]+?)\s*"
    r"\(\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*,\s*"
    r"([0-9][0-9,]*(?:\.[0-9]+)?)\s*%?\s*\)"
)

COUNTRY_NAME_ALIASES: dict[str, str] = {
    "U ARAB EMTS": "United Arab Emirates",
    "UNITED ARAB EMIRATES": "United Arab Emirates",
    "U S A": "United States",
    "USA": "United States",
    "UNITED STATES": "United States",
    "U K": "United Kingdom",
    "UK": "United Kingdom",
    "SAUDI ARAB": "Saudi Arabia",
    "SAUDI ARABIA": "Saudi Arabia",
    "VIETNAM SOC REP": "Vietnam",
    "BANGLADESH PR": "Bangladesh",
    "EGYPT A RP": "Egypt",
    "YEMEN REPUBLC": "Yemen",
    "YEMEN REPUBLIC": "Yemen",
    "COTE D IVOIRE": "Cote d'Ivoire",
    "KOREA, SOUTH": "South Korea",
    "KOREA RP": "South Korea",
    "HONG KONG (HK)": "Hong Kong",
    "CHINA P RP": "China",
    "IRAN": "Iran",
    "IRAQ": "Iraq",
    "NETHERLAND": "Netherlands",
    "RUSSIA": "Russia",
    "BAHARAIN": "Bahrain",
    "BAHRAIN IS": "Bahrain",
    "SRI LANKA DSR": "Sri Lanka",
    "MALAYSIA": "Malaysia",
    "NEPAL": "Nepal",
    "INDONESIA": "Indonesia",
    "PHILIPPINES": "Philippines",
    "GERMANY": "Germany",
    "JAPAN": "Japan",
    "AUSTRALIA": "Australia",
    "CANADA": "Canada",
    "SINGAPORE": "Singapore",
    "OMAN": "Oman",
    "QATAR": "Qatar",
    "KUWAIT": "Kuwait",
    "BHUTAN": "Bhutan",
}

PRESERVE_ACRONYMS: dict[str, str] = {
    "cnsl": "CNSL",
    "mt": "MT",
    "usd": "USD",
    "inr": "INR",
    "apeda": "APEDA",
}

# Ordered classification rules: processed and animal products are checked
# before raw crop tokens so "Cereal Preparations" and "Processed Meat"
# land in their proper APEDA baskets.
CATEGORY_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "animal-products",
        (
            "meat",
            "buffalo",
            "poultry",
            "dairy",
            "honey",
            "casing",
            "casein",
            "albumin",
            "sheep",
            "goat",
            "swine",
            "eggs",
            "milk",
        ),
    ),
    (
        "marine-products",
        (
            "shrimp",
            "prawn",
            "fish",
            "squid",
            "cuttlefish",
            "crab",
            "lobster",
            "marine",
            "seafood",
        ),
    ),
    (
        "processed-foods",
        (
            "preparation",
            "processed",
            "preserved",
            "dried",
            "pulp",
            "juice",
            "gherkin",
            "guargum",
            "guar gum",
            "jaggery",
            "confectionery",
            "cocoa",
            "alcoholic",
            "beverage",
            "milled",
            "pickle",
            "concentrate",
        ),
    ),
    (
        "floriculture",
        (
            "floriculture",
            "flower",
            "vegetable seed",
            "fruits & vegetables seeds",
            "fruits and vegetables seeds",
        ),
    ),
    (
        "pulses-and-oilseeds",
        (
            "groundnut",
            "peanut",
            "pulse",
            "lentil",
            "chickpea",
            "walnut",
            "cashew",
            "almond",
            "sesame",
            "oilseed",
            "oil cake",
            "oilcake",
            "soybean",
            "castor",
        ),
    ),
    (
        "cereals",
        (
            "basmati",
            "rice",
            "wheat",
            "maize",
            "millet",
            "sorghum",
            "barley",
            "cereal",
        ),
    ),
    (
        "spices",
        (
            "spice",
            "chilli",
            "chili",
            "pepper",
            "turmeric",
            "cumin",
            "cardamom",
            "ginger",
            "coriander",
            "fennel",
            "saffron",
            "garlic",
        ),
    ),
    (
        "fruits",
        (
            "mango",
            "grape",
            "banana",
            "pomegranate",
            "apple",
            "orange",
            "citrus",
            "papaya",
            "litchi",
            "guava",
            "fruit",
        ),
    ),
    (
        "vegetables",
        (
            "onion",
            "potato",
            "tomato",
            "okra",
            "cabbage",
            "cauliflower",
            "brinjal",
            "vegetable",
        ),
    ),
)


def utc_now() -> str:
    return (
        datetime.now(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def clean_label(value: Any) -> str:
    text = "" if pd.isna(value) else str(value)
    return re.sub(r"\s+", " ", text).strip()


def normalize_product_name(raw_name: str) -> str:
    text = clean_label(raw_name)
    if not text:
        return ""
    letters = [ch for ch in text if ch.isalpha()]
    upper_ratio = (
        sum(1 for ch in letters if ch.isupper()) / len(letters) if letters else 0.0
    )
    if upper_ratio > 0.75:
        text = text.title()
    for lower_tok, acronym in PRESERVE_ACRONYMS.items():
        text = re.sub(rf"\b{re.escape(lower_tok)}\b", acronym, text, flags=re.I)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"\s+\)", ")", text)
    return text


def name_key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", clean_label(name).lower()).strip()


def normalize_country_name(raw_country: str) -> str:
    cleaned = clean_label(raw_country).strip(" .,-")
    upper = re.sub(r"\s+", " ", cleaned.upper())
    if upper in COUNTRY_NAME_ALIASES:
        return COUNTRY_NAME_ALIASES[upper]
    return cleaned.title()


def clean_number(value: Any) -> float:
    if pd.isna(value):
        return 0.0
    text = re.sub(r"[^0-9.\-]", "", str(value))
    if text in {"", ".", "-", "-."}:
        return 0.0
    try:
        return float(text)
    except ValueError:
        return 0.0


def slug_category(product_name: str) -> str:
    lower = clean_label(product_name).lower()
    for category, tokens in CATEGORY_RULES:
        if any(token in lower for token in tokens):
            return category
    return "other"


def format_category_label(slug: str) -> str:
    if not slug:
        return "Other"
    return re.sub(r"[-_]+", " ", slug).title()


def extract_fy_info(text: str) -> tuple[str, int] | None:
    fy_match = FY_PATTERN.search(text)
    if fy_match:
        start_year = int(fy_match.group(1))
        end_part = fy_match.group(2)
        if len(end_part) == 2:
            end_year = (start_year // 100) * 100 + int(end_part)
            if end_year < start_year:
                end_year += 100
        else:
            end_year = int(end_part)
        label = f"{start_year}-{str(end_year)[-2:]}"
        return label, end_year

    cal_match = CAL_YEAR_PATTERN.search(text)
    if cal_match:
        year = int(cal_match.group(1))
        return str(year), year

    return None


def detect_metric_info(text: str) -> tuple[str, float] | None:
    lower = text.lower()
    if any(tok in lower for tok in ("qty", "quantity", "mt")):
        multiplier = 1_000.0 if ("000" in lower or "thousand" in lower) else 1.0
        return "quantity", multiplier

    if any(tok in lower for tok in ("rs", "inr", "crore", "lakh")):
        if "lakh" in lower:
            return "value_inr_cr", 0.01
        return "value_inr_cr", 1.0

    if "value" in lower or "usd" in lower:
        if "billion" in lower:
            return "value_usd", 1_000_000_000.0
        if "million" in lower or "mn" in lower:
            return "value_usd", 1_000_000.0
        if "thousand" in lower:
            return "value_usd", 1_000.0
        if "usd" in lower and not any(
            unit in lower for unit in ("million", "mn", "billion", "thousand")
        ):
            return "value_usd", 1.0
        return "value_usd", 1_000_000.0

    return None


def is_excluded_product_row(name: str) -> bool:
    lower = name.lower()
    if not lower:
        return True
    if re.fullmatch(r"[\d.,\-/%]+", lower):
        return True
    if extract_fy_info(lower) and len(lower) <= 12:
        return True
    skip_tokens = (
        "sub-total",
        "sub total",
        "subtotal",
        "grand total",
        "total india",
        "total export",
        "source:",
        "note:",
        "product",
        "commodity",
        "s.no",
        "sr.no",
        "value in",
        "quantity in",
    )
    return any(tok in lower for tok in skip_tokens)


def flatten_column_parts(col: Any) -> list[str]:
    if isinstance(col, tuple):
        return [
            clean_label(part)
            for part in col
            if clean_label(part) and not str(part).startswith("Unnamed")
        ]
    cleaned = clean_label(col)
    return [cleaned] if cleaned and not cleaned.startswith("Unnamed") else []


def inspect_table_headers(
    table: pd.DataFrame, fallback_fy: tuple[str, int]
) -> tuple[int | None, list[dict[str, Any]], int]:
    """
    Resolve column semantics from either a Pandas MultiIndex header or
    embedded sub-header rows inside the first 4 rows of the table.
    """
    num_cols = len(table.columns)
    col_parts = [flatten_column_parts(col) for col in table.columns]
    data_start_row = 0

    # Detect embedded subheader rows (common in APEDA tables using <td> headers).
    embedded_rows: list[list[str]] = []
    max_probe = min(4, len(table))
    for row_idx in range(max_probe):
        row_vals = [clean_label(val) for val in table.iloc[row_idx].tolist()]
        joined = " ".join(row_vals).lower()
        has_fy = sum(1 for val in row_vals if extract_fy_info(val)) >= 2
        has_metric = any(
            tok in joined
            for tok in ("value in", "quantity in", "usd million", "quantity", "products")
        )
        if has_fy or has_metric:
            embedded_rows.append(row_vals)
            data_start_row = row_idx + 1
        elif data_start_row > 0:
            break

    # Forward-fill merged metric labels across embedded header rows.
    for row_vals in embedded_rows:
        last_metric = ""
        for idx, val in enumerate(row_vals):
            if val and detect_metric_info(val):
                last_metric = val
            elif not val and last_metric:
                row_vals[idx] = last_metric

    combined_headers: list[str] = []
    for idx in range(num_cols):
        pieces = list(col_parts[idx])
        for row_vals in embedded_rows:
            if idx < len(row_vals) and row_vals[idx]:
                pieces.append(row_vals[idx])
        combined_headers.append(" | ".join(pieces))

    product_col: int | None = None
    for idx, header in enumerate(combined_headers):
        lower = header.lower()
        if any(tok in lower for tok in ("product", "commodity", "description")):
            if not any(tok in lower for tok in ("value in", "quantity in")):
                product_col = idx
                break

    if product_col is None:
        for idx in range(num_cols):
            sample = table.iloc[data_start_row : data_start_row + 10, idx].map(clean_label)
            alpha_rows = sum(1 for val in sample if re.search(r"[A-Za-z]{3,}", val))
            if alpha_rows >= max(2, len(sample) // 2):
                product_col = idx
                break

    # Extract table-wide FY context if individual columns omit the year label.
    table_fy = fallback_fy
    for header in combined_headers:
        found = extract_fy_info(header)
        if found:
            table_fy = found
            break

    metric_cols: list[dict[str, Any]] = []
    last_metric: tuple[str, float] | None = None
    for idx, header in enumerate(combined_headers):
        if idx == product_col:
            continue
        lower = header.lower()
        if any(tok in lower for tok in ("s.no", "sr.no", "%", "share", "growth")):
            continue

        metric = detect_metric_info(header)
        if metric:
            last_metric = metric
        fy_info = extract_fy_info(header)

        if metric or (fy_info and last_metric):
            resolved_metric, multiplier = metric or last_metric  # type: ignore[misc]
            year_label, fy_end = fy_info or table_fy
            metric_cols.append(
                {
                    "idx": idx,
                    "metric": resolved_metric,
                    "multiplier": multiplier,
                    "year": year_label,
                    "fy_end": fy_end,
                }
            )

    # Positional fallback for clean 3-column APEDA summary tables:
    # [Product, Value In USD Million, Quantity In MT].
    if product_col is not None and not metric_cols and num_cols >= 3:
        other_idxs = [i for i in range(num_cols) if i != product_col]
        metric_cols = [
            {
                "idx": other_idxs[0],
                "metric": "value_usd",
                "multiplier": 1_000_000.0,
                "year": table_fy[0],
                "fy_end": table_fy[1],
            },
            {
                "idx": other_idxs[1],
                "metric": "quantity",
                "multiplier": 1.0,
                "year": table_fy[0],
                "fy_end": table_fy[1],
            },
        ]

    return product_col, metric_cols, data_start_row


def normalize_multi_year_tables(
    tables: list[pd.DataFrame], page_html: str = ""
) -> pd.DataFrame:
    """
    Parse single-year or multi-year APEDA tables into a normalized long
    DataFrame with columns:
      name, year, fy_end, value_usd, quantity_mt, value_inr_cr
    """
    page_fy = extract_fy_info(page_html) or (
        f"{datetime.now().year - 1}-{str(datetime.now().year)[-2:]}",
        datetime.now().year,
    )

    records: list[dict[str, Any]] = []
    for table in tables:
        if table.empty or len(table.columns) < 2:
            continue

        product_col, metric_cols, start_row = inspect_table_headers(table, page_fy)
        if product_col is None or not metric_cols:
            continue

        has_value_col = any(col["metric"] == "value_usd" for col in metric_cols)
        if not has_value_col:
            continue

        body = table.iloc[start_row:]
        for _, row in body.iterrows():
            raw_name = clean_label(row.iloc[product_col])
            if is_excluded_product_row(raw_name):
                continue
            product_name = normalize_product_name(raw_name)
            if not product_name:
                continue

            per_year: dict[str, dict[str, Any]] = {}
            for spec in metric_cols:
                year_label = spec["year"]
                entry = per_year.setdefault(
                    year_label,
                    {
                        "name": product_name,
                        "year": year_label,
                        "fy_end": spec["fy_end"],
                        "value_usd": 0.0,
                        "quantity_mt": 0.0,
                        "value_inr_cr": 0.0,
                    },
                )
                num = clean_number(row.iloc[spec["idx"]]) * spec["multiplier"]
                if spec["metric"] == "value_usd":
                    entry["value_usd"] = round(num, 2)
                elif spec["metric"] == "quantity":
                    entry["quantity_mt"] = round(num, 2)
                elif spec["metric"] == "value_inr_cr":
                    entry["value_inr_cr"] = round(num, 2)

            for entry in per_year.values():
                if entry["value_usd"] > 0 or entry["quantity_mt"] > 0:
                    records.append(entry)

    if not records:
        return pd.DataFrame(
            columns=["name", "year", "fy_end", "value_usd", "quantity_mt", "value_inr_cr"]
        )

    df = pd.DataFrame(records)
    # Guard against cloned print/responsive tables with identical rows.
    df = df.drop_duplicates(
        subset=["name", "year", "value_usd", "quantity_mt", "value_inr_cr"]
    )
    df = (
        df.groupby(["name", "year", "fy_end"], as_index=False)
        .agg({"value_usd": "sum", "quantity_mt": "sum", "value_inr_cr": "sum"})
        .sort_values(["fy_end", "value_usd"], ascending=[True, False])
        .reset_index(drop=True)
    )
    return df


async def fetch_page_html(
    url: str, headless: bool, click_search_if_needed: bool = True
) -> str:
    html = ""
    browser = None
    try:
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(headless=headless)
            page = await browser.new_page()
            await page.goto(url, wait_until="domcontentloaded", timeout=90_000)
            await page.wait_for_timeout(3500)
            html = await page.content()

            if click_search_if_needed:
                has_tables = False
                with suppress(Exception):
                    parsed = pd.read_html(StringIO(html))
                    has_tables = any(len(tbl) >= 5 for tbl in parsed)

                if not has_tables:
                    submit_btn = page.locator(
                        "main button, form button, input[type='submit']"
                    ).filter(has_text=re.compile(r"search|submit|show|view", re.I))
                    if await submit_btn.count():
                        await submit_btn.first.click()
                        await page.wait_for_timeout(5000)
                        html = await page.content()
    except Exception as exc:
        print(f"Playwright warning for {url}: {safe_error_text(exc)}")
        request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(request, timeout=90) as response:
            html = response.read().decode("utf-8", errors="replace")
    finally:
        if browser:
            with suppress(Exception):
                await browser.close()

    return html


async def scrape_multi_year_products(
    multi_year_url: str, summary_url: str, headless: bool
) -> tuple[pd.DataFrame, str]:
    candidates = [multi_year_url]
    if summary_url and summary_url != multi_year_url:
        candidates.append(summary_url)

    last_error = "No usable export tables found."
    for url in candidates:
        try:
            html = await fetch_page_html(url, headless=headless)
            tables = pd.read_html(StringIO(html))
            df = normalize_multi_year_tables(tables, page_html=html)
            if not df.empty:
                return df, url
            last_error = f"Parsed 0 commodity rows from {url}"
        except Exception as exc:
            last_error = f"{url}: {safe_error_text(exc)}"
            print(f"APEDA product scrape warning ({url}): {safe_error_text(exc)}")

    raise RuntimeError(last_error)


def parse_country_entries(cell_text: str) -> list[dict[str, Any]]:
    text = clean_label(cell_text)
    if not text:
        return []
    entries: list[dict[str, Any]] = []
    for match in COUNTRY_ENTRY_PATTERN.finditer(text):
        country = normalize_country_name(match.group(1))
        val_usd_mn = clean_number(match.group(2))
        share_pct = clean_number(match.group(3))
        if country and val_usd_mn > 0:
            entries.append(
                {
                    "country": country,
                    "value": round(val_usd_mn * 1_000_000.0, 2),
                    "sharePct": round(share_pct, 2),
                }
            )
    entries.sort(key=lambda item: item["value"], reverse=True)
    return entries


def parse_analytical_report_tables(
    tables: list[pd.DataFrame],
) -> dict[str, Any]:
    """
    Extract real country-wise top destinations, per-product destinations,
    per-product INR Crore values, and implied USD-to-INR exchange rate from
    APEDA's Analytical Report.
    """
    top_countries: list[dict[str, Any]] = []
    product_destinations: dict[str, list[dict[str, Any]]] = {}
    product_inr_crore: dict[str, float] = {}
    total_inr_crore = 0.0
    total_usd_million = 0.0

    for table in tables:
        if table.empty or len(table.columns) < 4:
            continue

        # Use the leaf header level so the level-0 table title
        # ("...APEDA Products(2025-26)") does not shadow column 0 ("S.No.").
        leaf_headers: list[str] = []
        for col in table.columns:
            parts = flatten_column_parts(col)
            leaf_headers.append(parts[-1].lower() if parts else "")

        country_cols = [
            i
            for i, h in enumerate(leaf_headers)
            if any(tok in h for tok in ("importing countr", "destination", "major importing"))
        ]
        product_col = next(
            (
                i
                for i, h in enumerate(leaf_headers)
                if ("product" in h or "commodit" in h)
                and not any(skip in h for skip in ("s.no", "sr.no"))
            ),
            None,
        )
        inr_col = next(
            (i for i, h in enumerate(leaf_headers) if "crore" in h or "rs." in h or "inr" in h),
            None,
        )
        usd_col = next(
            (
                i
                for i, h in enumerate(leaf_headers)
                if "usd" in h and "importing countr" not in h
            ),
            None,
        )

        # Fallback: detect all country columns by pattern match in cell values.
        if not country_cols:
            for col_idx in range(len(table.columns)):
                sample_text = " ".join(
                    clean_label(v) for v in table.iloc[:8, col_idx].tolist()
                )
                if len(COUNTRY_ENTRY_PATTERN.findall(sample_text)) >= 2:
                    country_cols.append(col_idx)

        if not country_cols:
            continue

        for _, row in table.iterrows():
            entries: list[dict[str, Any]] = []
            for c_idx in country_cols:
                entries.extend(parse_country_entries(row.iloc[c_idx]))
            if not entries:
                continue
            entries.sort(key=lambda item: item["value"], reverse=True)

            row_label = (
                clean_label(row.iloc[product_col])
                if product_col is not None
                else clean_label(row.iloc[1] if len(row) > 1 else row.iloc[0])
            )
            lower_label = row_label.lower()

            inr_val = clean_number(row.iloc[inr_col]) if inr_col is not None else 0.0
            usd_val = clean_number(row.iloc[usd_col]) if usd_col is not None else 0.0

            if "total" in lower_label and not top_countries:
                top_countries = entries
                if inr_val > 0 and usd_val > 0:
                    total_inr_crore = inr_val
                    total_usd_million = usd_val
                continue

            if not is_excluded_product_row(row_label):
                norm_name = normalize_product_name(row_label)
                key = name_key(norm_name)
                if key:
                    product_destinations[key] = entries
                    if inr_val > 0:
                        product_inr_crore[key] = round(inr_val, 2)

        if top_countries:
            break

    # If the report listed per-product destinations without a Total row,
    # aggregate real country values across all scraped products.
    if not top_countries and product_destinations:
        agg: dict[str, float] = {}
        for dest_list in product_destinations.values():
            for item in dest_list:
                agg[item["country"]] = agg.get(item["country"], 0.0) + item["value"]
        agg_total = sum(agg.values())
        top_countries = [
            {
                "country": country,
                "value": round(val, 2),
                "sharePct": round((val / agg_total) * 100.0, 2) if agg_total > 0 else 0.0,
            }
            for country, val in sorted(agg.items(), key=lambda pair: pair[1], reverse=True)[:10]
        ]

    usd_inr_rate: float | None = None
    if total_inr_crore > 0 and total_usd_million > 0:
        # 1 Crore = 10 Million -> (INR Crore * 10) / USD Million = INR per 1 USD
        computed = round((total_inr_crore * 10.0) / total_usd_million, 2)
        if 50.0 <= computed <= 150.0:
            usd_inr_rate = computed

    return {
        "countries": top_countries,
        "productDestinations": product_destinations,
        "productInrCrore": product_inr_crore,
        "usdInrRate": usd_inr_rate,
    }
async def scrape_country_data(
    country_url: str, headless: bool
) -> dict[str, Any]:
    """
    Fault-tolerant country-wise scraper. Never generates fake country shares:
    on any network, postback, or parse error it logs a clear warning and
    returns `available: False`.
    """
    try:
        html = await fetch_page_html(
            country_url, headless=headless, click_search_if_needed=False
        )
        tables = pd.read_html(StringIO(html))
        parsed = parse_analytical_report_tables(tables)
        if not parsed["countries"]:
            raise RuntimeError(
                "No country-wise destination rows parsed from APEDA analytical report."
            )
        return {
            "available": True,
            "source": country_url,
            "countries": parsed["countries"],
            "productDestinations": parsed["productDestinations"],
            "productInrCrore": parsed["productInrCrore"],
            "usdInrRate": parsed["usdInrRate"],
        }
    except Exception as exc:
        print(
            f"APEDA country scrape warning ({country_url}): {safe_error_text(exc)} "
            "— setting meta.countryDataAvailable=false (no fake country shares generated)."
        )
        return {
            "available": False,
            "source": country_url,
            "countries": [],
            "productDestinations": {},
            "productInrCrore": {},
            "usdInrRate": None,
        }


def fallback_data() -> pd.DataFrame:
    """
    Offline multi-year baseline dataset (used only if APEDA is unreachable
    or --use-fallback is passed). Contains explicit multi-year records rather
    than synthetic multipliers.
    """
    rows = [
        # 2024-25 baseline
        {"name": "Basmati Rice", "year": "2024-25", "fy_end": 2025, "value_usd": 5837_130_000.0, "quantity_mt": 5242026.0, "value_inr_cr": 0.0},
        {"name": "Non Basmati Rice", "year": "2024-25", "fy_end": 2025, "value_usd": 4567_000_000.0, "quantity_mt": 11123121.0, "value_inr_cr": 0.0},
        {"name": "Buffalo Meat", "year": "2024-25", "fy_end": 2025, "value_usd": 3730_000_000.0, "quantity_mt": 1234000.0, "value_inr_cr": 0.0},
        {"name": "Cereal Preparations", "year": "2024-25", "fy_end": 2025, "value_usd": 910_000_000.0, "quantity_mt": 598000.0, "value_inr_cr": 0.0},
        {"name": "Miscellaneous Preparations", "year": "2024-25", "fy_end": 2025, "value_usd": 1320_000_000.0, "quantity_mt": 815000.0, "value_inr_cr": 0.0},
        {"name": "Groundnuts", "year": "2024-25", "fy_end": 2025, "value_usd": 860_000_000.0, "quantity_mt": 681000.0, "value_inr_cr": 0.0},
        {"name": "Processed Vegetables", "year": "2024-25", "fy_end": 2025, "value_usd": 580_000_000.0, "quantity_mt": 465000.0, "value_inr_cr": 0.0},
        {"name": "Guargum", "year": "2024-25", "fy_end": 2025, "value_usd": 546_000_000.0, "quantity_mt": 417000.0, "value_inr_cr": 0.0},
        {"name": "Fresh Onions", "year": "2024-25", "fy_end": 2025, "value_usd": 472_000_000.0, "quantity_mt": 1710000.0, "value_inr_cr": 0.0},
        {"name": "Fresh Mangoes", "year": "2024-25", "fy_end": 2025, "value_usd": 60_500_000.0, "quantity_mt": 32104.0, "value_inr_cr": 0.0},
        # 2025-26 baseline
        {"name": "Basmati Rice", "year": "2025-26", "fy_end": 2026, "value_usd": 5672_900_000.0, "quantity_mt": 6521000.0, "value_inr_cr": 50138.3},
        {"name": "Non Basmati Rice", "year": "2025-26", "fy_end": 2026, "value_usd": 5864_500_000.0, "quantity_mt": 15044500.0, "value_inr_cr": 51892.3},
        {"name": "Buffalo Meat", "year": "2025-26", "fy_end": 2026, "value_usd": 5098_800_000.0, "quantity_mt": 1419700.0, "value_inr_cr": 45198.2},
        {"name": "Cereal Preparations", "year": "2025-26", "fy_end": 2026, "value_usd": 1006_900_000.0, "quantity_mt": 657400.0, "value_inr_cr": 8893.6},
        {"name": "Miscellaneous Preparations", "year": "2025-26", "fy_end": 2026, "value_usd": 1493_700_000.0, "quantity_mt": 903600.0, "value_inr_cr": 13196.6},
        {"name": "Groundnuts", "year": "2025-26", "fy_end": 2026, "value_usd": 935_000_000.0, "quantity_mt": 740000.0, "value_inr_cr": 0.0},
        {"name": "Processed Vegetables", "year": "2025-26", "fy_end": 2026, "value_usd": 621_000_000.0, "quantity_mt": 498000.0, "value_inr_cr": 0.0},
        {"name": "Guargum", "year": "2025-26", "fy_end": 2026, "value_usd": 608_000_000.0, "quantity_mt": 445000.0, "value_inr_cr": 0.0},
        {"name": "Fresh Onions", "year": "2025-26", "fy_end": 2026, "value_usd": 515_000_000.0, "quantity_mt": 1820000.0, "value_inr_cr": 0.0},
        {"name": "Fresh Mangoes", "year": "2025-26", "fy_end": 2026, "value_usd": 68_400_000.0, "quantity_mt": 36500.0, "value_inr_cr": 0.0},
    ]
    return pd.DataFrame(rows)

def load_enrichment(path: Path) -> dict[str, Any]:
    if not path.exists():
        print(f"Enrichment warning: {path} not found — continuing without EXIM enrichment.")
        return {"loaded": False, "byKey": {}, "categoryDefaults": {}}

    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        by_key: dict[str, dict[str, Any]] = {}
        for item in raw.get("commodities", []):
            primary = name_key(item.get("key", ""))
            if primary:
                by_key[primary] = item
            for alias in item.get("aliases", []):
                akey = name_key(alias)
                if akey:
                    by_key[akey] = item

        return {
            "loaded": True,
            "version": raw.get("version", 1),
            "byKey": by_key,
            "categoryDefaults": raw.get("categoryDefaults", {}),
        }
    except Exception as exc:
        print(f"Enrichment parse warning ({path}): {safe_error_text(exc)}")
        return {"loaded": False, "byKey": {}, "categoryDefaults": {}}


def resolve_enrichment(
    pkey: str, category: str, enrichment_index: dict[str, Any]
) -> tuple[dict[str, Any], str]:
    by_key: dict[str, dict[str, Any]] = enrichment_index.get("byKey", {})
    if pkey in by_key:
        return by_key[pkey], "commodity"

    # Normalized token containment fallback (e.g. "processed fruits juices nuts"
    # matching minor punctuation or plural differences).
    for candidate_key, item in by_key.items():
        if len(candidate_key) >= 5 and (candidate_key in pkey or pkey in candidate_key):
            return item, "commodity"

    cat_defaults: dict[str, dict[str, Any]] = enrichment_index.get("categoryDefaults", {})
    if category in cat_defaults:
        return cat_defaults[category], "category"

    return {}, "none"

def build_payload(
    long_df: pd.DataFrame,
    source_url: str,
    used_fallback: bool,
    country_result: dict[str, Any],
    enrichment_index: dict[str, Any] | None = None,
    board_telemetry: dict[str, Any] | None = None,
) -> dict[str, Any]:
    enrichment_index = enrichment_index or {
        "loaded": False,
        "byKey": {},
        "categoryDefaults": {},
    }

    fy_order = (
        long_df[["year", "fy_end"]]
        .drop_duplicates()
        .sort_values("fy_end")
        .to_dict("records")
    )
    available_fys = [item["year"] for item in fy_order]
    latest_fy = fy_order[-1]["year"] if fy_order else str(datetime.now().year)
    latest_fy_end = int(fy_order[-1]["fy_end"]) if fy_order else datetime.now().year

    product_destinations: dict[str, list[dict[str, Any]]] = country_result.get(
        "productDestinations", {}
    )
    product_inr_crore: dict[str, float] = country_result.get("productInrCrore", {})

    raw_products: list[dict[str, Any]] = []
    for product_name, group in long_df.groupby("name"):
        group_sorted = group.sort_values("fy_end")
        history: list[dict[str, Any]] = []
        for _, rec in group_sorted.iterrows():
            entry: dict[str, Any] = {
                "year": str(rec["year"]),
                "valueUsd": round(float(rec["value_usd"]), 2),
                "quantityMt": round(float(rec["quantity_mt"]), 2),
            }
            if float(rec.get("value_inr_cr", 0.0)) > 0:
                entry["valueInrCr"] = round(float(rec["value_inr_cr"]), 2)
            history.append(entry)

        latest_rows = group_sorted[group_sorted["year"] == latest_fy]
        latest_rec = latest_rows.iloc[-1] if not latest_rows.empty else group_sorted.iloc[-1]
        latest_val = round(float(latest_rec["value_usd"]), 2)
        latest_qty = round(float(latest_rec["quantity_mt"]), 2)
        latest_year_label = str(latest_rec["year"])
        latest_year_int = int(latest_rec["fy_end"])

        yoy_growth_pct: float | None = None
        prev_val = 0.0
        if len(history) >= 2:
            prev_val = float(history[-2]["valueUsd"])
            curr_val = float(history[-1]["valueUsd"])
            if prev_val > 0:
                yoy_growth_pct = round(((curr_val - prev_val) / prev_val) * 100.0, 2)

        pkey = name_key(str(product_name))
        inr_cr = float(latest_rec.get("value_inr_cr", 0.0)) or product_inr_crore.get(
            pkey, 0.0
        )

        cat_slug = slug_category(str(product_name))
        enr, enr_level = resolve_enrichment(pkey, cat_slug, enrichment_index)
        summary_text = (
            enr.get("summary")
            or f"APEDA/AgriExchange export record for {product_name} ({latest_year_label})."
        )

        product_obj: dict[str, Any] = {
            "name": str(product_name),
            "category": cat_slug,
            "year": latest_year_int,
            "financialYear": latest_year_label,
            "value": latest_val,
            "quantity": latest_qty,
            "yoyGrowthPct": yoy_growth_pct,
            "history": history,
            "hs4": enr.get("hs4", ""),
            "hs6Examples": list(enr.get("hs6Examples", [])),
            "topStates": list(enr.get("topStates", [])),
            "odopDistricts": list(enr.get("odopDistricts", [])),
            "giTags": list(enr.get("giTags", [])),
            "peakSeason": enr.get("peakSeason", ""),
            "spsNote": enr.get("spsNote", ""),
            "rodtepNote": enr.get("rodtepNote", ""),
            "enrichmentLevel": enr_level,
            "desc": summary_text,
            "_prevValueUsd": prev_val,
        }
        if inr_cr > 0:
            product_obj["valueInrCr"] = round(inr_cr, 2)
        if pkey in product_destinations:
            product_obj["topDestinations"] = product_destinations[pkey]

        raw_products.append(product_obj)

    raw_products.sort(key=lambda item: item["value"], reverse=True)
    raw_products = raw_products[:120]

    # Compute genuine fastest-growing product with >= $50M previous-year base.
    yoy_candidates = [
        item
        for item in raw_products
        if item["yoyGrowthPct"] is not None and item["_prevValueUsd"] >= MIN_YOY_BASE_USD
    ]
    fastest_item = (
        max(yoy_candidates, key=lambda item: float(item["yoyGrowthPct"]))
        if yoy_candidates
        else None
    )

    products: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_products, start=1):
        clean_item = {k: v for k, v in item.items() if not k.startswith("_")}
        products.append({"id": idx} | clean_item)

    exact_enriched_count = sum(
        1 for product in products if product.get("enrichmentLevel") == "commodity"
    )

    category_totals = (
        pd.DataFrame(products)
        .groupby("category", as_index=False)["value"]
        .sum()
        .sort_values("value", ascending=False)
    )
    total_value = round(sum(product["value"] for product in products), 2)
    top_product = products[0]["name"] if products else "-"

    # Real multi-year totals computed directly from the kept products' history.
    yearly_totals_map: dict[str, float] = {fy: 0.0 for fy in available_fys}
    for product in products:
        for point in product["history"]:
            fy = point["year"]
            yearly_totals_map[fy] = round(
                yearly_totals_map.get(fy, 0.0) + float(point["valueUsd"]), 2
            )

    yearly_years = [fy for fy in available_fys if yearly_totals_map.get(fy, 0.0) > 0]
    yearly_values = [yearly_totals_map[fy] for fy in yearly_years]

    country_available = bool(country_result.get("available"))
    countries: list[dict[str, Any]] = (
        list(country_result.get("countries", [])) if country_available else []
    )
    top_destination = countries[0]["country"] if countries else "Unavailable"

    implied_rate = country_result.get("usdInrRate")
    usd_inr_rate = implied_rate if implied_rate is not None else DEFAULT_USD_INR_RATE
    usd_inr_source = "apeda-implied" if implied_rate is not None else "default-reference"

    return {
        "stats": {
            "totalExport": total_value,
            "topProduct": top_product,
            "topDestination": top_destination,
            "fastestGrowing": fastest_item["name"] if fastest_item else "N/A",
            "fastestGrowingYoY": fastest_item["yoyGrowthPct"] if fastest_item else None,
            "financialYear": latest_fy,
        },
        "products": products,
        "graph": {
            "yearly": {
                "years": yearly_years,
                "values": yearly_values,
            },
            "category": {
                "labels": [
                    format_category_label(cat)
                    for cat in category_totals["category"].tolist()
                ],
                "values": category_totals["value"].round(2).tolist(),
            },
            "countries": {
                "labels": [item["country"] for item in countries],
                "values": [item["value"] for item in countries],
            },
        },
        "countries": countries,
        "meta": {
            "source": source_url,
            "countrySource": country_result.get("source", DEFAULT_COUNTRY_URL),
            "updatedAt": utc_now(),
            "usedFallback": used_fallback,
            "recordCount": len(products),
            "financialYears": yearly_years,
            "latestFinancialYear": latest_fy,
            "latestYear": latest_fy_end,
            "multiYearAvailable": len(yearly_years) >= 2,
            "countryDataAvailable": country_available,
            "usdInrRate": usd_inr_rate,
            "usdInrSource": usd_inr_source,
            "yoyBaseFloorUsd": MIN_YOY_BASE_USD,
            "taxonomyVersion": 2,
            "enrichmentLoaded": bool(enrichment_index.get("loaded")),
            "enrichedCommodityCount": exact_enriched_count,
            "boards": board_telemetry or {},
            "schemaVersion": 3,
        },
    }

def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"Wrote {path}")


def safe_error_text(exc: Exception) -> str:
    return str(exc).encode("ascii", errors="replace").decode("ascii")


def log_run_summary(payload: dict[str, Any]) -> None:
    products = payload["products"]
    meta = payload["meta"]
    stats = payload["stats"]

    counts: dict[str, int] = {}
    for item in products:
        cat = item["category"]
        counts[cat] = counts.get(cat, 0) + 1
    taxonomy = ", ".join(
        f"{cat}: {count}"
        for cat, count in sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
    )
    print(f"Classified {len(products)} products -> {taxonomy}")
    print(
        f"Financial years: {meta['financialYears']} | "
        f"Fastest growing (>=$50M base): {stats['fastestGrowing']} "
        f"({stats['fastestGrowingYoY']}%)"
    )
    print(
        f"Country data available: {meta['countryDataAvailable']} "
        f"({len(payload['countries'])} destinations) | "
        f"USD/INR rate: {meta['usdInrRate']} ({meta['usdInrSource']})"
    )
    print(
        f"EXIM enrichment: loaded={meta.get('enrichmentLoaded')} | "
        f"exact commodity matches={meta.get('enrichedCommodityCount')}/{len(products)}"
    )


async def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build multi-year and country-wise static JSON files from APEDA/AgriExchange."
    )
    parser.add_argument("--source-url", default=DEFAULT_MULTI_YEAR_URL)
    parser.add_argument("--summary-url", default=DEFAULT_SUMMARY_URL)
    parser.add_argument("--country-url", default=DEFAULT_COUNTRY_URL)
    parser.add_argument("--enrichment", default=str(DEFAULT_ENRICHMENT_PATH))
    parser.add_argument(
        "--boards",
        default="apeda",
        help="Comma-separated export boards to scrape: apeda,spices,tea,mpeda or 'all'.",
    )
    parser.add_argument(
        "--output",
        default=str(Path(__file__).resolve().parents[1] / "TDP-main" / "data"),
    )
    parser.add_argument(
        "--headed",
        action="store_true",
        help="Launch Chromium with a visible browser window for debugging.",
    )
    parser.add_argument(
        "--use-fallback",
        action="store_true",
        help="Skip live scraping and generate JSON from the offline multi-year baseline.",
    )
    parser.add_argument(
        "--skip-countries",
        action="store_true",
        help="Skip the APEDA country-wise analytical report scrape.",
    )
    args = parser.parse_args()

    used_fallback = False
    resolved_source = args.source_url
    headless = not args.headed

    if args.use_fallback:
        long_df = fallback_data()
        used_fallback = True
    else:
        try:
            long_df, resolved_source = await scrape_multi_year_products(
                args.source_url, args.summary_url, headless=headless
            )
        except Exception as exc:
            print(f"APEDA multi-year scrape warning: {safe_error_text(exc)}")
            long_df = fallback_data()
            used_fallback = True

    if args.use_fallback or args.skip_countries:
        country_result = {
            "available": False,
            "source": args.country_url,
            "countries": [],
            "productDestinations": {},
            "productInrCrore": {},
            "usdInrRate": None,
        }
    else:
        country_result = await scrape_country_data(args.country_url, headless=headless)

    # --- Step D: Tag APEDA rows & optionally merge Spices / Tea / MPEDA ---
    long_df["board"] = "APEDA"
    requested = [b.strip().lower() for b in args.boards.split(",") if b.strip()]
    if "all" in requested:
        extra_slugs = list(BOARD_ADAPTERS.keys())
    else:
        extra_slugs = [b for b in requested if b != "apeda"]

    board_telemetry: dict[str, Any] = {
        "APEDA": {
            "available": not used_fallback,
            "mode": "fallback" if used_fallback else "live-html",
            "source": resolved_source,
            "recordCount": int(long_df["name"].nunique()),
        }
    }

    if extra_slugs and not args.use_fallback:
        extra_frames, extra_status = await scrape_optional_boards(
            extra_slugs, headless=headless
        )
        board_telemetry.update(extra_status)
        if extra_frames:
            long_df = pd.concat([long_df, *extra_frames], ignore_index=True)

    enrichment_index = load_enrichment(Path(args.enrichment))
    payload = build_payload(
        long_df,
        resolved_source,
        used_fallback,
        country_result,
        enrichment_index,
        board_telemetry,
    )
    log_run_summary(payload)

    output = Path(args.output)
    write_json(output / "export-data.json", payload)
    write_json(output / "stats.json", payload["stats"] | {"meta": payload["meta"]})
    write_json(
        output / "products.json",
        {"products": payload["products"], "meta": payload["meta"]},
    )
    write_json(
        output / "graphs.json", {"graph": payload["graph"], "meta": payload["meta"]}
    )
    write_json(
        output / "countries.json",
        {"countries": payload["countries"], "meta": payload["meta"]},
    )
if __name__ == "__main__":
    asyncio.run(main())