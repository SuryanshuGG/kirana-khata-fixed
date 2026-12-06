# Bug 1: server fix for saving offer consent (US15)

The server code is not public, so this fix describes what to change rather than giving a line-by-line patch. Apply it in the `/api/customers` handlers.

## What happens

| Value the app sends for `offer_consent` | Server reply |
|---|---|
| `null` (Unrecorded) | 200, saved |
| `true` (Opted in) | **500**: "The ledger is temporarily unavailable." |
| `false` (Opted out) | **500**: same error |
| `1`, `0`, `"1"`, `"0"`, `"true"`, `"yes"` | 422: "Choose a valid offer consent status." |

The bug affects both requests:
- `POST /api/customers` (adding a customer with Opted in or Opted out);
- `PATCH /api/customers/:id` (editing one).

## Likely cause

The validation step accepts `true`, `false` and `null`, and `/api/state` returns the stored value as `1`, `0` or `null`. So the database column holds a number. The crash comes when the JavaScript `true` or `false` is passed straight to the database. SQLite drivers such as better-sqlite3 and libSQL refuse booleans and throw "can only bind numbers, strings, bigints, buffers, and null". The `catch` block turns that into the generic 500 message.

## Fix

Convert the value after validation and before the INSERT or UPDATE:

```js
// after validating offer_consent is true, false or null
const consentValue = offer_consent === null ? null : (offer_consent ? 1 : 0);
// use consentValue, not offer_consent, in the INSERT and UPDATE parameters
```

If the database is Postgres with a BOOLEAN column, the cause is different. Read the real error in the Vercel function logs (Vercel → Project → Logs, filter for `/api/customers`), then fix the SQL there.

Also log the real error inside the `catch` block, for example `console.error(err)`, so a failure like this shows up in the logs next time.

## Retest (US15)

1. Open the demo shop. Edit a customer and set Offer consent to **Opted in**, then Save. It saves, and the customer appears on the Offer consent page (13 customers instead of 12).
2. Edit the same customer and set **Opted out**, then Save. It saves, and the customer disappears from the list.
3. Add a new customer with **Opted in** chosen. It saves with no error.
4. Reset the demo data from Settings.
