"""P06-US11 Illustrated guide in Hindi and English, six steps."""


def steps(shop):
    return [a.inner_text() for a in shop.page.locator(".guide-card").all()]


def test_six_illustrated_steps_in_english(shop):
    shop.go("guide")
    en = steps(shop)
    assert len(en) == 6
    assert shop.page.locator(".guide-card .guide-art svg").count() >= 6
    joined = " ".join(en)
    for words in ["Add a customer", "Record udhaar", "Record a payment"]:
        assert words in joined


def test_hindi_has_the_same_six_steps(shop):
    shop.go("guide")
    en = steps(shop)
    shop.page.click("[data-action=guide-hi]")
    shop.page.wait_for_timeout(200)
    hi = steps(shop)
    assert len(hi) == len(en) == 6
    for i, (e, h) in enumerate(zip(en, hi), 1):
        assert f"{i}." in e and f"{i}." in h
    joined = " ".join(hi)
    for words in ["ग्राहक जोड़ें", "उधार दर्ज करें", "भुगतान दर्ज करें"]:
        assert words in joined
