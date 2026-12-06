import { icons } from "./icons.js";
import { createCustomerPortal } from "./customer.js";

const app = document.querySelector("#app");
const modal = document.querySelector("#dialog");
const statusBox = document.querySelector("#toast");
const moneyFmt = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const nav = [
  ["home", "Home", "house"], ["customers", "Customers", "users-round"],
  ["transactions", "Transactions", "arrow-left-right"], ["reports", "Reports", "chart-no-axes-column"],
  ["settings", "Settings", "settings"],
];
const extra = [["suppliers", "Suppliers", "package"], ["consent", "Offer consent", "shield-check"],
  ["guide", "Help guide", "circle-help"]];
const titles = Object.fromEntries([...nav, ...extra].map(([key, label]) => [key, label]));
let state = null;
let authMode = "login";
let view = "";
let activeReport = null;
let chartMode = "daily";
let language = "en";
let reportDay = "";
let reportMonth = "";
let reportCustomer = "";
let pendingToast = 0;
let reportRequest = 0;
let loadRequest = 0;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function ico(name, cls = "") {
  const nodes = icons[name] || icons["book-open"];
  return `<svg class="icon ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${nodes.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([key]) => key !== "key").map(([key, value]) => `${key}="${value}"`).join(" ")}></${tag}>`).join("")}</svg>`;
}

function daysPastDue(c) {
  const d = c.age - 30;
  return `${d} day${d === 1 ? "" : "s"}`;
}

function rupees(cents) {
  return moneyFmt.format(cents / 100).replace("-", "−");
}

function dayLabel(day, format = dayFmt) {
  return day ? format.format(new Date(`${day}T00:00:00Z`)) : "—";
}

function badge(text, shade = "", icon = "") {
  return `<span class="badge ${shade}">${icon ? ico(icon) : ""}${esc(text)}</span>`;
}

function button(label, icon, action, variant = "", id = "") {
  return `<button type="button" class="btn ${variant}" data-action="${action}"${id ? ` data-id="${esc(id)}"` : ""}>${icon ? ico(icon) : ""}${esc(label)}</button>`;
}

function link(label, icon, target, variant = "") {
  return `<a class="btn ${variant}" href="#${target}">${icon ? ico(icon) : ""}${esc(label)}</a>`;
}

function textLink(label, target) {
  return `<a class="text-link" href="#${target}">${esc(label)}${ico("chevron-right")}</a>`;
}

function empty(text, icon = "book-open") {
  return `<div class="empty-state">${ico(icon, "lg")}${esc(text)}</div>`;
}

function brand(route = "home", caption = "The shopkeeper’s ledger") {
  return `<a class="brand" href="#${route}" aria-label="Kirana Khata home">
    <span class="brand-mark"><img src="favicon.svg" alt=""></span>
    <span><span class="brand-name">KIRANA KHATA</span><span class="brand-caption">${esc(caption)}</span></span>
  </a>`;
}

function avatar(name, tone = 0) {
  const initials = Array.from(name.trim().split(/\s+/).slice(0, 2), part => Array.from(part)[0]).join("").toUpperCase();
  return `<span class="avatar" data-tone="${tone % 4}" aria-hidden="true">${esc(initials)}</span>`;
}

function headline(name, more = "", actions = "") {
  return `<header class="page-head"><div><h1>${esc(name)}</h1>${more ? `<p>${esc(more)}</p>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}</header>`;
}

function panelHead(name, more = "", action = "") {
  return `<div class="panel-head"><div><h2>${esc(name)}</h2>${more ? `<p>${esc(more)}</p>` : ""}</div>${action}</div>`;
}

function navigation(items, current) {
  return items.map(([key, label, icon]) => `<a class="nav-link" href="#${key}" ${key === current ? 'aria-current="page"' : ""}>${ico(icon)}<span>${label}</span></a>`).join("");
}

function shell(current, content) {
  return `<div class="shell">
    <aside class="sidebar">
      ${brand()}
      <nav aria-label="Workspace"><div class="nav-group"><p class="nav-caption">Workspace</p>${navigation(nav, current)}</div>
      <div class="nav-group"><p class="nav-caption">Shop tools</p>${navigation(extra, current)}</div></nav>
      <div class="sidebar-foot"><div class="shop-badge">${avatar(state.shop.name)}<div><strong>${esc(state.shop.name)}</strong><small>${esc(state.shop.owner)}</small></div></div></div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <div class="mobile-brand">${brand()}</div>
        <div class="top-title">${ico("store")} ${esc(titles[current] || "Home")}</div>
        <div class="top-actions">
          ${state.shop.demo ? badge("Demo shop", "amber") : ""}
          <a href="#overdue" class="btn icon-only top-notice" aria-label="Overdue customers">${ico("bell")}${state.summary.overdue ? '<span class="notice-dot"></span>' : ""}</a>
          <button type="button" class="btn primary" data-action="quick">${ico("plus")}<span>New</span></button>
        </div>
      </header>
      <main class="main" id="main-content" tabindex="-1">${content}</main>
    </div>
    <nav class="mobile-nav" aria-label="Main navigation">${navigation(nav, current)}</nav>
  </div>`;
}

async function api(path, method = "GET", data) {
  const options = { method };
  if (data !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), result, { status: response.status });
  return result;
}

async function reload() {
  const req = ++loadRequest;
  const latest = await api("/api/state");
  if (req !== loadRequest) return;
  state = latest;
  reportDay ||= state.today;
  reportMonth ||= state.today.slice(0, 7);
  app.setAttribute("aria-busy", "false");
  render();
}

function toast(message, error = false) {
  window.clearTimeout(pendingToast);
  statusBox.className = error ? "show error" : "show";
  statusBox.textContent = message;
  pendingToast = window.setTimeout(() => { statusBox.className = ""; }, 3800);
}

function auth() {
  const register = authMode === "register";
  app.setAttribute("aria-busy", "false");
  app.innerHTML = `<div class="auth">
    <section class="auth-intro">
      ${brand()}
      <h1>Har Udhaar Ka Hisaab,<br>Ab Digital.</h1>
      <p>Keep customer credit, payments and supplier balances in one ledger for your kirana shop.</p>
      <div class="auth-points">
        <div>${ico("book-open-check")} Record udhaar and payments in seconds</div>
        <div>${ico("hand-coins")} See exactly who owes what</div>
        <div>${ico("file-text")} Close the day with a clear summary</div>
      </div>
    </section>
    <main class="auth-main" id="main-content" tabindex="-1"><div class="auth-box">
      ${portal.authTabs(false)}
      <h2>${register ? "Create your shop" : "Welcome back"}</h2>
      <p>${register ? "Start a private ledger for your shop." : "Sign in to open your shop’s ledger."}</p>
      <form data-form="auth" class="stack">
        ${register ? `${field("Shop name", "name", { required: true, max: 100, autocomplete: "organization" })}${field("Your name", "owner", { required: true, max: 100, autocomplete: "name" })}` : ""}
        ${field("Email", "email", { type: "email", required: true, max: 160, autocomplete: "username" })}
        ${field("Password", "password", { type: "password", required: true, max: 160, min: register ? 10 : null, autocomplete: register ? "new-password" : "current-password", help: register ? "Use at least 10 characters." : "" })}
        ${register ? "" : '<p class="auth-forgot"><a class="text-link" href="#forgot-password">Forgot password?</a></p>'}
        <div class="form-error" role="alert" hidden></div>
        <button class="btn primary" type="submit">${register ? "Create shop" : "Sign in"}</button>
      </form>
      <p class="auth-foot">${button(register ? "Back to sign in" : "Create a shop account", "", "toggle-auth", "ghost small")}</p>
      <div class="auth-divider">Explore Kirana Khata</div>
      <div class="actions">
        ${button("Open demo shop", "store", "demo")}
        ${button("Upload demo dataset", "upload", "demo-import")}
      </div>
      <p class="auth-foot meta">Try the ledger with built-in sample data or upload a fictional dataset. This fixed preview keeps all data in your browser.</p>
    </div></main>
  </div>`;
}

function authPage(title, intro, body) {
  app.setAttribute("aria-busy", "false");
  document.title = `${title} · Kirana Khata`;
  app.innerHTML = `<div class="auth">
    <section class="auth-intro">
      ${brand("shopkeeper-login")}
      <h1>Har Udhaar Ka Hisaab,<br>Ab Digital.</h1>
      <p>Keep customer credit, payments and supplier balances in one ledger for your kirana shop.</p>
    </section>
    <main class="auth-main" id="main-content" tabindex="-1"><div class="auth-box">
      <h2>${esc(title)}</h2>
      <p>${esc(intro)}</p>
      ${body}
      <p class="auth-foot"><a class="text-link" href="#shopkeeper-login">${ico("arrow-left")}Back to sign in</a></p>
    </div></main>
  </div>`;
  app.querySelector("main input")?.focus();
}

function forgotPassword() {
  authPage("Forgot password", "Enter the email you signed up with. We’ll email you a link to set a new password.",
    `<form data-form="forgot" class="stack">
      ${field("Email", "email", { type: "email", required: true, max: 160, autocomplete: "username" })}
      <div class="form-error" role="alert" hidden></div>
      <button class="btn primary" type="submit">Email me a reset link</button>
    </form>`);
}

function resetPassword() {
  let problem = "";
  let ready = false;
  try {
    problem = sessionStorage.getItem("kk-recovery-error") || "";
    ready = Boolean(sessionStorage.getItem("kk-recovery"));
  } catch { ready = true; }
  if (problem || !ready) {
    authPage("Reset link not valid", problem || "Open the link from your password reset email, or request a new one.",
      `<a class="btn primary" href="#forgot-password">Request a new link</a>`);
    return;
  }
  authPage("Set a new password", "Choose a new password for your shop account.",
    `<form data-form="new-password" class="stack">
      ${field("New password", "password", { type: "password", required: true, max: 160, min: 10, autocomplete: "new-password", help: "Use at least 10 characters." })}
      ${field("Confirm new password", "confirm", { type: "password", required: true, max: 160, min: 10, autocomplete: "new-password" })}
      <div class="form-error" role="alert" hidden></div>
      <button class="btn primary" type="submit">Save new password</button>
    </form>`);
}

function field(label, name, { value = "", type = "text", required = false, max, min, placeholder = "", hint = "", inputmode, autocomplete, help = "", wide = false } = {}) {
  return `<label class="field ${wide ? "full wide" : ""}"><span>${esc(label)}</span>
    <input type="${type}" name="${name}" value="${esc(value)}"${required ? " required" : ""}${max && (type === "date" || type === "month") ? ` max="${esc(max)}"` : max ? ` maxlength="${max}"` : ""}${min ? ` minlength="${min}"` : ""}${placeholder ? ` placeholder="${esc(placeholder)}"` : ""}${inputmode ? ` inputmode="${inputmode}"` : ""}${autocomplete ? ` autocomplete="${autocomplete}"` : ""}${hint ? ` aria-label="${esc(hint)}"` : ""}>
    ${help ? `<small>${esc(help)}</small>` : ""}</label>`;
}

function select(label, name, options, value, { required = false, wide = false } = {}) {
  return `<label class="field ${wide ? "full wide" : ""}"><span>${esc(label)}</span><select name="${name}" ${required ? "required" : ""}>
    ${options.map(([key, text]) => `<option value="${esc(key)}"${String(value) === String(key) ? " selected" : ""}>${esc(text)}</option>`).join("")}
  </select></label>`;
}

function textarea(label, name, value = "", max = 300) {
  return `<label class="field full"><span>${esc(label)}</span><textarea name="${name}" maxlength="${max}">${esc(value)}</textarea></label>`;
}

function customerOptions(firstLabel = "Select customer") {
  return [["", firstLabel], ...state.customers.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])];
}

function status(c) {
  if (c.overdue) return badge("Overdue", "red");
  if (c.balance < 0) return badge("Advance", "green");
  if (c.balance === 0) return badge("Settled", "green");
  return badge("Pending", "amber");
}

function customer(id) {
  return state.customers.find(item => item.id === id);
}

function supplier(id) {
  return state.suppliers.find(item => item.id === id);
}

function table(headers, rows, message, reflow = true) {
  return `<div class="table-wrap ${reflow ? "table-reflow" : ""}"><table role="table"><thead role="rowgroup"><tr role="row">
    ${headers.map(header => `<th role="columnheader" scope="col"${header === "Amount" || header === "Balance" ? ' class="book-balance"' : ""}>${esc(header)}</th>`).join("")}
    </tr></thead><tbody role="rowgroup">${rows.length ? rows.map(row => `<tr role="row">${row.map((cell, i) => {
      const [html, cls] = Array.isArray(cell) ? cell : [cell, ""];
      return `<td role="cell" data-label="${esc(headers[i])}" class="${cls}">${html}</td>`;
    }).join("")}</tr>`).join("") : `<tr role="row"><td role="cell" class="empty" colspan="${headers.length}">${esc(message)}</td></tr>`}</tbody></table></div>`;
}

function entryLabel(kind) {
  return { credit: "Udhaar", payment: "Payment", purchase: "Purchase" }[kind];
}

function entryBadge(kind) {
  return badge(entryLabel(kind), kind === "payment" ? "green" : "amber");
}

function entryAmount(e) {
  const sign = e.kind === "payment" ? "−" : "+";
  return `<span class="money ${e.kind === "payment" ? "paid" : ""}">${sign}${rupees(e.amount)}</span>`;
}

function entriesTable(entries, { showCustomer = true, simple = false, supplier = false, statement = false, message = "No transactions found." } = {}) {
  const headers = [...(simple || statement ? [] : ["ID"]), ...(showCustomer ? ["Customer"] : []),
    "Type", "Date", ...(supplier ? [] : ["Mode"]), ...(simple ? [] : ["Notes"]), "Amount"];
  const rows = entries.map(e => [
    ...(simple || statement ? [] : [[`<button type="button" class="table-action" data-action="${supplier ? "supplier-detail" : "entry-detail"}" data-id="${esc(e.id)}" aria-label="View transaction ${esc(e.id)}">${esc(e.id.slice(0, 12))}${e.id.length > 12 ? "…" : ""}</button>`, "entry-code"]]),
    ...(showCustomer ? [[`<a class="table-action" href="#customer/${esc(e.customer_id)}">${esc(customer(e.customer_id)?.name || "Customer")}</a>`, "wide-cell"]] : []),
    entryBadge(e.kind), [esc(dayLabel(e.day)), "date"], ...(supplier ? [] : [esc(e.mode || "—")]),
    ...(simple ? [] : [[esc(e.note || "—"), "note wide-cell"]]), [entryAmount(e), "book-balance"],
  ]);
  return table(headers, rows, message, !simple && !statement);
}

function stat(label, icon, number, detail, tone = "") {
  return `<article class="stat"><div class="stat-top"><span class="stat-icon ${tone}">${ico(icon)}</span>${esc(label)}</div><div class="stat-value">${esc(number)}</div><div class="stat-sub">${esc(detail)}</div></article>`;
}

function activityChart() {
  const isDaily = chartMode === "daily";
  const data = state.summary[chartMode];
  const high = Math.max(10000, ...data.flatMap(e => [e.credit, e.payments]));
  const unit = high > 500_000 ? 250_000 : high > 100_000 ? 50_000 : 10_000;
  const cap = Math.ceil(high / unit) * unit;
  const step = 462 / data.length;
  const grid = [0, .25, .5, .75, 1].map(frac => {
    const y = 157 - frac * 130;
    const amount = Math.round(cap * frac / 100);
    const label = amount >= 1000 ? `₹${Number((amount / 1000).toFixed(1))}k` : rupees(amount * 100);
    return `<line class="grid" x1="60" y1="${y}" x2="522" y2="${y}"></line><text class="axis" x="54" y="${y + 4}" text-anchor="end">${label}</text>`;
  }).join("");
  const bars = data.map((e, i) => {
    const x = 60 + step * (i + .5);
    const label = dayLabel(isDaily ? e.key : `${e.key}-01`, isDaily ? weekday : shortMonth);
    const left = isDaily ? e.credit : 0;
    const height = value => Math.max(value > 0 ? 1 : 0, Math.round(value / cap * 130));
    return `<g><title>${esc(label)} · ${isDaily ? `Udhaar ${rupees(e.credit)} · ` : ""}Payments ${rupees(e.payments)}</title>
      ${isDaily ? `<rect class="credit" x="${x - 18}" y="${157 - height(left)}" width="16" height="${height(left)}" rx="3"></rect>` : ""}
      <rect class="payment" x="${isDaily ? x + 2 : x - 14}" y="${157 - height(e.payments)}" width="${isDaily ? 16 : 28}" height="${height(e.payments)}" rx="3"></rect>
      <text class="axis" x="${x}" y="179" text-anchor="middle">${esc(label)}</text></g>`;
  }).join("");
  const alternative = data.map(e => `${e.key}, ${isDaily ? `udhaar ${rupees(e.credit)}, ` : ""}payments ${rupees(e.payments)}`).join("; ");
  return `<svg class="chart" viewBox="0 0 532 187" role="img" aria-label="${esc(alternative)}">${grid}${bars}</svg>`;
}

function personLine(c, index, late = false) {
  return `<div class="person-line"><a class="person-info" href="#customer/${esc(c.id)}">${avatar(c.name, index)}
    <span><b>${esc(c.name)}</b><small>${esc(c.area)}</small></span></a>
    <div><span class="${late ? "overdue-amount" : "money"}">${rupees(c.balance)}</span>${late ? `<span class="overdue-age">${daysPastDue(c)} overdue</span>` : ""}</div></div>`;
}

function home() {
  const s = state.summary;
  const current = s.daily.at(-1);
  const followups = state.customers.filter(c => c.overdue).sort((a, b) => b.age - a.age).slice(0, 3);
  const topCustomers = state.customers.filter(c => c.balance > 0).slice(0, 4);
  return `<section class="hero">
    <div class="hero-copy"><div class="hero-date">${ico("calendar-days")} ${esc(dayLabel(state.today, longDay))}</div>
    <h1>Namaste, ${esc(state.shop.owner.split(/\s+/)[0])}</h1>
    <p>Here’s what’s happening in your shop today.</p>
    <div class="actions">${button("Add udhaar", "plus", "credit", "light")}${button("Record payment", "arrow-down-left", "payment", "outline-light")}
      ${button("Add customer", "user-round-plus", "new-customer", "outline-light")}</div></div>
    <div class="hero-art" aria-hidden="true"><span class="art-book">${ico("book-open-check")}</span><span class="art-tag">${ico("indian-rupee")}</span></div>
  </section>
  <section class="stat-grid" aria-label="Ledger overview">
    ${stat("Outstanding udhaar", "wallet", rupees(s.outstanding), "Across customers with dues")}
    ${stat("Udhaar given today", "arrow-up-right", rupees(current.credit), "Today’s credit sales", "amber")}
    ${stat("Payments today", "arrow-down-left", rupees(current.payments), "Cash and UPI collected")}
    ${stat("Active customers", "users-round", s.active, s.overdue ? `${s.overdue} overdue ${s.overdue === 1 ? "account" : "accounts"}` : "No overdue accounts", "slate")}
  </section>
  <div class="dashboard-grid">
    <section class="panel panel-pad" id="activity-panel">
      ${panelHead("Ledger activity", chartMode === "daily" ? "Credit and collections over the last 7 days" : "Payments collected over the last 4 months",
        `<div class="segments" aria-label="Chart period"><button type="button" class="segment" data-action="chart-daily" aria-pressed="${chartMode === "daily"}">7 days</button><button type="button" class="segment" data-action="chart-monthly" aria-pressed="${chartMode === "monthly"}">4 months</button></div>`)}
      <div class="chart-legend">${chartMode === "daily" ? '<span><i class="swatch"></i>Udhaar given</span>' : ""}<span><i class="swatch pay"></i>Payments collected</span></div>
      ${activityChart()}
    </section>
    <section class="panel panel-pad">
      ${panelHead("Needs follow-up", "Oldest unpaid credit is over 30 days old.", badge(`${s.overdue} overdue`, s.overdue ? "red" : "green"))}
      ${followups.length ? `<div class="overdue-list">${followups.map((c, i) => personLine(c, i, true)).join("")}</div>` : empty("You’re up to date with overdue follow-ups.", "check")}
      ${textLink("View overdue customers", "overdue")}
    </section>
  </div>
  <div class="dashboard-grid">
    <section class="panel panel-pad">${panelHead("Recent transactions", "The latest entries in your shop ledger.", textLink("View transactions", "transactions"))}
      ${entriesTable(state.entries.slice(0, 5), { simple: true })}</section>
    <section class="panel panel-pad">${panelHead("Highest balances", "Customers with the most outstanding udhaar.", textLink("Customers", "customers"))}
       ${topCustomers.length ? `<div>${topCustomers.map((c, i) => personLine(c, i)).join("")}</div>` : empty("No customers currently owe a balance.")}
       ${textLink("Open daily summary", "reports")}</section>
  </div>`;
}

function customerRows(kind) {
  const filters = document.querySelector("#customer-filters");
  const q = filters?.elements.query.value.trim().toLocaleLowerCase() || "";
  const area = filters?.elements.area.value || "";
  const sort = filters?.elements.sort.value || "balance";
  let list = state.customers.filter(c => {
    if (kind === "overdue" && !c.overdue) return false;
    if (kind === "consent" && c.offer_consent !== 1) return false;
    return (!area || c.area === area) && (!q || c.name.toLocaleLowerCase().includes(q) || c.phone.includes(q.replace(/[\s()-]/g, "")));
  });
  if (sort === "name") list = list.slice().sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "age") list = list.slice().sort((a, b) => b.age - a.age || b.balance - a.balance);
  const headers = ["Customer", "Phone", "Area", "Status", ...(kind === "overdue" ? ["Oldest unpaid", "Days overdue"] : []), "Balance", ...(kind === "overdue" ? ["Reminder"] : [])];
  const rows = list.map((c, i) => [
    [`<a class="person-info" href="#customer/${esc(c.id)}">${avatar(c.name, i)}<b>${esc(c.name)}</b></a>`, "wide-cell"],
    [esc(c.phone), "phone"], esc(c.area), kind === "consent" ? badge("Opted in", "green") : status(c),
    ...(kind === "overdue" ? [[esc(dayLabel(c.oldest)), "date"], badge(daysPastDue(c), "red")] : []),
    [`<span class="money ${c.balance < 0 ? "negative" : ""}">${rupees(c.balance)}</span>`, "book-balance"],
    ...(kind === "overdue" ? [button("Remind", "message-circle", "reminder", "small", c.id)] : []),
  ]);
  return { count: list.length, markup: table(headers, rows, "No customers match this view.") };
}

function renderCustomers(kind) {
  const info = {
    customers: ["Customers", "Find a customer, review their balance or open their ledger."],
    overdue: ["Overdue customers", "Follow up on customers whose oldest unpaid credit is over 30 days old."],
    consent: ["Offer consent", "Only customers who explicitly opted in to receive promotional offers appear here."],
  }[kind];
  const areas = Array.from(new Set(state.customers.map(c => c.area))).sort();
  return `${headline(...info, kind === "customers" ? button("Add customer", "user-round-plus", "new-customer", "primary") : link("All customers", "users-round", "customers"))}
    <section class="panel">
      <div class="panel-toolbar">
        <form class="filters" id="customer-filters">
          <label class="field search-field wide"><span>Search customers</span>${ico("search")}<input type="search" name="query" placeholder="Search name or phone"></label>
          ${select("Area", "area", [["", "All areas"], ...areas.map(a => [a, a])], "")}
          ${select("Sort by", "sort", [["balance", "Highest balance"], ["name", "Name A–Z"], ...(kind === "overdue" ? [["age", "Most overdue"]] : [])], "balance")}
        </form>
        <span class="meta" id="customer-count" aria-live="polite"></span>
      </div>
      <div id="customer-rows"></div>
    </section>`;
}

function showCustomer(c) {
  if (!c) return unavailable("Customer", "customers");
  const entries = state.entries.filter(e => e.customer_id === c.id);
  const statusText = c.overdue ? ` · Oldest unpaid credit ${dayLabel(c.oldest)} · ${daysPastDue(c)} overdue` : "";
  return `${headline(c.name, "Customer ledger", link("Back to customers", "arrow-left", "customers"))}
    <div class="stack">
      <section class="panel panel-pad">
        <div class="profile-top"><div class="person-info">${avatar(c.name)}<span><b>${esc(c.name)}</b><small>${esc(c.area)} · ${esc(c.phone)}</small></span></div>
          ${button("Edit customer", "contact", "edit-customer", "small", c.id)}</div>
        <div class="actions">${status(c)}${badge(c.offer_consent === 1 ? "Offers opted in" : c.offer_consent === 0 ? "Offers opted out" : "Offer consent unrecorded", c.offer_consent === 1 ? "green" : "")}</div>
        <p class="meta profile-note">Credit limit ${c.credit_limit === null ? "not set" : rupees(c.credit_limit)}${esc(statusText)}</p>
        <div class="profile-grid">
          <div><span class="meta">Total udhaar</span><strong>${rupees(c.credit)}</strong></div>
          <div><span class="meta">Total payments</span><strong class="paid">${rupees(c.payments)}</strong></div>
          <div><span class="meta">${c.balance < 0 ? "Advance balance" : "Outstanding balance"}</span><strong>${rupees(c.balance)}</strong></div>
        </div>
        <div class="actions profile-actions">
          ${button("Add udhaar", "plus", "credit", "primary", c.id)}
          ${button("Record payment", "arrow-down-left", "payment", "", c.id)}
          ${c.balance > 0 ? button("WhatsApp reminder", "message-circle", "reminder", "", c.id) : '<span class="meta">No reminder needed.</span>'}
          ${link("Monthly statement", "file-text", `statement/${c.id}`)}
          ${state.shop.demo ? "" : button("Customer portal access", "shield-check", "portal-owner", "", c.id)}
        </div>
      </section>
      <section class="panel"><div class="panel-toolbar">${panelHead("Transaction history", "All saved credit and payment entries for this customer.")}</div>
        ${entriesTable(entries, { showCustomer: false })}</section>
    </div>`;
}

function transactionRows() {
  const form = document.querySelector("#transaction-filters");
  if (!form) return;
  const { query, day, customer_id, kind } = Object.fromEntries(new FormData(form));
  const needle = query.trim().toLowerCase();
  const list = state.entries.filter(e => (!day || e.day === day) && (!customer_id || e.customer_id === customer_id) &&
    (!kind || e.kind === kind) && (!needle || `${e.id} ${e.note} ${e.mode || ""} ${entryLabel(e.kind)} ${customer(e.customer_id)?.name || ""}`.toLowerCase().includes(needle)));
  document.querySelector("#transaction-count").textContent = `${list.length} ${list.length === 1 ? "entry" : "entries"}`;
  document.querySelector("#transaction-rows").innerHTML = entriesTable(list, {});
}

function transactions() {
  return `${headline("Transactions", "Review the shop’s complete credit and payment history.",
      button("Add udhaar", "plus", "credit", "primary") + button("Record payment", "arrow-down-left", "payment"))}
    <section class="panel"><div class="panel-toolbar">
      <form class="filters" id="transaction-filters">
        <label class="field search-field wide"><span>Search transactions</span>${ico("search")}<input name="query" type="search" placeholder="Search ID, note or name"></label>
        ${field("Transaction date", "day", { type: "date", max: state.today })}
        ${select("Customer", "customer_id", customerOptions("All customers"), "")}
        ${select("Type", "kind", [["", "All types"], ["credit", "Udhaar"], ["payment", "Payment"]], "")}
      </form><span class="meta" id="transaction-count" aria-live="polite"></span>
    </div><div id="transaction-rows"></div></section>`;
}

function reportNav(selected) {
  return `<nav class="segments no-print" aria-label="Reports"><a class="segment" href="#reports"${selected === "daily" ? ' aria-current="page"' : ""}>Daily summary</a>
  <a class="segment" href="#statement"${selected === "statement" ? ' aria-current="page"' : ""}>Monthly statement</a></nav>`;
}

function reportDaily() {
  return `${headline("Reports", "Review credit sales and collections for any day.")}<div class="stack">
    <div>${reportNav("daily")}</div>
    <section class="panel panel-toolbar"><form class="filters" id="daily-form">${field("Summary date", "day", { type: "date", value: reportDay, max: state.today, required: true })}</form></section>
    <div id="daily-results" class="stack"></div>
  </div>`;
}

function fillDaily() {
  const target = document.querySelector("#daily-results");
  if (!target) return;
  const entries = state.entries.filter(e => e.day === reportDay);
  const credit = entries.filter(e => e.kind === "credit");
  const payments = entries.filter(e => e.kind === "payment");
  const creditSum = credit.reduce((sum, e) => sum + e.amount, 0);
  const paymentSum = payments.reduce((sum, e) => sum + e.amount, 0);
  target.innerHTML = `<div class="stat-grid two-up" aria-label="Daily totals">
    ${stat("Udhaar given", "arrow-up-right", rupees(creditSum), `${credit.length} credit ${credit.length === 1 ? "entry" : "entries"}`, "amber")}
    ${stat("Payments collected", "arrow-down-left", rupees(paymentSum), `${payments.length} payment ${payments.length === 1 ? "entry" : "entries"}`)}
  </div><section class="panel"><div class="panel-toolbar">${panelHead("Daily entries", dayLabel(reportDay, longDay))}</div>
    ${entriesTable(entries, { message: "No entries on this date." })}</section>`;
}

function reportStatement(id) {
  if (id && customer(id)) reportCustomer = id;
  return `${headline("Monthly statement", "Prepare a customer’s opening balance, monthly entries and closing balance.")}
  <div class="stack"><div>${reportNav("statement")}</div>
    <section class="panel panel-toolbar no-print"><form class="filters" id="statement-form">
      ${select("Customer", "customer_id", customerOptions(), reportCustomer)}
      ${field("Statement month", "month", { type: "month", value: reportMonth, max: state.today.slice(0, 7), required: true })}
    </form><div id="statement-actions" class="actions"></div></section>
    <div id="statement-results" aria-live="polite"></div>
  </div>`;
}

async function fillStatement() {
  const target = document.querySelector("#statement-results");
  if (!target) return;
  const actions = document.querySelector("#statement-actions");
  const request = ++reportRequest;
  actions.innerHTML = "";
  activeReport = null;
  if (!reportCustomer || !reportMonth) {
    target.innerHTML = `<div class="panel">${empty("Choose a customer and month to view their statement.", "file-text")}</div>`;
    return;
  }
  target.innerHTML = `<div class="panel">${empty("Loading statement…", "file-text")}</div>`;
  try {
    const report = await api(`/api/statement?${new URLSearchParams({ customer: reportCustomer, month: reportMonth })}`);
    if (!target.isConnected || request !== reportRequest) return;
    activeReport = report;
    actions.innerHTML = button("Export CSV", "download", "export-statement") + button("Print / Save PDF", "printer", "print-statement", "primary");
    const name = dayLabel(`${report.month}-01`, monthFmt);
    const figures = [["Opening balance", report.opening], ["Udhaar given", report.credit], ["Payments collected", report.payments], ["Closing balance", report.closing]];
    target.innerHTML = `<article class="panel statement-sheet">
      <div class="panel-head"><div><p>${esc(report.shop)}</p><h2>Customer statement</h2></div>${badge(name, "green")}</div>
      <p><strong>${esc(report.customer.name)}</strong></p><p class="meta">${esc(report.customer.area)} · ${esc(report.customer.phone)}</p>
      <div class="statement-figures">${figures.map(([title, value]) => `<div><span class="meta">${title}</span><strong>${rupees(value)}</strong></div>`).join("")}</div>
      ${entriesTable(report.entries, { showCustomer: false, statement: true, message: "No entries in this month." })}
    </article>`;
  } catch (error) {
    if (target.isConnected && request === reportRequest) target.innerHTML = `<div class="panel">${empty(error.message, "alert-triangle")}</div>`;
  }
}

function csvCell(value) {
  if (typeof value === "number") return String(value);
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]|\r|\n/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadStatement() {
  if (!activeReport) return;
  const r = activeReport;
  const records = [
    ["Kirana Khata — Customer statement"], ["Shop", r.shop], ["Month", r.month], ["Customer", r.customer.name],
    ["Area", r.customer.area], ["Phone", r.customer.phone], ["Opening balance (INR)", r.opening / 100],
    ["Udhaar given (INR)", r.credit / 100], ["Payments collected (INR)", r.payments / 100],
    ["Closing balance (INR)", r.closing / 100], [], ["Date", "Type", "Mode", "Note", "Amount (INR)"],
    ...r.entries.map(e => [e.day, entryLabel(e.kind), e.mode, e.note, (e.kind === "payment" ? -e.amount : e.amount) / 100]),
  ];
  const file = new Blob(["\ufeff", records.map(row => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  return saveFile(`Kirana-Khata-${r.customer.id}-${r.month}.csv`, file, "Customer statement exported.");
}

// Preview fix: inside the Claude artifact viewer, files are offered through its
// downloads capability (direct downloads and window.print are blocked there).
const inViewer = () => typeof window.claude?.use === "function";
async function saveFile(filename, blob, done) {
  if (inViewer()) {
    const downloads = await window.claude.use("downloads");
    if (!downloads) return toast("Saving files isn’t available in this view.", true);
    try {
      await downloads.save({ filename, data: blob });
      toast(done);
    } catch (error) {
      if (error?.code !== "declined") toast(error?.message || "The file could not be saved.", true);
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(done);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const tag = document.createElement("script");
    tag.src = src;
    tag.onload = resolve;
    tag.onerror = () => reject(new Error("The PDF tool could not load."));
    document.head.append(tag);
  });
}

async function statementPdf() {
  const r = activeReport;
  await loadScript("jspdf.umd.min.js");
  await loadScript("jspdf.plugin.autotable.min.js");
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const rs = paise => `Rs. ${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  const month = dayLabel(`${r.month}-01`, monthFmt);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  doc.text(r.shop, 40, 50);
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(16, 59, 46);
  doc.text("Customer statement", 40, 76);
  doc.setFontSize(11).text(month, 555, 76, { align: "right" });
  doc.setFontSize(13).setTextColor(20);
  doc.text(r.customer.name, 40, 104);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  doc.text(`${r.customer.area} · ${r.customer.phone}`, 40, 120);
  doc.autoTable({
    startY: 138, theme: "grid", styles: { fontSize: 10 }, headStyles: { fillColor: [23, 84, 64] },
    head: [["Opening balance", "Udhaar given", "Payments collected", "Closing balance"]],
    body: [[rs(r.opening), rs(r.credit), rs(r.payments), rs(r.closing)]],
  });
  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 18, theme: "striped", styles: { fontSize: 9.5 }, headStyles: { fillColor: [23, 84, 64] },
    head: [["Date", "Type", "Mode", "Note", "Amount"]],
    body: r.entries.length ? r.entries.map(e => [dayLabel(e.day), entryLabel(e.kind), e.mode || "—", e.note || "—",
      `${e.kind === "payment" ? "-" : "+"}${rs(e.amount)}`]) : [["No entries in this month.", "", "", "", ""]],
    columnStyles: { 4: { halign: "right" } },
  });
  doc.setFontSize(8).setTextColor(120).text("Generated by Kirana Khata", 40, 815);
  return doc.output("blob");
}

async function printStatement() {
  if (!activeReport) return;
  if (!inViewer()) {
    document.body.classList.add("printing-statement");
    window.print();
    return;
  }
  const r = activeReport;
  const blob = await statementPdf();
  await saveFile(`Kirana-Khata-${r.customer.id}-${r.month}.pdf`, blob, "Statement PDF ready.");
}

function supplierList() {
  const rows = state.suppliers.map((s, i) => [
    [`<a class="person-info" href="#supplier/${esc(s.id)}">${avatar(s.name, i)}<b>${esc(s.name)}</b></a>`, "wide-cell"],
    esc(s.contact), [esc(s.note || "—"), "note wide-cell"], [`<span class="money">${rupees(s.balance)}</span>`, "book-balance"],
  ]);
  const total = state.suppliers.reduce((sum, s) => sum + Math.max(s.balance, 0), 0);
  return `${headline("Suppliers", "Track wholesaler purchases, payments and supplier payables.",
    button("Add supplier", "plus", "new-supplier", "primary") + button("Record purchase", "package", "purchase") + button("Pay supplier", "arrow-up-right", "supplier-payment"))}
    <div class="stat-grid two-up">
      ${stat("Total payable", "wallet", rupees(total), "Across suppliers with a payable")}
      ${stat("Suppliers", "package", state.suppliers.length, "In your supplier ledger")}
    </div>
    <section class="panel">${table(["Supplier", "Contact", "Notes", "Balance"], rows, "No suppliers yet. Add your first supplier to start tracking purchases.")}</section>`;
}

function showSupplier(s) {
  if (!s) return unavailable("Supplier", "suppliers");
  const entries = state.supplier_entries.filter(e => e.supplier_id === s.id);
  return `${headline(s.name, "Supplier ledger", link("Back to suppliers", "arrow-left", "suppliers"))}
    <div class="stack">
      <section class="panel panel-pad">
        <div class="profile-top"><div class="person-info">${avatar(s.name)}<span><b>${esc(s.name)}</b><small>${esc(s.contact)}</small></span></div></div>
        ${s.note ? `<p class="meta">${esc(s.note)}</p>` : ""}
        <div class="profile-grid">
          <div><span class="meta">Purchases</span><strong>${rupees(s.credit)}</strong></div>
          <div><span class="meta">Payments</span><strong class="paid">${rupees(s.payments)}</strong></div>
          <div><span class="meta">${s.balance < 0 ? "Advance balance" : "Supplier payable"}</span><strong>${rupees(s.balance)}</strong></div>
        </div>
        <div class="actions profile-actions">${button("Record purchase", "package", "purchase", "primary", s.id)}${button("Pay supplier", "arrow-up-right", "supplier-payment", "", s.id)}</div>
      </section>
      <section class="panel"><div class="panel-toolbar">${panelHead("Supplier transactions", "Purchases and payments for this supplier.")}</div>
        ${entriesTable(entries, { showCustomer: false, supplier: true })}</section>
    </div>`;
}

function settings() {
  return `${headline("Settings", "Manage your shop profile and ledger tools.")}
  <div class="setting-grid">
    <section class="panel panel-pad">${panelHead("Shop profile", "This name appears on statements and reminders.")}
      <form class="stack" data-form="settings">
        ${field("Shop name", "name", { value: state.shop.name, required: true, max: 100 })}
        ${field("Your name", "owner", { value: state.shop.owner, required: true, max: 100 })}
        <div class="form-error" role="alert" hidden></div><div class="actions"><button type="submit" class="btn primary">Save changes</button></div>
      </form>
    </section>
    <section class="panel panel-pad stack">
      ${panelHead("Shop tools", "Open your supplier ledger, offer consent list or help guide.")}
      <div class="actions">${extra.map(([key, label, icon]) => link(label, icon, key)).join("")}</div>
      ${state.shop.demo ? `<div class="notice">This is a demo shop. Resetting restores the original 30 customers and 150 credit and payment entries.</div>${button("Reset demo data", "rotate-ccw", "reset", "danger")}` : ""}
      ${button("Sign out", "log-out", "logout")}
    </section>
  </div>`;
}

const guideSteps = [
  { icon: "smartphone", en: ["Open Kirana Khata", "Sign in to your shop or open the demo. Home shows your ledger overview.", "Home"], hi: ["किराना खाता खोलें", "अपनी दुकान के खाते में साइन इन करें या डेमो खोलें। होम पर बही का सारांश दिखता है।", "होम"] },
  { icon: "user-round-plus", en: ["Add a customer", "Choose Add customer. Enter the customer’s name, area and phone number, then save.", "Add customer"], hi: ["ग्राहक जोड़ें", "ग्राहक जोड़ें चुनें। ग्राहक का नाम, इलाका और फ़ोन नंबर भरें, फिर सहेजें।", "ग्राहक जोड़ें"] },
  { icon: "contact", en: ["Open the customer profile", "Go to Customers and select the customer’s name to open their ledger.", "Customer ledger"], hi: ["ग्राहक की प्रोफ़ाइल खोलें", "ग्राहक सूची में जाएँ और ग्राहक की बही खोलने के लिए उसका नाम चुनें।", "ग्राहक की बही"] },
  { icon: "book-open-check", en: ["Record udhaar", "Choose Add udhaar. Enter the amount and date, add a note if needed, then save.", "Add udhaar"], hi: ["उधार दर्ज करें", "उधार जोड़ें चुनें। रकम और तारीख भरें, ज़रूरत हो तो नोट लिखें, फिर सहेजें।", "उधार जोड़ें"] },
  { icon: "hand-coins", en: ["Record a payment", "Choose Record payment. Enter the amount and date, select Cash or UPI, then save.", "Record payment"], hi: ["भुगतान दर्ज करें", "भुगतान दर्ज करें चुनें। रकम और तारीख भरें, नकद या UPI चुनें, फिर सहेजें।", "भुगतान दर्ज करें"] },
  { icon: "wallet", en: ["Check the new balance", "Return to the profile. Outstanding balance shows total udhaar minus total payments.", "Outstanding balance"], hi: ["नया बकाया देखें", "प्रोफ़ाइल पर वापस जाएँ। बकाया राशि में कुल उधार में से कुल भुगतान घटाकर दिखाया जाता है।", "बकाया राशि"] },
];

function guide() {
  return `${headline("Help guide", "Learn the everyday ledger in six steps.",
    `<div class="segments" aria-label="Guide language">
    <button type="button" class="segment" data-action="guide-en" aria-pressed="${language === "en"}">English</button>
    <button type="button" class="segment" data-action="guide-hi" aria-pressed="${language === "hi"}" lang="hi">हिन्दी</button></div>`)}
    <section class="guide-grid" lang="${language}">${guideSteps.map((step, i) => {
      const [title, text, screen] = step[language];
      return `<article class="panel guide-card"><div class="guide-art" aria-hidden="true">${ico(step.icon, "lg")}<span class="tile">${ico(step.icon)}<b>${esc(screen)}</b></span></div>
      <h2><span class="guide-index">${i + 1}.</span>${esc(title)}</h2><p>${esc(text)}</p></article>`;
    }).join("")}</section>`;
}

function unavailable(name, target) {
  return `${headline(`${name} unavailable`, "", link("Go back", "arrow-left", target))}<div class="panel">${empty("This record is unavailable in your shop.")}</div>`;
}

function openDialog(title, description, body) {
  modal.innerHTML = `<div class="dialog-body"><div class="dialog-head">
    <div><h2 id="dialog-title">${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}</div>
    <button type="button" class="btn icon-only ghost" aria-label="Close" data-action="close">${ico("x")}</button>
  </div>${body}</div>`;
  if (!modal.open) modal.showModal();
  const target = modal.querySelector("input:not([type=hidden]), select, textarea");
  if (target) target.focus();
}

function modalForm(name, fields, submit, dataId = "") {
  return `<form class="stack" data-form="${name}" data-id="${esc(dataId)}">
    <div class="form-grid">${fields}</div>
    <div class="form-error" role="alert" hidden></div><div class="form-warning" role="alert" hidden></div>
    <div class="dialog-actions">${button("Cancel", "", "close")}
    <button class="btn primary" type="submit" data-label="${esc(submit)}">${esc(submit)}</button></div></form>`;
}

function customerForm(id) {
  const existing = id ? customer(id) : null;
  if (id && !existing) return;
  openDialog(existing ? "Edit customer" : "Add customer", "Use a unique phone number for each customer.", modalForm("customer",
    field("Customer name", "name", { value: existing?.name, required: true, max: 100, wide: true }) +
    field("Area", "area", { value: existing?.area, required: true, max: 80, placeholder: "e.g. Gandhi Nagar" }) +
    field("Phone number", "phone", { value: existing?.phone, type: "tel", required: true, max: 30, placeholder: "+91 or 10 digits" }) +
    field("Credit limit (₹)", "credit_limit", { value: existing?.credit_limit != null ? existing.credit_limit / 100 : "", inputmode: "decimal", help: "Optional", max: 12 }) +
    select("Offer consent", "offer_consent", [["", "Unrecorded"], ["1", "Opted in"], ["0", "Opted out"]], existing?.offer_consent ?? ""),
    existing ? "Save changes" : "Save customer", id));
}

function newSupplierForm() {
  openDialog("Add supplier", "Save a wholesaler to your supplier ledger.", modalForm("supplier",
    field("Supplier name", "name", { required: true, max: 100, wide: true }) +
    field("Contact details", "contact", { required: true, max: 120, wide: true, placeholder: "Phone, email or contact name" }) +
    textarea("Notes (optional)", "note"), "Save supplier"));
}

function entryForm(type, id) {
  const isSupplier = type === "purchase" || type === "supplier-payment";
  const kind = type === "supplier-payment" ? "payment" : type;
  const inventory = isSupplier ? state.suppliers : state.customers;
  const title = { credit: "Add udhaar", payment: "Record payment", purchase: "Record purchase", "supplier-payment": "Pay supplier" }[type];
  if (!inventory.length) {
    openDialog(title, `Add a ${isSupplier ? "supplier" : "customer"} to start recording entries.`,
      `<div class="dialog-actions">${button("Cancel", "", "close")}${button(isSupplier ? "Add supplier" : "Add customer", "plus", isSupplier ? "new-supplier" : "new-customer", "primary")}</div>`);
    return;
  }
  const options = isSupplier ? [["", "Select supplier"], ...state.suppliers.map(s => [s.id, s.name])] : customerOptions();
  const fields =
    select(isSupplier ? "Supplier" : "Customer", isSupplier ? "supplier_id" : "customer_id", options, id, { required: true, wide: true }) +
    field("Amount (₹)", "amount", { required: true, inputmode: "decimal", placeholder: "0.00", max: 12 }) +
    field("Date", "day", { required: true, type: "date", value: state.today, max: state.today }) +
    (!isSupplier && kind === "payment" ? select("Payment method", "mode", [["Cash", "Cash"], ["UPI", "UPI"]], "Cash", { wide: true }) : "") +
    textarea("Note (optional)", "note");
  openDialog(title, "The entry will appear in the ledger as a separate transaction.",
    modalForm(isSupplier ? "supplier-entry" : "entry",
      `${fields}<input type="hidden" name="kind" value="${kind}"><input type="hidden" name="request_id" value="${crypto.randomUUID()}">`, "Save entry"));
}

function showDetail(id, isSupplier) {
  const items = isSupplier ? state.supplier_entries : state.entries;
  const e = items.find(item => item.id === id);
  if (!e) return;
  const name = isSupplier ? supplier(e.supplier_id)?.name : customer(e.customer_id)?.name;
  const fields = [["Transaction ID", e.id], [isSupplier ? "Supplier" : "Customer", name], ["Type", entryLabel(e.kind)],
    ["Amount", rupees(e.amount)], ["Date", dayLabel(e.day)], ...(!isSupplier ? [["Payment mode", e.mode || "—"]] : []), ["Note", e.note || "—"]];
  openDialog("Transaction details", "Saved ledger entry",
    `<dl class="detail-list">${fields.map(([label, value], i) => `<dt>${esc(label)}</dt><dd${i === 0 ? ' class="code-long"' : ""}>${esc(value)}</dd>`).join("")}</dl>`);
}

async function reminderForm(id) {
  const c = customer(id);
  if (!c || c.balance <= 0) return;
  openDialog("WhatsApp reminder", `${c.name} · ${rupees(c.balance)} outstanding`,
    `<div class="stack" data-reminder="${esc(id)}">
     <div class="segments" aria-label="Reminder language"><button type="button" class="segment" data-action="remind-en" aria-pressed="true">English</button>
       <button type="button" class="segment" data-action="remind-hi" aria-pressed="false" lang="hi">हिन्दी</button></div>
     ${textarea("Review and edit the message", "message", "", 1200)}
     <div class="form-error" role="alert" hidden></div>
     ${state.shop.demo ? '<p class="notice">This demo uses test contacts. Copy the draft to review it without opening a chat.</p>' : '<p class="meta">WhatsApp opens a draft. Review the message there before sending.</p>'}
     <div class="dialog-actions">${button("Copy message", "clipboard-list", "copy-reminder")}${state.shop.demo ? "" : button("Open WhatsApp", "message-circle", "send-reminder", "primary")}</div>
    </div>`);
  await fillReminder("en");
}

async function fillReminder(lang) {
  const panel = modal.querySelector("[data-reminder]");
  if (!panel) return;
  const target = panel.querySelector("textarea");
  const error = panel.querySelector(".form-error");
  const buttons = panel.querySelectorAll(".dialog-actions button");
  panel.dataset.lang = lang;
  panel.querySelectorAll(".segment").forEach(el => el.setAttribute("aria-pressed", String(el.dataset.action === `remind-${lang}`)));
  buttons.forEach(el => { el.disabled = true; });
  error.hidden = true;
  try {
    const draft = await api(`/api/reminder?${new URLSearchParams({ customer: panel.dataset.reminder, lang })}`);
    if (!panel.isConnected || panel.dataset.lang !== lang) return;
    target.value = draft.message;
    target.lang = lang;
    panel.dataset.phone = draft.phone;
    buttons.forEach(el => { el.disabled = false; });
  } catch (e) {
    if (!panel.isConnected || panel.dataset.lang !== lang) return;
    error.textContent = e.message;
    error.hidden = false;
  }
}

async function copyReminder() {
  const textarea = modal.querySelector("[data-reminder] textarea");
  if (!textarea?.value.trim()) return toast("Enter a reminder first.", true);
  try {
    await navigator.clipboard.writeText(textarea.value);
    toast("Reminder copied.");
  } catch {
    textarea.focus();
    textarea.select();
    toast("Message selected. Copy it from the text box.", true);
  }
}

function openWhatsApp() {
  const panel = modal.querySelector("[data-reminder]");
  const message = panel?.querySelector("textarea").value.trim();
  if (!message) return toast("Enter a reminder first.", true);
  if (!panel?.dataset.phone?.startsWith("+91") || state.shop.demo) return;
  const dial = panel.dataset.phone.slice(1);
  window.open(`https://wa.me/${dial}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
}

function updateCustomers(kind) {
  const target = document.querySelector("#customer-rows");
  if (!target) return;
  const { count, markup } = customerRows(kind);
  target.innerHTML = markup;
  document.querySelector("#customer-count").textContent = `${count} ${count === 1 ? "customer" : "customers"}`;
}

function render() {
  if (!state) {
    const hash = location.hash.slice(1);
    if (hash === "forgot-password") return forgotPassword();
    if (hash === "reset-password") return resetPassword();
    if (!portal.route(hash)) auth();
    return;
  }
  const route = location.hash.slice(1) || "home";
  if (route === "main-content") return;
  const [current, id] = route.split("/");
  const routes = {
    home, customers: () => renderCustomers("customers"), overdue: () => renderCustomers("overdue"),
    consent: () => renderCustomers("consent"), customer: () => showCustomer(customer(id)), transactions,
    reports: reportDaily, statement: () => reportStatement(id), suppliers: supplierList,
    supplier: () => showSupplier(supplier(id)), settings, guide,
  };
  const parent = { overdue: "customers", customer: "customers", statement: "reports", supplier: "suppliers" }[current] || current;
  const page = Object.hasOwn(routes, current) ? routes[current]() : unavailable("Page", "home");
  document.title = `${titles[parent] || "Ledger"} · Kirana Khata`;
  app.innerHTML = shell(parent, page);
  if (view !== route) {
    window.scrollTo({ top: 0 });
    document.querySelector("main").focus({ preventScroll: true });
    view = route;
  }
  if (["customers", "overdue", "consent"].includes(current)) updateCustomers(current);
  if (current === "transactions") transactionRows();
  if (current === "reports") fillDaily();
  if (current === "statement") void fillStatement();
}

function go(route) {
  if (location.hash === `#${route}`) return false;
  location.hash = route;
  return true;
}

async function enterShop() {
  view = "";
  reportDay = reportMonth = reportCustomer = "";
  if (location.hash !== "#home") history.replaceState(null, "", "#home");
  await reload();
}

function formFailure(form, error) {
  const slot = form.querySelector(".form-error");
  if (!slot) return toast(error.message, true);
  slot.textContent = error.message || "The request could not be completed.";
  slot.hidden = false;
}

const saveActions = {
  async "demo-import"(form, { dataset }) {
    if (!dataset?.size || dataset.size > 16384) throw new Error("Choose a demo JSON file up to 16 KB.");
    let data;
    try {
      data = JSON.parse(await dataset.text());
    } catch {
      throw new Error("Choose a valid demo JSON file.");
    }
    await api("/api/demo/import", "POST", data);
    modal.close();
    await enterShop();
    toast("Demo dataset loaded.");
  },
  async forgot(form, data) {
    const result = await api("/api/forgot", "POST", data);
    form.outerHTML = `<div class="notice" role="status">${esc(result.message)}</div>`;
  },
  async "new-password"(form, data) {
    await api("/api/reset", "POST", data);
    try { sessionStorage.removeItem("kk-recovery-error"); } catch { /* ignore */ }
    authMode = "login";
    history.replaceState(null, "", "#shopkeeper-login");
    auth();
    toast("Password updated. Sign in with your new password.");
  },
  async auth(form, data) {
    await api(authMode === "register" ? "/api/register" : "/api/login", "POST", data);
    await enterShop();
  },
  async customer(form, data) {
    const id = form.dataset.id;
    data.offer_consent = data.offer_consent === "" ? null : data.offer_consent === "1";
    const saved = await api(id ? `/api/customers/${id}` : "/api/customers", id ? "PATCH" : "POST", data);
    modal.close();
    toast(id ? "Customer details saved." : "Customer added.");
    await reload();
    if (!id && !location.hash.startsWith("#customers")) go(`customer/${saved.id}`);
  },
  async supplier(form, data) {
    await api("/api/suppliers", "POST", data);
    modal.close();
    toast("Supplier added.");
    await reload();
    go("suppliers");
  },
  async entry(form, data) {
    const isSupplier = form.dataset.form === "supplier-entry";
    if (form.dataset.confirmation) data.confirmation = form.dataset.confirmation;
    const saved = await api(isSupplier ? "/api/supplier-entries" : "/api/entries", "POST", data);
    modal.close();
    const name = data.kind === "credit" ? "Udhaar recorded" : data.kind === "purchase" ? "Purchase recorded" : "Payment recorded";
    const detail = saved.balance === undefined ? "" : ` ${isSupplier ? "Supplier" : "Customer"} balance ${rupees(saved.balance)}.`;
    toast(`${name}.${detail}`);
    await reload();
  },
  async settings(form, data) {
    await api("/api/settings", "PATCH", data);
    await reload();
    toast("Shop profile saved.");
  },
  async reset() {
    await api("/api/demo/reset", "POST", { confirm: true });
    modal.close();
    reportCustomer = "";
    await reload();
    toast("Demo restored to 30 customers and 150 entries.");
  },
};
saveActions["supplier-entry"] = saveActions.entry;

document.addEventListener("submit", async event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const name = form.dataset.form;
  if (!name || !Object.hasOwn(saveActions, name)) return;
  const submit = form.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  const errorBox = form.querySelector(".form-error");
  if (errorBox) errorBox.hidden = true;
  try {
    await saveActions[name](form, data);
  } catch (error) {
    if (error.confirmation) {
      const warning = form.querySelector(".form-warning");
      form.dataset.confirmation = error.confirmation;
      warning.textContent = error.message;
      warning.hidden = false;
      submit.textContent = "Confirm and save";
      submit.focus();
    } else {
      formFailure(form, error);
    }
  } finally {
    submit.disabled = false;
  }
});

function resetWarning(form) {
  if (!form?.dataset.confirmation) return;
  delete form.dataset.confirmation;
  form.querySelector(".form-warning").hidden = true;
  const submit = form.querySelector('button[type="submit"]');
  submit.textContent = submit.dataset.label;
}

document.addEventListener("input", event => {
  const form = event.target.form;
  if (form?.id === "customer-filters") updateCustomers(location.hash.slice(1).split("/")[0]);
  else if (form?.id === "transaction-filters") transactionRows();
  resetWarning(form);
});

document.addEventListener("change", event => {
  const form = event.target.form;
  if (form?.id === "daily-form" && event.target.validity.valid) {
    reportDay = event.target.value;
    fillDaily();
  }
  if (form?.id === "statement-form") {
    if (event.target.name === "customer_id") {
      reportCustomer = event.target.value;
      history.replaceState(null, "", reportCustomer ? `#statement/${reportCustomer}` : "#statement");
    }
    if (event.target.name === "month" && event.target.validity.valid) reportMonth = event.target.value;
    void fillStatement();
  }
});

function redrawAt(action) {
  render();
  document.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
}

function quickActions() {
  openDialog("New ledger action", "", `<div class="stack">
    ${button("Add customer", "user-round-plus", "new-customer")}${button("Add udhaar", "plus", "credit", "primary")}
    ${button("Record payment", "arrow-down-left", "payment")}</div>`);
}

function confirmReset() {
  openDialog("Reset this demo shop?", "This replaces changes in your demo shop with the original sample data.",
    modalForm("reset", "", "Reset demo data"));
}

const actions = {
  "toggle-auth": () => { authMode = authMode === "login" ? "register" : "login"; auth(); },
  "demo-import": () => openDialog("Upload demo dataset", "Load fictional records into a separate demo shop.",
    modalForm("demo-import", '<label class="field full"><span>Demo dataset (.json)</span><input type="file" name="dataset" accept=".json,application/json" required></label>', "Load dataset")),
  demo: async (id, element) => {
    element.disabled = true;
    try { await api("/api/demo", "POST", {}); await enterShop(); }
    finally { element.disabled = false; }
  },
  logout: async () => {
    await api("/api/logout", "POST", {});
    state = null;
    view = "";
    document.title = "Kirana Khata";
    authMode = "login";
    history.replaceState(null, "", "#shopkeeper-login");
    auth();
    toast("Signed out.");
  },
  quick: quickActions,
  close: () => modal.close(),
  "new-customer": () => customerForm(),
  "edit-customer": customerForm,
  "new-supplier": newSupplierForm,
  credit: id => entryForm("credit", id),
  payment: id => entryForm("payment", id),
  purchase: id => entryForm("purchase", id),
  "supplier-payment": id => entryForm("supplier-payment", id),
  "entry-detail": id => showDetail(id, false),
  "supplier-detail": id => showDetail(id, true),
  reminder: reminderForm,
  "remind-en": () => fillReminder("en"),
  "remind-hi": () => fillReminder("hi"),
  "copy-reminder": copyReminder,
  "send-reminder": openWhatsApp,
  "export-statement": downloadStatement,
  "print-statement": printStatement,
  "chart-daily": () => { chartMode = "daily"; redrawAt("chart-daily"); },
  "chart-monthly": () => { chartMode = "monthly"; redrawAt("chart-monthly"); },
  "guide-en": () => { language = "en"; redrawAt("guide-en"); },
  "guide-hi": () => { language = "hi"; redrawAt("guide-hi"); },
  reset: confirmReset,
  "retry-start": () => start(),
};

const portal = createCustomerPortal({
  app, modal, api, esc, ico, rupees, dayLabel, badge, button, link, empty, brand, headline,
  panelHead, field, select, textarea, table, entryAmount, stat, toast, openDialog, modalForm,
});
Object.assign(actions, portal.actions);
Object.assign(saveActions, portal.saves);

document.addEventListener("click", async event => {
  const element = event.target.closest("[data-action]");
  if (!element || !Object.hasOwn(actions, element.dataset.action)) return;
  try {
    await actions[element.dataset.action](element.dataset.id || "", element);
  } catch (error) {
    toast(error.message || "The request could not be completed.", true);
  }
});

window.addEventListener("hashchange", () => {
  if (modal.open) modal.close();
  if (location.hash !== "#main-content") render();
});
window.addEventListener("afterprint", () => document.body.classList.remove("printing-statement"));
document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#main-content")?.focus();
});
let lastCheck = Date.now();
window.addEventListener("focus", () => {
  if (!state || modal.open || Date.now() - lastCheck < 60_000) return;
  lastCheck = Date.now();
  reload().catch(error => {
    if (error.status === 401) { state = null; auth(); }
  });
});

async function start() {
  try {
    const session = await api("/api/session");
    if (session.shop) await reload();
    else if (session.customer) await portal.enter();
    else render();
  } catch {
    app.setAttribute("aria-busy", "false");
    app.innerHTML = `<main class="loading" id="main-content"><div class="stack"><p>Could not open the ledger.</p>${button("Try again", "rotate-ccw", "retry-start")}</div></main>`;
  }
}

void start();

