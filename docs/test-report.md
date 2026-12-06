# Test report

Full run of `pytest` on `main` after the three bug fixes were merged (6 Dec 2026): **53 passed, 0 failed**.

Before the fixes (the baseline, which behaves like the live app): 48 passed, 5 failed. The 5 failures were exactly BUG-1 (3 tests), BUG-2 (1) and BUG-3 (1).

| Story file | Tests | Result |
|---|---|---|
| `test_us01_add_customer.py` | 4 | All pass |
| `test_us02_credit_sale.py` | 4 | All pass |
| `test_us03_payment.py` | 3 | All pass |
| `test_us04_balance.py` | 3 | All pass |
| `test_us05_sample_data.py` | 3 | All pass |
| `test_us06_balance_cases.py` | 10 | All pass |
| `test_us07_reminder.py` | 3 | All pass |
| `test_us08_daily_summary.py` | 3 | All pass |
| `test_us09_overdue.py` | 4 | All pass |
| `test_us10_statement.py` | 5 | All pass |
| `test_us11_guide.py` | 2 | All pass |
| `test_us13_credit_limit.py` | 2 | All pass |
| `test_us14_suppliers.py` | 3 | All pass |
| `test_us15_offers.py` | 4 | All pass |

US12 (shopkeeper session) is not automated: see `docs/stories/US12.md`.

## How to run

```bash
pip install -r requirements-dev.txt && python -m playwright install chromium
pytest                                  # starts a local server by itself
KK_URL=https://suryanshugg.github.io/kirana-khata-fixed/ pytest   # against the live site
```
