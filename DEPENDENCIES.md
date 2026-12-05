# Dependencies

This document lists every third-party component this project pulls in
(direct dependencies only — transitive deps are pulled by pip/Playwright
according to each package's own metadata), what it is used for, and its
license. SPDX identifiers are used where possible.

> There is no single industry-standard filename for this. We use
> `DEPENDENCIES.md` because it is searchable on GitHub. The closest
> formal cousin is the [SPDX SBOM](https://spdx.dev/) format — generate
> one with `pip install pip-licenses && pip-licenses --format=markdown
> --with-urls` if you need a machine-readable copy.

## Python (pip — `requirements.txt`)

| Package             | Version    | License             | Purpose in this project                                            |
|---------------------|------------|---------------------|--------------------------------------------------------------------|
| fastapi             | 0.165.1    | MIT                 | HTTP framework for the API + page routes.                          |
| uvicorn[standard]   | 0.55.0     | BSD-3-Clause        | ASGI server (with `httptools`, `uvloop`, `websockets`).            |
| jinja2              | 3.1.6      | BSD-3-Clause        | Server-side HTML templates.                                        |
| python-multipart    | 0.0.31     | Apache-2.0          | Form parsing for FastAPI.                                          |
| pydantic            | 2.10.4     | MIT                 | Request/response models, validation.                               |
| pydantic-settings   | 2.7.0      | MIT                 | `.env` → settings binding.                                         |
| sqlalchemy          | 2.0.36     | MIT                 | ORM + engine for SQLite persistence.                               |
| alembic             | 1.14.0     | MIT                 | DB migrations (reserved — current schema uses `create_all`).       |
| apscheduler         | 3.11.0     | MIT                 | Background interval / cron jobs (reservation poll, daily menu scrape). |
| playwright          | 1.65.3     | Apache-2.0          | Headless Chromium for the Angular calendar (covermanager).         |
| httpx               | 0.28.1     | BSD-3-Clause        | HTTP client (menu scraping, GChat webhook).                        |
| beautifulsoup4      | 4.12.3     | MIT                 | HTML parsing for the menu listing pages.                           |
| lxml                | 6.1.0      | BSD-3-Clause        | Fast parser backend used by BeautifulSoup.                         |
| pdfplumber          | 0.11.11    | MIT                 | Menu PDF text extraction (pulls pdfminer.six 20260107).            |
| python-dateutil     | 2.9.0.post0| Apache-2.0 / BSD-3-Clause (dual) | Date utilities.                                       |

### Bundled at runtime

| Component  | Source                                         | License                       | Notes                                                  |
|------------|------------------------------------------------|-------------------------------|--------------------------------------------------------|
| Chromium   | downloaded by Playwright on install            | BSD-3-Clause + others         | Headless browser used by `app.scraper.reservations`.   |
| Python 3   | base image `mcr.microsoft.com/playwright/python:v1.65.3-noble` | PSF-2.0 | Container interpreter.                              |
| Ubuntu Noble (24.04) | base image                          | various (mostly MIT/BSD/GPL)  | Container OS.                                          |

## Front-end (vendored in `app/static/vendor/` — no CDN, no build step)

| Asset            | Version  | License        | Source                                                          |
|------------------|----------|----------------|-----------------------------------------------------------------|
| Tailwind CSS     | 3.4.17 (Play runtime) | MIT | `https://cdn.tailwindcss.com/3.4.17`                     |
| Chart.js         | 4.4.7    | MIT            | npm `chart.js@4.4.7` → `dist/chart.umd.js` (tarball integrity checked) |

They are served from our own origin so the Content-Security-Policy can be
`script-src 'self'`. To upgrade, replace the file and update the `<script>`
tag in `app/templates/base.html` (Tailwind) or `analysis.html` (Chart.js).

## License compatibility

This project is distributed under **GPL-3.0-or-later** (see `LICENSE`).
All dependencies above are GPL-compatible (MIT, BSD-2/3, Apache-2.0, 0BSD).
There are no GPL-incompatible runtime requirements.

## Regenerating this file

After changing `requirements.txt`:

```bash
docker compose run --rm app pip install pip-licenses
docker compose run --rm app pip-licenses --format=markdown \
    --with-urls --with-license-file=false
```

…and update the table above. (We don't auto-generate it because the
"Purpose in this project" column is hand-written.)
