from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import init_db
from .routers import api as api_router
from .routers import pages as pages_router
from .scraper.runner import shutdown_scheduler, start_scheduler


def _configure_logging(level: str) -> None:
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s — %(message)s",
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    _configure_logging(settings.log_level)
    if settings.admin_token_problem:
        raise RuntimeError(f"{settings.admin_token_problem}: generate one with `openssl rand -hex 24`")
    init_db()
    start_scheduler()
    try:
        yield
    finally:
        shutdown_scheduler()


app = FastAPI(
    title="Lycée Hôtelier Watcher",
    description="Watches the Restaurant d'Application reservation calendar and notifies on opening.",
    version="0.1.0",
    lifespan=lifespan,
    # No public API explorer / schema: it maps every admin endpoint for anyone on the LAN.
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


def _content_security_policy() -> str:
    # Scripts only from our own origin (vendored in app/static, no inline JS or handlers), so a
    # third-party CDN or an injected tag can't read the admin token kept in localStorage.
    # Inline styles stay allowed: the Tailwind runtime injects a <style> element.
    # Host only, no scheme: matches the page's own scheme, so an http:// SITE_ROOT still lets
    # the https dashboard show (upgraded) menu images from the hotel site.
    menu_images = urlsplit(get_settings().site_root).netloc
    return "; ".join(
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            f"img-src 'self' data: {menu_images}".strip(),
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'none'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("Content-Security-Policy", _content_security_policy())
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


_static_dir = Path(__file__).resolve().parent / "static"
if _static_dir.is_dir():
    app.mount("/static", StaticFiles(directory=str(_static_dir)), name="static")

app.include_router(pages_router.router)
app.include_router(api_router.router)
