"""P06-US04 See each customer's current balance."""


def test_balance_is_credit_minus_payments_for_every_customer(shop):
    st = shop.state()
    for c in st["customers"]:
        mine = [e for e in st["entries"] if e["customer_id"] == c["id"]]
        credit = sum(e["amount"] for e in mine if e["kind"] == "credit")
        paid = sum(e["amount"] for e in mine if e["kind"] == "payment")
        assert c["balance"] == credit - paid, c["name"]


def test_profile_shows_balance(shop):
    c = shop.add_customer("Profile Test", "0000000081")
    shop.entry(c["id"], "credit", 500)
    shop.entry(c["id"], "payment", 200)
    shop.open_customer(c["id"])
    text = shop.main()
    assert "₹500" in text and "₹200" in text and "₹300" in text


def test_list_sorted_by_highest_balance(shop):
    shop.go("customers")
    balances = [c["balance"] for c in shop.state()["customers"]]
    assert balances == sorted(balances, reverse=True)
    first_row = shop.page.locator("#customer-rows tbody tr").first.inner_text()
    assert "Dev Bhat" in first_row  # ₹3,467, the highest demo balance
