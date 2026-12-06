"""P06-US15 List of customers who agreed to receive offers (BUG-1 lives here)."""


def consent_list(shop):
    shop.go("consent")
    return shop.main()


def set_consent(shop, cid, value):
    shop.open_customer(cid)
    shop.page.click("main button:has-text('Edit customer')")
    shop.form().locator("[name=offer_consent]").select_option(value)
    shop.submit()


def test_only_opted_in_customers_listed(shop):
    text = consent_list(shop)
    opted = [c["name"] for c in shop.state()["customers"] if c["offer_consent"] == 1]
    assert len(opted) == 12 and "12 customers" in text
    assert all(n in text for n in opted)


def test_opt_in_adds_customer(shop):
    set_consent(shop, "C-012", "1")  # Dev Bhat, consent unrecorded
    assert shop.page.locator("dialog[open]").count() == 0, shop.dialog()
    assert "Offers opted in" in shop.main()
    text = consent_list(shop)
    assert "13 customers" in text and "Dev Bhat" in text


def test_opt_out_removes_customer(shop):
    set_consent(shop, "C-001", "0")  # Rahul Mehta, opted in
    assert shop.page.locator("dialog[open]").count() == 0, shop.dialog()
    text = consent_list(shop)
    assert "11 customers" in text and "Rahul Mehta" not in text


def test_new_customer_can_be_added_opted_in(shop):
    c = shop.add_customer("Opted In New", "0000000073", consent="1")
    assert c is not None and c["offer_consent"] == 1
