"""P06-US02 Record a credit sale (udhaar) with amount, date and note."""
from conftest import days_ago


def test_credit_entry_stored_with_date_and_note(shop):
    c = shop.add_customer("Credit Test", "0000000092")
    shop.entry(c["id"], "credit", 500, day=days_ago(2), note="Rice and dal")
    mine = [e for e in shop.state()["entries"] if e["customer_id"] == c["id"]]
    assert len(mine) == 1
    e = mine[0]
    assert (e["kind"], e["amount"], e["day"], e["note"]) == ("credit", 50000, days_ago(2), "Rice and dal")


def test_zero_amount_shows_error(shop):
    c = shop.add_customer("Zero Test", "0000000093")
    shop.entry(c["id"], "credit", 0)
    assert "Amount must be greater than zero." in shop.dialog()


def test_negative_amount_refused(shop):
    c = shop.add_customer("Negative Test", "0000000094")
    shop.entry(c["id"], "credit", "-50")
    assert "Enter a valid rupee amount" in shop.dialog()
    assert not [e for e in shop.state()["entries"] if e["customer_id"] == c["id"]]


def test_future_date_refused(shop):
    import datetime as dt
    c = shop.add_customer("Future Test", "0000000095")
    tomorrow = (dt.date.today() + dt.timedelta(days=1)).isoformat()
    shop.open_customer(c["id"])
    shop.page.click("main button:has-text('Add udhaar')")
    f = shop.form()
    f.locator("[name=amount]").fill("100")
    f.locator("[name=day]").evaluate("(el, v) => { el.removeAttribute('max'); el.value = v; }", tomorrow)
    shop.submit()
    assert "on or before today" in shop.dialog()
