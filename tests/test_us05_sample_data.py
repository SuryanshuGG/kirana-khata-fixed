"""P06-US05 30 dummy customers and 150 entries."""
import re


def test_thirty_customers_and_150_entries(shop):
    st = shop.state()
    assert len(st["customers"]) == 30
    assert len(st["entries"]) == 150
    shop.go("customers")
    assert "30 customers" in shop.main()


def test_no_real_phone_numbers(shop):
    for c in shop.state()["customers"]:
        assert re.fullmatch(r"0{6}\d{4}", c["phone"]), c["phone"]  # 0000000001 to 0000000030 cannot be dialled


def test_reset_restores_sample_data(shop):
    shop.add_customer("Extra Customer", "0000000082")
    shop.go("settings")
    shop.page.click("main button:has-text('Reset demo data')")
    shop.submit()
    st = shop.state()
    assert len(st["customers"]) == 30 and len(st["entries"]) == 150
