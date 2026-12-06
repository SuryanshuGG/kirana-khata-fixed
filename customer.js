// Preview stand-in for the customer portal (customer.js in the live app).
// The portal is an extra feature outside the P06 backlog and needs the live
// server, so this preview keeps the two login tabs and points customers to
// the live app instead.
export function createCustomerPortal({ app, ico, brand, button }) {
  const LIVE = "https://kirana-khata-three.vercel.app/#customer-login";

  function authTabs(customer) {
    return `<nav class="portal-auth-tabs" aria-label="Choose account">
      <a href="#shopkeeper-login"${customer ? "" : ' aria-current="page"'}>${ico("store")}Shopkeeper login</a>
      <a href="#customer-login"${customer ? ' aria-current="page"' : ""}>${ico("contact")}Customer login</a>
    </nav>`;
  }

  function showInfo() {
    app.setAttribute("aria-busy", "false");
    document.title = "Customer sign in · Kirana Khata";
    app.innerHTML = `<div class="auth portal-auth">
      <section class="auth-intro">${brand("customer-login", "Your personal ledger")}
        <h1>Apna khata.<br>Apna hisaab.</h1>
        <p>See what you owe your neighbourhood shop, with every entry and monthly statement.</p>
      </section>
      <main class="auth-main" id="main-content" tabindex="-1"><div class="auth-box stack">
        ${authTabs(true)}
        <h2>Customer login</h2>
        <p class="portal-info">The customer portal runs on the live Kirana Khata server, so it isn’t part of this fixed preview. This preview covers the shopkeeper ledger (the P06 user stories).</p>
        <a class="btn primary" href="${LIVE}" target="_blank" rel="noopener noreferrer">Open customer login in the live app</a>
        <a class="btn" href="#shopkeeper-login">Back to shopkeeper login</a>
      </div></main>
    </div>`;
  }

  function route(hash) {
    if (hash === "customer-login" || hash === "customer-register" || hash.startsWith("my/")) {
      showInfo();
      return true;
    }
    return false;
  }

  const actions = {
    "portal-owner": () => {},
  };

  return { authTabs, route, enter: async () => showInfo(), actions, saves: {} };
}
