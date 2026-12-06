# Bugs found while testing the P06 stories

Every bug has a failing automated test that reproduces it, written before the fix.

| Bug | Severity | Story | Summary | Status |
|---|---|---|---|---|
| BUG-1 | High | US15 (also US01) | Opted in / Opted out cannot be saved | Fixed |
| BUG-2 | Medium | US10 | Monthly statement wider than a phone screen | Fixed |
| BUG-3 | Low | US09 | "1 days overdue" wording | Fixed |

## BUG-1: Opted in / Opted out cannot be saved

Setting a customer's Offer consent to Opted in or Opted out fails with "The ledger is temporarily unavailable. Please try again." (server error 500). Adding a new customer with consent chosen fails the same way. Only "Unrecorded" saves, so the offers list can never change.

- **Steps:** Open a customer → Edit customer → Offer consent: Opted in → Save changes.
- **Expected:** Saved; customer appears on Offer consent list
- **Actual (live app, 6 Dec 2026):** Error 500 "The ledger is temporarily unavailable."
- **Test:** `tests/test_us15_offers.py (3 tests)`
- **Fix:** `customerInput()` in `mock-api.js` stores true/false/null as 1/0/null. For the live server, the same change is described in `docs/server-fix-offer-consent.md`.

## BUG-2: Monthly statement wider than a phone screen

On a 375 px phone the Monthly statement page is 510 px wide: the month field, figures and table run off the right edge.

- **Steps:** Open on a phone → Reports → Monthly statement.
- **Expected:** Page fits the screen (375 px)
- **Actual (live app, 6 Dec 2026):** Page is 510 px wide
- **Test:** `tests/test_us10_statement.py::test_statement_fits_phone_screen`
- **Fix:** Three CSS rules at the end of `styles.css`: the `.stack` grid column may shrink (`minmax(0, 1fr)`, `min-width: 0`), and on phones the filters use one column.

## BUG-3: "1 days overdue" wording

A customer one day past the 30-day limit shows "1 days overdue" (home follow-up card, Overdue list, customer profile).

- **Steps:** Add udhaar dated 31 days ago → open Overdue customers.
- **Expected:** "1 day overdue"
- **Actual (live app, 6 Dec 2026):** "1 days overdue"
- **Test:** `tests/test_us09_overdue.py::test_day_wording_is_singular_for_one_day`
- **Fix:** `daysPastDue()` in `app.js` returns "1 day" or "N days"; the three places use it.
