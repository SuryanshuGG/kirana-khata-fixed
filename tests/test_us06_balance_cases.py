"""P06-US06 Ten balance test cases with known expected results.

Each case starts with a brand-new customer, records the listed entries
through the app's /api, and compares the balance with the expected value.
Amounts are in rupees. Results are recorded in docs/stories/US06.md.
"""
import itertools

import pytest

from conftest import days_ago

CASES = [
    # (case id, entries [(kind, rupees, days ago)], expected balance in rupees, expected overdue)
    ("TC01 single udhaar", [("credit", "500", 0)], 500, False),
    ("TC02 part payment", [("credit", "500", 0), ("payment", "200", 0)], 300, False),
    ("TC03 paid in full", [("credit", "500", 0), ("payment", "500", 0)], 0, False),
    ("TC04 two credits, one payment", [("credit", "300", 1), ("credit", "200", 0), ("payment", "100", 0)], 400, False),
    ("TC05 paise add up", [("credit", "99.50", 0), ("credit", "0.50", 0)], 100, False),
    ("TC06 overpayment leaves advance", [("credit", "500", 0), ("payment", "800", 0)], -300, False),
    ("TC07 four equal payments", [("credit", "1000", 3)] + [("payment", "250", 0)] * 4, 0, False),
    ("TC08 smallest amount", [("credit", "0.01", 0)], 0.01, False),
    ("TC09 mixed decimals", [("credit", "1234.56", 2), ("credit", "765.44", 1), ("credit", "1000", 0), ("payment", "1500", 0)], 1500, False),
    ("TC10 old credit cleared first", [("credit", "300", 40), ("payment", "300", 0), ("credit", "200", 0)], 200, False),
]

_phones = (f"00000005{n:02d}" for n in itertools.count(10))


@pytest.mark.parametrize("name,entries,expected,overdue", CASES, ids=[c[0].split()[0] for c in CASES])
def test_balance_case(shop, name, entries, expected, overdue):
    c = shop.add_customer(name, next(_phones))
    for kind, amount, ago in entries:
        body = {"customer_id": c["id"], "kind": kind, "amount": amount, "day": days_ago(ago),
                "mode": "Cash" if kind == "payment" else None, "note": name, "confirmation": "overpayment"}
        status = shop.page.evaluate(
            "b => fetch('/api/entries', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then(r => r.status)", body)
        assert status == 200
    got = shop.customer(c["id"])
    assert got["balance"] == round(expected * 100)
    assert got["overdue"] is overdue
