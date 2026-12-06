# Kirana Khata (P06): fixed version

A mobile udhaar (credit) ledger for neighbourhood kirana shops: customers, credit sales, payments, balances, polite WhatsApp reminders, overdue follow-ups, daily summary, monthly statements, suppliers and offer consent.

This repository rebuilds the Kirana Khata group's app (live original: https://kirana-khata-three.vercel.app/) **story by story**, tests every P06 user story, and fixes the bugs that the tests found.

**Live app:** https://suryanshugg.github.io/kirana-khata-fixed/. Tap **Open demo shop** (30 fictional customers, 150 entries).

## How the history is organised

1. `Project setup`: backlog, README, test harness.
2. `Baseline`: the live app's own screens, plus a browser-side `/api` that behaves like the live server, bugs included.
3. `P06-US01` … `P06-US15`: one commit per user story, each with its notes (`docs/stories/USxx.md`: acceptance criteria, where it is in the code, test results) and automated tests (`tests/test_usxx_*.py`).
4. One branch and pull request per bug: #1 BUG-1, #2 BUG-2, #3 BUG-3. Each has a failing test first, then the fix.

## Results

| Story | Result |
|---|---|
| US01 Add customer, duplicate phone warning | Pass |
| US02 Credit sale, amount must be more than 0 | Pass |
| US03 Payment by Cash or UPI, overpayment confirm | Pass |
| US04 Balance = credit − payments, highest first | Pass |
| US05 30 dummy customers, 150 entries | Pass |
| US06 Ten balance test cases | 10 of 10 match |
| US07 Polite reminder in Hindi or English | Pass |
| US08 Daily summary, date change reloads | Pass |
| US09 Overdue after 30 days, cleared → removed | Pass (after BUG-3 fix) |
| US10 Monthly statement, closing balance, CSV | Pass (after BUG-2 fix) |
| US11 Six-step guide in Hindi and English | Pass |
| US12 Shopkeeper session | Script ready; needs a real session |
| US13 Credit limit warning | Pass |
| US14 Supplier purchases and payables | Pass |
| US15 Offers list, opt-outs removed | Pass (after BUG-1 fix) |

There are **61 automated tests, all passing** (53 story tests plus 8 for accounts and Forgot password): see `docs/test-report.md`. The bugs are described in `docs/bugs.md`.

| Bug | Severity | Fix |
|---|---|---|
| BUG-1 Opted in / Opted out could not be saved (server error) | High | Consent stored as 1/0/null (PR #1) |
| BUG-2 Monthly statement 510 px wide on a 375 px phone | Medium | CSS so the page fits (PR #2) |
| BUG-3 "1 days overdue" | Low | `daysPastDue()` wording (PR #3) |

## Shop accounts and Forgot password (email)

- **Sign in** has a **Forgot password?** link. Enter your email and a reset link is emailed to you. The link opens **Set a new password**, then you sign in with the new password.
- Accounts and emails are handled by **Supabase Auth**, which sends the reset email. The app talks to Supabase's auth API directly from the browser; there is no extra server.
- Set-up: put the project's URL and publishable (anon) key in `config.js`. In Supabase, set **Authentication → URL Configuration** Site URL and Redirect URL to the GitHub Pages address. Never put the service_role / secret key in this repo.
- Until `config.js` is filled in, accounts stay in the browser and Forgot password says email isn't set up yet.
- The ledger itself (customers, entries) is still kept in the browser of the device you use. The demo shop needs no account.
- Tests: `tests/test_auth_forgot.py` (8 tests, using a stand-in for Supabase, so no real email is sent).

## Run it on your computer

```bash
python3 -m http.server 8000      # then open http://localhost:8000/
pip install -r requirements-dev.txt && python -m playwright install chromium
pytest                           # 53 story tests
```

## How this version works

- `app.js`, `icons.js`, `styles.css` and `customer.css` are the original app's files with the fixes added. `mock-api.js` answers the app's `/api` routes inside the browser, because the original server's code is not public. `seed.js` holds the demo data, with dates relative to today.
- Data stays in each visitor's browser. **Settings → Reset demo data** restores the sample shop.
- **Customer login** (a portal outside the P06 backlog) needs the live server, so its tab links to the live app.
- Libraries: jsPDF and jspdf-autotable (MIT) for statement PDFs; icons from Lucide (ISC).

## For the Kirana Khata team: fixing the live app

- BUG-2 and BUG-3: run `node docs/apply-frontend-fixes.mjs <path to app.js> <path to styles.css>` in your repo.
- BUG-1: apply `docs/server-fix-offer-consent.md` in your `/api/customers` handlers.

## AI usage

Testing, story notes, the bug fixes, the browser-side server and this documentation were done with Claude, an AI assistant. The original screens and design belong to the Kirana Khata group. US12's results must come from a real session and are not filled in.
