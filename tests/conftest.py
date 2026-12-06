"""Shared set-up for the Kirana Khata story tests.

Run all:     pytest tests
Live site:   KK_URL=https://<user>.github.io/kirana-khata-fixed/ pytest tests
Each test gets a fresh browser profile, so the demo shop starts from the
original 30 customers and 150 entries.
"""
import datetime as dt
import functools
import http.server
import os
import pathlib
import socket
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent


def _free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def base_url():
    if os.environ.get("KK_URL"):
        url = os.environ["KK_URL"]
        yield url if url.endswith("/") else url + "/"
        return
    port = _free_port()
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *a: None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{port}/"
    server.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
        yield b
        b.close()


class Shop:
    """A page signed in to a fresh demo shop, with small helpers."""

    def __init__(self, page, url):
        self.page, self.url = page, url
        self.errors = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))

    def go(self, route=""):
        self.page.goto(self.url + (f"#{route}" if route else ""))
        self.page.wait_for_timeout(400)

    def main(self):
        return self.page.inner_text("main")

    def dialog(self):
        return self.page.inner_text("dialog[open]")

    def api(self, path):
        return self.page.evaluate(f"fetch({path!r}).then(r => r.json())")

    def state(self):
        return self.api("/api/state")

    def form(self):
        return self.page.locator("dialog[open] form")

    def submit(self):
        self.form().locator("button[type=submit]").click()
        self.page.wait_for_timeout(400)

    def add_customer(self, name, phone, area="Station Road", limit="", consent=""):
        self.go("customers")
        self.page.click("main button:has-text('Add customer')")
        f = self.form()
        f.locator("[name=name]").fill(name)
        f.locator("[name=area]").fill(area)
        f.locator("[name=phone]").fill(phone)
        if limit:
            f.locator("[name=credit_limit]").fill(limit)
        if consent:
            f.locator("[name=offer_consent]").select_option(consent)
        self.submit()
        return next((c for c in self.state()["customers"] if c["name"] == name), None)

    def open_customer(self, cid):
        self.go(f"customer/{cid}")

    def entry(self, cid, kind, amount, day=None, mode=None, note=""):
        """Open Add udhaar / Record payment from the customer's page and submit once."""
        self.open_customer(cid)
        self.page.click(f"main button:has-text('{'Add udhaar' if kind == 'credit' else 'Record payment'}')")
        f = self.form()
        f.locator("[name=amount]").fill(str(amount))
        if day:
            f.locator("[name=day]").fill(day)
        if mode:
            f.locator("[name=mode]").select_option(mode)
        if note:
            f.locator("[name=note]").fill(note)
        self.submit()

    def confirm(self):
        """Press 'Confirm and save' on an open warning."""
        self.submit()

    def customer(self, cid):
        return next(c for c in self.state()["customers"] if c["id"] == cid)


def days_ago(n):
    return (dt.date.today() - dt.timedelta(days=n)).isoformat()


@pytest.fixture
def shop(browser, base_url):
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.goto(base_url)
    page.wait_for_selector("text=Open demo shop")
    page.click("text=Open demo shop")
    page.wait_for_selector("text=Namaste")
    s = Shop(page, base_url)
    yield s
    context.close()


@pytest.fixture
def phone(browser, base_url):
    """A phone-sized page (375 x 812) signed in to the demo shop."""
    context = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True)
    page = context.new_page()
    page.goto(base_url)
    page.click("text=Open demo shop")
    page.wait_for_selector("text=Namaste")
    s = Shop(page, base_url)
    yield s
    context.close()
