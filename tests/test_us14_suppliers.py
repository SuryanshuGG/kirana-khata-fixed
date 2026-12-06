"""P06-US14 Wholesaler purchases and payables."""
import re


def payable(shop, name):
    shop.go("suppliers")
    row = shop.page.locator("tbody tr", has_text=name).inner_text()
    return re.findall(r"₹[\d,]+", row)[-1]


def supplier_entry(shop, sid, action, amount):
    shop.go(f"supplier/{sid}")
    shop.page.click(f"main button:has-text('{action}')")
    shop.form().locator("[name=amount]").fill(str(amount))
    shop.submit()


def test_total_payable(shop):
    shop.go("suppliers")
    assert "₹21,900" in shop.main()


def test_purchase_increases_and_payment_reduces_payable(shop):
    assert payable(shop, "Annapurna Wholesale") == "₹5,800"
    supplier_entry(shop, "S-001", "Record purchase", 1000)
    assert payable(shop, "Annapurna Wholesale") == "₹6,800"
    supplier_entry(shop, "S-001", "Pay supplier", 2500)
    assert payable(shop, "Annapurna Wholesale") == "₹4,300"


def test_add_supplier(shop):
    shop.go("suppliers")
    shop.page.click("main button:has-text('Add supplier')")
    f = shop.form()
    f.locator("[name=name]").fill("Test Wholesale")
    f.locator("[name=contact]").fill("Demo contact")
    shop.submit()
    assert "Test Wholesale" in shop.main()
