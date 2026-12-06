"""P06-US09 Flag customers whose oldest unpaid credit is over 30 days old."""
import re

from conftest import days_ago


def test_overdue_flag_matches_30_day_rule(shop):
    for c in shop.state()["customers"]:
        assert c["overdue"] == (c["age"] > 30), c["name"]
    assert shop.state()["summary"]["overdue"] == 18


def test_old_credit_flags_then_clearing_removes_flag(shop):
    c = shop.add_customer("Overdue Test", "0000000086")
    shop.entry(c["id"], "credit", 250, day=days_ago(47))
    shop.open_customer(c["id"])
    assert "Overdue" in shop.main()
    shop.go("overdue")
    assert "Overdue Test" in shop.main()
    shop.entry(c["id"], "payment", 250)
    shop.open_customer(c["id"])
    assert "Settled" in shop.main()
    shop.go("overdue")
    assert "Overdue Test" not in shop.main()


def test_exactly_30_days_is_not_overdue(shop):
    c = shop.add_customer("Thirty Days", "0000000087")
    shop.entry(c["id"], "credit", 100, day=days_ago(30))
    assert shop.customer(c["id"])["overdue"] is False
    c2 = shop.add_customer("Thirty One Days", "0000000088")
    shop.entry(c2["id"], "credit", 100, day=days_ago(31))
    assert shop.customer(c2["id"])["overdue"] is True


def test_day_wording_is_singular_for_one_day(shop):
    """Customers one day past the limit must read '1 day', not '1 days' (BUG-3)."""
    c = shop.add_customer("One Day Late", "0000000089")
    shop.entry(c["id"], "credit", 100, day=days_ago(31))
    shop.go("overdue")
    text = shop.main()
    assert re.search(r"\b1 day\b", text)
    assert not re.search(r"\b1 days\b", text)
    shop.open_customer(c["id"])
    assert "1 day overdue" in shop.main()
