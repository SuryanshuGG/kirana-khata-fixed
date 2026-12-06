"""P06-US13 Credit limit per customer."""


def test_warning_when_credit_exceeds_limit(shop):
    c = shop.add_customer("Limit Test", "0000000071", limit="400")
    shop.entry(c["id"], "credit", 300)
    shop.entry(c["id"], "credit", 200)
    text = shop.dialog()
    assert "The new balance of ₹500 exceeds the credit limit of ₹400." in text
    assert "Confirm and save" in text
    shop.confirm()
    assert shop.customer(c["id"])["balance"] == 50000


def test_no_warning_without_limit(shop):
    c = shop.add_customer("No Limit", "0000000072")
    shop.entry(c["id"], "credit", 99999)
    assert shop.page.locator("dialog[open]").count() == 0
    assert shop.customer(c["id"])["balance"] == 9999900
