"""P06-US07 Polite WhatsApp reminder with name and balance, in Hindi or English."""


def make_debtor(shop):
    c = shop.add_customer("Reminder Test", "0000000083")
    shop.entry(c["id"], "credit", 500)
    shop.entry(c["id"], "payment", 200)
    return c


def test_remind_opens_prefilled_english_message(shop):
    c = make_debtor(shop)
    shop.open_customer(c["id"])
    shop.page.click("main button:has-text('WhatsApp reminder')")
    shop.page.wait_for_timeout(400)
    text = shop.page.locator("dialog[open] textarea").input_value()
    assert "Reminder Test" in text and "₹300" in text
    assert "gentle reminder" in text and "Please pay whenever convenient" in text and "Thank you" in text


def test_hindi_message(shop):
    c = make_debtor(shop)
    shop.open_customer(c["id"])
    shop.page.click("main button:has-text('WhatsApp reminder')")
    shop.page.click("dialog[open] [data-action=remind-hi]")
    shop.page.wait_for_timeout(400)
    text = shop.page.locator("dialog[open] textarea").input_value()
    assert "Reminder Test" in text and "₹300" in text and "कृपया" in text and "धन्यवाद" in text


def test_no_reminder_when_nothing_owed(shop):
    c = shop.add_customer("Nothing Owed", "0000000084")
    shop.open_customer(c["id"])
    assert "No reminder needed." in shop.main()
