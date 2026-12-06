"""P06-US03 Record payments by Cash or UPI."""


def test_payment_stored_with_mode(shop):
    c = shop.add_customer("Pay Test", "0000000096")
    shop.entry(c["id"], "credit", 500)
    shop.entry(c["id"], "payment", 200, mode="UPI")
    pay = [e for e in shop.state()["entries"] if e["customer_id"] == c["id"] and e["kind"] == "payment"]
    assert len(pay) == 1 and pay[0]["mode"] == "UPI" and pay[0]["amount"] == 20000


def test_overpayment_asks_to_confirm(shop):
    c = shop.add_customer("Overpay Test", "0000000097")
    shop.entry(c["id"], "credit", 500)
    shop.entry(c["id"], "payment", 800)
    text = shop.dialog()
    assert "exceeds the outstanding balance of ₹500" in text and "advance of ₹300" in text
    assert "Confirm and save" in text
    shop.confirm()
    assert shop.customer(c["id"])["balance"] == -30000


def test_warning_clears_when_amount_changes(shop):
    c = shop.add_customer("Change Test", "0000000098")
    shop.entry(c["id"], "credit", 500)
    shop.entry(c["id"], "payment", 800)
    shop.form().locator("[name=amount]").fill("200")
    assert "Confirm and save" not in shop.dialog()
    shop.submit()
    assert shop.customer(c["id"])["balance"] == 30000
