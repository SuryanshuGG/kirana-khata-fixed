// Kirana Khata — in-browser stand-in for the /api server, used by the fixed preview.
// It answers the same /api routes the real app calls, with the same rules and
// messages observed on the live app (6 Dec 2026), and keeps data in this browser.
(() => {
  "use strict";
  const KEY = "kk-preview-v1";
  const SEED = window.KK_SEED;
  const realFetch = window.fetch.bind(window);
  let memory = null;

  // ---------- storage ----------
  function load() {
    if (memory) return memory;
    try { memory = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { memory = null; }
    if (!memory || typeof memory !== "object") memory = { shops: {}, users: {}, session: null };
    return memory;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* storage unavailable: keep in memory */ }
  }

  // ---------- helpers ----------
  const pad = n => String(n).padStart(2, "0");
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function addDays(key, n) {
    const d = new Date(`${key}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) {
    return Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 864e5);
  }
  function validDay(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).toUpperCase();
  const shortId = () => uid().replace(/-/g, "").slice(0, 12);
  const moneyFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const rupees = paise => moneyFmt.format(paise / 100).replace("-", "−");
  const str = v => (typeof v === "string" ? v.trim() : "");

  class ApiError extends Error {
    constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; }
  }
  const fail = (status, message, extra) => { throw new ApiError(status, message, extra); };

  function parseAmount(value, { allowZero = false } = {}) {
    const text = typeof value === "number" ? String(value) : str(value);
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) fail(422, "Enter a valid rupee amount with up to two decimal places.");
    const paise = Math.round(Number(text) * 100);
    if (paise <= 0 && !allowZero) fail(422, "Amount must be greater than zero.");
    return paise;
  }
  function normalisePhone(value) {
    const raw = str(value).replace(/[\s()-]/g, "");
    if (/^\+91[6-9]\d{9}$/.test(raw)) return raw;
    if (/^[6-9]\d{9}$/.test(raw)) return `+91${raw}`;
    if (/^\d{10}$/.test(raw)) return raw; // fictional test numbers such as 0000000012
    fail(422, "Enter a 10-digit Indian mobile number, optionally starting with +91.");
  }
  async function sha(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  // ---------- shops ----------
  function seedShop(source = SEED, { demo = 1, name, owner } = {}) {
    const today = todayKey();
    const notes = source.notes || [];
    const customers = source.customers.map(([id, cname, area, phone, limit, consent]) =>
      ({ id, name: cname, area, phone, credit_limit: limit, offer_consent: consent }));
    let seq = 0;
    const entries = source.entries.map(([id, customer_id, k, amount, offset, m, note]) => ({
      id, customer_id, kind: k === "c" ? "credit" : "payment", amount, day: addDays(today, -offset),
      mode: m === "C" ? "Cash" : m === "U" ? "UPI" : null, note: notes[note] ?? "", seq: Number(id.replace(/\D/g, "")) || ++seq,
    }));
    const suppliers = source.suppliers.map(([id, sname, contact, note]) => ({ id, name: sname, contact, note }));
    const supplier_entries = source.sentries.map(([id, supplier_id, kind, amount, offset, note]) => ({
      id, supplier_id, kind, amount, day: addDays(today, -offset), note, seq: Number(id.replace(/\D/g, "")),
    }));
    return {
      id: shortId().toLowerCase(), demo, name: name || source.shop[0], owner: owner || source.shop[1],
      customers, entries, suppliers, supplier_entries, seq: 1000, requests: {},
    };
  }
  function currentShop() {
    const db = load();
    const s = db.session;
    if (!s || s.type !== "shop" || !db.shops[s.id]) fail(401, "Please sign in again.");
    return db.shops[s.id];
  }
  const nextSeq = shop => (shop.seq = (shop.seq || 1000) + 1);

  function customerView(shop, c, today) {
    const mine = shop.entries.filter(e => e.customer_id === c.id)
      .sort((a, b) => a.day.localeCompare(b.day) || a.seq - b.seq);
    const credit = mine.filter(e => e.kind === "credit").reduce((s, e) => s + e.amount, 0);
    const payments = mine.filter(e => e.kind === "payment").reduce((s, e) => s + e.amount, 0);
    let left = payments, oldest = null;
    for (const e of mine) {
      if (e.kind !== "credit") continue;
      if (left >= e.amount) left -= e.amount;
      else { oldest = e.day; break; }
    }
    const age = oldest ? daysBetween(oldest, today) : 0;
    return { ...c, credit, payments, balance: credit - payments, oldest, age, overdue: age > 30 };
  }
  function clean(e) {
    const { seq, ...rest } = e;
    return rest;
  }
  function state(shop) {
    const today = todayKey();
    const customers = shop.customers.map(c => customerView(shop, c, today))
      .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
    const byNewest = (a, b) => b.day.localeCompare(a.day) || b.seq - a.seq;
    const entries = shop.entries.slice().sort(byNewest).map(clean);
    const suppliers = shop.suppliers.map(s => {
      const mine = shop.supplier_entries.filter(e => e.supplier_id === s.id);
      const credit = mine.filter(e => e.kind === "purchase").reduce((t, e) => t + e.amount, 0);
      const payments = mine.filter(e => e.kind === "payment").reduce((t, e) => t + e.amount, 0);
      return { ...s, credit, payments, balance: credit - payments };
    });
    const supplier_entries = shop.supplier_entries.slice().sort(byNewest).map(clean);
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const key = addDays(today, -i);
      const list = shop.entries.filter(e => e.day === key);
      daily.push({ key, credit: list.filter(e => e.kind === "credit").reduce((t, e) => t + e.amount, 0),
        payments: list.filter(e => e.kind === "payment").reduce((t, e) => t + e.amount, 0) });
    }
    const monthly = [];
    const [y, m] = today.split("-").map(Number);
    for (let i = 3; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 1));
      const key = d.toISOString().slice(0, 7);
      const list = shop.entries.filter(e => e.day.startsWith(key));
      monthly.push({ key, credit: list.filter(e => e.kind === "credit").reduce((t, e) => t + e.amount, 0),
        payments: list.filter(e => e.kind === "payment").reduce((t, e) => t + e.amount, 0) });
    }
    return {
      shop: { demo: shop.demo, id: shop.id, name: shop.name, owner: shop.owner }, today, customers, entries,
      suppliers, supplier_entries,
      summary: { active: customers.length, daily, monthly, outstanding: customers.reduce((t, c) => t + Math.max(c.balance, 0), 0),
        overdue: customers.filter(c => c.overdue).length },
    };
  }

  // ---------- validation ----------
  function customerInput(shop, body, existingId) {
    const name = str(body.name);
    if (!name) fail(422, "Customer name is required.");
    if (name.length > 100) fail(422, "Customer name must be 100 characters or fewer.");
    const area = str(body.area);
    if (!area) fail(422, "Area is required.");
    if (area.length > 80) fail(422, "Area must be 80 characters or fewer.");
    const phone = normalisePhone(body.phone);
    const limitText = body.credit_limit === null || body.credit_limit === undefined ? "" : String(body.credit_limit).trim();
    const credit_limit = limitText === "" ? null : parseAmount(limitText);
    const consent = body.offer_consent;
    if (!(consent === null || consent === undefined || consent === true || consent === false)) fail(422, "Choose a valid offer consent status.");
    // Reproduces the live app (BUG-1): true/false pass validation, then the save fails with a server error.
    if (consent === true || consent === false) throw new Error("offer_consent value was not converted for storage");
    const offer_consent = null;
    if (shop.customers.some(c => c.phone === phone && c.id !== existingId)) fail(409, "A customer with this phone number already exists.");
    return { name, area, phone, credit_limit, offer_consent };
  }
  function entryDay(value) {
    if (!validDay(value)) fail(422, "Choose a valid transaction date.");
    if (value > todayKey()) fail(422, "Choose a transaction date on or before today.");
    return value;
  }
  function noteText(value) {
    const note = str(value);
    if (note.length > 300) fail(422, "Notes must be 300 characters or fewer.");
    return note;
  }

  // ---------- routes ----------
  async function handle(method, url, body) {
    const db = load();
    const path = url.pathname.replace(/^.*?\/api\//, "/api/");
    const q = url.searchParams;
    let m;

    if (path === "/api/session" && method === "GET") {
      const s = db.session;
      if (s?.type === "shop" && db.shops[s.id]) {
        const shop = db.shops[s.id];
        return { shop: { id: shop.id, name: shop.name, owner: shop.owner, demo: shop.demo } };
      }
      return {};
    }
    if (path === "/api/demo" && method === "POST") {
      let id = Object.keys(db.shops).find(k => db.shops[k].demo && !db.shops[k].imported);
      if (!id) { const shop = seedShop(); db.shops[shop.id] = shop; id = shop.id; }
      db.session = { type: "shop", id };
      save();
      return { ok: true };
    }
    if (path === "/api/demo/import" && method === "POST") {
      const shop = importDemo(body);
      db.shops[shop.id] = shop;
      db.session = { type: "shop", id: shop.id };
      save();
      return { ok: true };
    }
    if (path === "/api/register" && method === "POST") {
      const name = str(body.name), owner = str(body.owner), email = str(body.email).toLowerCase(), password = String(body.password || "");
      if (!name) fail(422, "Shop name is required.");
      if (!owner) fail(422, "Your name is required.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, "Enter a valid email address.");
      if (password.length < 10) fail(422, "Use at least 10 characters for your password.");
      if (db.users[email]) fail(409, "An account with this email already exists. Sign in instead.");
      const salt = shortId();
      const shop = { id: shortId().toLowerCase(), demo: 0, name, owner, customers: [], entries: [], suppliers: [], supplier_entries: [], seq: 1000, requests: {} };
      db.shops[shop.id] = shop;
      db.users[email] = { salt, hash: await sha(salt + password), shop: shop.id };
      db.session = { type: "shop", id: shop.id };
      save();
      return { ok: true };
    }
    if (path === "/api/login" && method === "POST") {
      const email = str(body.email).toLowerCase(), password = String(body.password || "");
      const user = db.users[email];
      if (!user || user.hash !== await sha(user.salt + password) || !db.shops[user.shop]) fail(401, "Email or password is incorrect.");
      db.session = { type: "shop", id: user.shop };
      save();
      return { ok: true };
    }
    if (path === "/api/logout" && method === "POST") {
      db.session = null;
      save();
      return { ok: true };
    }

    const shop = currentShop();

    if (path === "/api/state" && method === "GET") return state(shop);

    if (path === "/api/customers" && method === "POST") {
      const data = customerInput(shop, body, null);
      const c = { id: `C-${shortId()}`, ...data };
      shop.customers.push(c);
      save();
      return customerView(shop, c, todayKey());
    }
    if ((m = path.match(/^\/api\/customers\/([^/]+)$/)) && method === "PATCH") {
      const c = shop.customers.find(x => x.id === decodeURIComponent(m[1]));
      if (!c) fail(404, "Customer not found.");
      Object.assign(c, customerInput(shop, body, c.id));
      save();
      return customerView(shop, c, todayKey());
    }
    if (path === "/api/entries" && method === "POST") {
      if (body.request_id && shop.requests[body.request_id]) return shop.requests[body.request_id];
      const c = shop.customers.find(x => x.id === body.customer_id);
      if (!c) fail(422, "Choose a customer.");
      const kind = body.kind;
      if (kind !== "credit" && kind !== "payment") fail(422, "Choose udhaar or payment.");
      const amount = parseAmount(body.amount);
      const day = entryDay(body.day);
      let mode = null;
      if (kind === "payment") {
        mode = body.mode ?? "Cash";
        if (mode !== "Cash" && mode !== "UPI") fail(422, "Choose Cash or UPI as the payment mode.");
      }
      const note = noteText(body.note);
      const view = customerView(shop, c, todayKey());
      if (kind === "payment" && amount > view.balance && body.confirmation !== "overpayment") {
        fail(409, `This payment exceeds the outstanding balance of ${rupees(Math.max(view.balance, 0))} and leaves an advance of ${rupees(amount - Math.max(view.balance, 0))}.`, { confirmation: "overpayment" });
      }
      if (kind === "credit" && c.credit_limit !== null && view.balance + amount > c.credit_limit && body.confirmation !== "credit-limit") {
        fail(409, `The new balance of ${rupees(view.balance + amount)} exceeds the credit limit of ${rupees(c.credit_limit)}.`, { confirmation: "credit-limit" });
      }
      const entry = { id: `TX-${uid()}`, customer_id: c.id, kind, amount, day, mode, note, seq: nextSeq(shop) };
      shop.entries.push(entry);
      const result = { ...clean(entry), balance: customerView(shop, c, todayKey()).balance };
      if (body.request_id) shop.requests[body.request_id] = result;
      save();
      return result;
    }
    if (path === "/api/suppliers" && method === "POST") {
      const name = str(body.name), contact = str(body.contact), note = noteText(body.note);
      if (!name) fail(422, "Supplier name is required.");
      if (!contact) fail(422, "Contact details are required.");
      const s = { id: `S-${shortId()}`, name, contact, note };
      shop.suppliers.push(s);
      save();
      return s;
    }
    if (path === "/api/supplier-entries" && method === "POST") {
      if (body.request_id && shop.requests[body.request_id]) return shop.requests[body.request_id];
      const s = shop.suppliers.find(x => x.id === body.supplier_id);
      if (!s) fail(422, "Choose a supplier.");
      const kind = body.kind;
      if (kind !== "purchase" && kind !== "payment") fail(422, "Choose purchase or payment.");
      const entry = { id: `ST-${uid()}`, supplier_id: s.id, kind, amount: parseAmount(body.amount), day: entryDay(body.day), note: noteText(body.note), seq: nextSeq(shop) };
      shop.supplier_entries.push(entry);
      const mine = shop.supplier_entries.filter(e => e.supplier_id === s.id);
      const balance = mine.reduce((t, e) => t + (e.kind === "purchase" ? e.amount : -e.amount), 0);
      const result = { ...clean(entry), balance };
      if (body.request_id) shop.requests[body.request_id] = result;
      save();
      return result;
    }
    if (path === "/api/settings" && method === "PATCH") {
      const name = str(body.name), owner = str(body.owner);
      if (!name) fail(422, "Shop name is required.");
      if (!owner) fail(422, "Your name is required.");
      shop.name = name.slice(0, 100);
      shop.owner = owner.slice(0, 100);
      save();
      return { ok: true };
    }
    if (path === "/api/demo/reset" && method === "POST") {
      if (!shop.demo) fail(403, "Only a demo shop can be reset.");
      const fresh = seedShop();
      Object.assign(shop, { ...fresh, id: shop.id });
      save();
      return { ok: true };
    }
    if (path === "/api/statement" && method === "GET") {
      const c = shop.customers.find(x => x.id === q.get("customer"));
      if (!c) fail(404, "Customer not found.");
      const month = q.get("month") || "";
      if (!/^\d{4}-\d{2}$/.test(month) || month > todayKey().slice(0, 7)) fail(422, "Choose a valid statement month.");
      const mine = shop.entries.filter(e => e.customer_id === c.id).sort((a, b) => a.day.localeCompare(b.day) || a.seq - b.seq);
      const signed = e => (e.kind === "payment" ? -e.amount : e.amount);
      const opening = mine.filter(e => e.day < `${month}-01`).reduce((t, e) => t + signed(e), 0);
      const inMonth = mine.filter(e => e.day.startsWith(month));
      const credit = inMonth.filter(e => e.kind === "credit").reduce((t, e) => t + e.amount, 0);
      const payments = inMonth.filter(e => e.kind === "payment").reduce((t, e) => t + e.amount, 0);
      return { shop: shop.name, customer: { id: c.id, name: c.name, area: c.area, phone: c.phone }, month,
        entries: inMonth.map(clean), opening, closing: opening + credit - payments, credit, payments, balance: credit - payments };
    }
    if (path === "/api/reminder" && method === "GET") {
      const c = shop.customers.find(x => x.id === q.get("customer"));
      if (!c) fail(404, "Customer not found.");
      const view = customerView(shop, c, todayKey());
      if (view.balance <= 0) fail(422, "This customer has no outstanding balance.");
      const amount = rupees(view.balance);
      const message = q.get("lang") === "hi"
        ? `नमस्ते ${c.name} जी, ${shop.name} की बही के अनुसार आपका ${amount} बकाया है। कृपया अपनी सुविधा के अनुसार भुगतान कर दें। आपके सहयोग के लिए धन्यवाद!`
        : `Hello ${c.name} ji, a gentle reminder that your outstanding balance at ${shop.name} is ${amount}. Please pay whenever convenient. Thank you for your continued support!`;
      return { demo: Boolean(shop.demo), message, phone: c.phone };
    }
    fail(404, "This feature isn’t available in the preview.");
  }

  // Upload format: { "shop": {"name","owner"}, "customers": [{"id","name","area","phone","credit_limit","offer_consent"}],
  //   "entries": [{"customer_id","kind":"credit|payment","amount" (rupees),"day":"YYYY-MM-DD","mode":"Cash|UPI","note"}] }
  function importDemo(data) {
    if (!data || !Array.isArray(data.customers) || !Array.isArray(data.entries)) fail(422, "The dataset needs customers and entries lists.");
    if (data.customers.length > 100 || data.entries.length > 500) fail(422, "The dataset is too large for a demo shop.");
    const shop = { id: shortId().toLowerCase(), demo: 1, imported: true, name: str(data.shop?.name) || "Demo Shop",
      owner: str(data.shop?.owner) || "Demo Owner", customers: [], entries: [], suppliers: [], supplier_entries: [], seq: 1000, requests: {} };
    const ids = {};
    data.customers.forEach((raw, i) => {
      try {
        const c = { id: `C-${shortId()}`, ...customerInput(shop, { ...raw, credit_limit: raw.credit_limit ?? "",
          offer_consent: raw.offer_consent === 1 || raw.offer_consent === true ? true : raw.offer_consent === 0 || raw.offer_consent === false ? false : null }, null) };
        shop.customers.push(c);
        ids[raw.id ?? i] = c.id;
      } catch (e) { fail(422, `Customer ${i + 1}: ${e.message}`); }
    });
    data.entries.forEach((raw, i) => {
      try {
        const customer_id = ids[raw.customer_id];
        if (!customer_id) fail(422, "Unknown customer.");
        if (raw.kind !== "credit" && raw.kind !== "payment") fail(422, "Kind must be credit or payment.");
        const mode = raw.kind === "payment" ? (raw.mode === "UPI" ? "UPI" : "Cash") : null;
        shop.entries.push({ id: `TX-${uid()}`, customer_id, kind: raw.kind, amount: parseAmount(raw.amount), day: entryDay(raw.day), mode, note: noteText(raw.note), seq: nextSeq(shop) });
      } catch (e) { fail(422, `Entry ${i + 1}: ${e.message}`); }
    });
    return shop;
  }

  // ---------- fetch bridge ----------
  window.fetch = async (input, init = {}) => {
    const raw = typeof input === "string" ? input : input.url;
    const url = new URL(raw, location.href);
    if (url.origin !== location.origin || !/\/api\//.test(url.pathname)) return realFetch(input, init);
    const method = (init.method || "GET").toUpperCase();
    let body = {};
    if (init.body) { try { body = JSON.parse(init.body); } catch { body = {}; } }
    try {
      const result = await handle(method, url, body || {});
      return new Response(JSON.stringify(result), { status: 200, headers: { "Content-Type": "application/json" } });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const payload = { error: error instanceof ApiError ? error.message : "The ledger is temporarily unavailable. Please try again.", ...(error.extra || {}) };
      if (!(error instanceof ApiError)) console.error(error);
      return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
    }
  };
})();
