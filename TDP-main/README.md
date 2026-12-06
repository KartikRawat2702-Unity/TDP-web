# AgriExport Static Data Platform

This frontend is designed for GitHub Pages. It does not need a backend server,
database, or paid hosting.

## Architecture

- The static site is hosted by GitHub Pages.
- A Python scraper in `../scraper/scraper.py` collects APEDA/AgriExchange data with Playwright.
- Pandas cleans and normalizes scraped tables.
- GitHub Actions runs the scraper every 6 hours.
- The workflow writes JSON files into `data/`.
- The frontend fetches `data/export-data.json` directly and renders statistics, product cards, filters, country data, and charts.
- GitHub Actions commits changed JSON files back to the repository automatically.

## Data Files

- `data/export-data.json` is the main frontend payload.
- `data/stats.json`, `data/products.json`, `data/graphs.json`, and `data/countries.json` are split files for reuse or debugging.

## Scheduled Updates

The scheduler lives at:

`../.github/workflows/update-export-data.yml`

It can also be run manually from the GitHub Actions tab with `workflow_dispatch`.

## Local Scraper Run

From the `scraper` directory:

```bash
pip install -r requirements.txt
python -m playwright install chromium
python scraper.py --output ../TDP-main/data
```

On Windows, `run_scraper.bat` performs the same setup and writes into the GitHub Pages data folder.
