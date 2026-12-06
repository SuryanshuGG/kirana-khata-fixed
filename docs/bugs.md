# Bugs found while testing the P06 stories

Every bug has a failing automated test that reproduces it, written before the fix.

| Bug | Severity | Story | Summary | Status |
|---|---|---|---|---|
| BUG-3 | Low | US09 | "1 days overdue" wording | Open |

## BUG-3: "1 days overdue" wording

A customer one day past the 30-day limit shows "1 days overdue" (home follow-up card, Overdue list, customer profile).

- **Steps:** Add udhaar dated 31 days ago → open Overdue customers.
- **Expected:** "1 day overdue"
- **Actual (live app, 6 Dec 2026):** "1 days overdue"
- **Test:** `tests/test_us09_overdue.py::test_day_wording_is_singular_for_one_day`
- **Fix:** Pending.
