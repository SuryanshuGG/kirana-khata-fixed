"""P06-US10 Monthly statement with all entries of the month and the closing balance."""
import datetime as dt
import re


def last_month():
    first = dt.date.today().replace(day=1)
    return (first - dt.timedelta(days=1)).strftime("%Y-%m")


def open_statement(shop, cid, month):
    shop.go(f"statement/{cid}")
    shop.page.fill("#statement-form [name=month]", month)
    shop.page.dispatch_event("#statement-form [name=month]", "change")
    shop.page.wait_for_timeout(500)
    return shop.page.inner_text("#statement-results")


def test_statement_lists_month_entries_and_closing_balance(shop):
    month = last_month()
    st = shop.state()
    mine = [e for e in st["entries"] if e["customer_id"] == "C-012"]
    signed = lambda e: -e["amount"] if e["kind"] == "payment" else e["amount"]
    opening = sum(signed(e) for e in mine if e["day"] < f"{month}-01")
    in_month = [e for e in mine if e["day"].startswith(month)]
    closing = opening + sum(signed(e) for e in in_month)
    text = open_statement(shop, "C-012", month)
    assert f"₹{opening // 100:,}" in text and f"₹{closing // 100:,}" in text
    assert len(shop.page.locator("#statement-results tbody tr").all()) == len(in_month)


def test_statement_has_no_other_customers_data(shop):
    report = shop.api(f"/api/statement?customer=C-012&month={last_month()}")
    assert report["customer"]["id"] == "C-012"
    assert all(e["customer_id"] == "C-012" for e in report["entries"])
    text = open_statement(shop, "C-012", last_month())
    others = [c["name"] for c in shop.state()["customers"] if c["id"] != "C-012"]
    assert not [n for n in others if n in text]


def test_export_csv(shop):
    shop.go("statement/C-012")
    shop.page.wait_for_selector("text=Export CSV")
    with shop.page.expect_download() as d:
        shop.page.click("text=Export CSV")
    assert re.fullmatch(r"Kirana-Khata-C-012-\d{4}-\d{2}\.csv", d.value.suggested_filename)


def test_statement_fits_phone_screen(phone):
    """The Monthly statement must not be wider than a 375 px phone (BUG-2)."""
    phone.go("statement/C-012")
    phone.page.wait_for_timeout(700)
    assert phone.page.evaluate("document.documentElement.scrollWidth") <= 375


def test_every_page_fits_phone_screen(phone):
    for route in ["home", "customers", "customer/C-012", "transactions", "reports", "overdue",
                  "suppliers", "consent", "guide", "settings"]:
        phone.go(route)
        assert phone.page.evaluate("document.documentElement.scrollWidth") <= 375, route
