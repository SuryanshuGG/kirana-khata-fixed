"""P06-US08 Daily summary of credit given and payments collected."""
import re

from conftest import days_ago


def totals(shop):
    found = re.findall(r"₹[\d,.]+", shop.page.inner_text("#daily-results"))
    return found[0], found[1]


def test_today_totals(shop):
    st = shop.state()
    today = [e for e in st["entries"] if e["day"] == st["today"]]
    credit = sum(e["amount"] for e in today if e["kind"] == "credit")
    paid = sum(e["amount"] for e in today if e["kind"] == "payment")
    shop.go("reports")
    assert totals(shop) == (f"₹{credit // 100:,}", f"₹{paid // 100:,}")
    assert (credit, paid) == (100800, 173400)  # ₹1,008 and ₹1,734 in the demo data


def test_changing_date_reloads_totals(shop):
    shop.go("reports")
    shop.page.fill("#daily-form [name=day]", days_ago(3))
    shop.page.dispatch_event("#daily-form [name=day]", "change")
    shop.page.wait_for_timeout(300)
    assert totals(shop) == ("₹2,034", "₹1,278")


def test_new_entry_counts_today(shop):
    c = shop.add_customer("Summary Test", "0000000085")
    shop.entry(c["id"], "credit", 500)
    shop.go("reports")
    assert totals(shop)[0] == "₹1,508"
