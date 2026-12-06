"""P06-US01 Add a customer with name, area and phone."""


def test_new_customer_appears_in_list(shop):
    c = shop.add_customer("Test Customer A", "0000000091", area="Gandhi Nagar")
    assert c is not None
    shop.go("customers")
    assert "Test Customer A" in shop.main()


def test_duplicate_phone_shows_warning(shop):
    shop.go("customers")
    shop.page.click("main button:has-text('Add customer')")
    f = shop.form()
    f.locator("[name=name]").fill("Duplicate Phone")
    f.locator("[name=area]").fill("Station Road")
    f.locator("[name=phone]").fill("0000000012")  # Dev Bhat's number
    shop.submit()
    assert "A customer with this phone number already exists." in shop.dialog()


def test_duplicate_caught_in_other_format(shop):
    shop.add_customer("Format One", "9876543210")
    shop.go("customers")
    shop.page.click("main button:has-text('Add customer')")
    f = shop.form()
    f.locator("[name=name]").fill("Format Two")
    f.locator("[name=area]").fill("Station Road")
    f.locator("[name=phone]").fill("+91 98765 43210")
    shop.submit()
    assert "already exists" in shop.dialog()


def test_required_fields_and_bad_phone(shop):
    shop.go("customers")
    shop.page.click("main button:has-text('Add customer')")
    f = shop.form()
    f.locator("[name=name]").fill("Bad Phone")
    f.locator("[name=area]").fill("Station Road")
    f.locator("[name=phone]").fill("12345")
    shop.submit()
    assert "Enter a 10-digit Indian mobile number" in shop.dialog()
