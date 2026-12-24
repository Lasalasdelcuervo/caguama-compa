/* Caguama pa' mi compa — frontend SPA (script clásico, sin módulos:
   jsdom no ejecuta <script type="module">, igual que en el Árbol).
   La botella 3D vive en js/bottle3d.js (módulo) y se expone como
   window.Caguama3D; si no está (aún cargando o sin WebGL), se usa
   el respaldo 2D de js/bottle2d.js (window.Caguama2D).
   Flujo (NO hay opción gratis: la caguama se compra, se envía y se
   le escribe algo al amigo):
   home (#/) → crear (#/crear: marca → moño → mensaje → revisar y
   pagar $25 con Payment Element) → éxito (#/exito: link para
   compartir) → el compa abre (#/c/CODIGO: botella animada + mensaje
   + reclamar sus $20 con CLABE).
   El reparto ($20 para el compa / $5 para Las) es registro INTERNO:
   NUNCA aparece en la app — ni en el pago, ni en la revisión, ni en
   la página del compa. Solo se muestra lo que el compa recibe ($20).
   Rutas con hash; el éxito tras redirect de Stripe llega con
   ?pago=exito&code=… en location.search. */
"use strict";

const PRICE = 25;
const CLAIM_MXN = 20;

const BRANDS = {
  "corona":          { name: "Corona Familiar", glass: "ambar", labelBg: "#f4f1e6", labelText: "#a6192e", accent: "#d4a017", motif: "crown",   sub: "LA CERVEZA MÁS FINA", size: "940 ml" },
  "modelo":          { name: "Modelo Especial", glass: "clara", labelBg: "#f7ead0", labelText: "#1a1a1a", accent: "#c8a24a", motif: "star",    sub: "CERVEZA ESPECIAL", size: "1 LITRO" },
  "victoria":        { name: "Victoria",        glass: "ambar", labelBg: "#fbeed3", labelText: "#a6192e", accent: "#d4a017", motif: "v",       sub: "DESDE 1865", size: "1 LITRO" },
  "pacifico":        { name: "Pacífico",        glass: "clara", labelBg: "#fff3bf", labelText: "#0b4f8a", accent: "#f2b705", motif: "anchor",  sub: "CERVEZA DEL PACÍFICO", size: "1 LITRO" },
  "tecate":          { name: "Tecate",          glass: "ambar", labelBg: "#fdeceb", labelText: "#d22630", accent: "#7a1010", motif: "t",       sub: "CERVEZA ORIGINAL", size: "1 LITRO" },
  "indio":           { name: "Indio",           glass: "ambar", labelBg: "#eef3e6", labelText: "#1d4d2b", accent: "#c8a24a", motif: "diamond", sub: "CERVEZA", size: "1 LITRO" },
  "dos-equis":       { name: "Dos Equis Lager", glass: "verde", labelBg: "#fdf6ec", labelText: "#c8102e", accent: "#1d4d2b", motif: "xx",      sub: "CERVEZA LAGER", size: "1 LITRO" },
  "dos-equis-ambar": { name: "Dos Equis Ámbar", glass: "ambar", labelBg: "#f7ead0", labelText: "#8a5a00", accent: "#c8102e", motif: "xx",      sub: "CERVEZA ÁMBAR", size: "1 LITRO" },
  "sol":             { name: "Sol",             glass: "clara", labelBg: "#fff7cc", labelText: "#c8102e", accent: "#f6c343", motif: "sun",     sub: "CERVEZA", size: "1 LITRO" },
  "carta-blanca":    { name: "Carta Blanca",    glass: "clara", labelBg: "#eef2f8", labelText: "#1f4e79", accent: "#c8102e", motif: "cb",      sub: "CERVEZA", size: "1 LITRO" },
};

const BOW_COLORS = {
  "rojo": "#d22630", "dorado": "#d4a017", "azul": "#2563eb", "verde": "#16a34a",
  "rosa": "#ec4899", "morado": "#7c3aed", "negro": "#1f2937", "blanco": "#f8fafc",
  "naranja": "#ea580c", "turquesa": "#0891b2",
};

const app = document.getElementById("app");
let scene = null;
let stripe = null;
let stripeElements = null;
let paymentClientSecret = null;

const draft = JSON.parse(sessionStorage.getItem("caguama_draft") || "{}");
const state = {
  brand: draft.brand || "corona",
  bowColor: draft.bowColor || "rojo",
  senderName: draft.senderName || "",
  friendName: draft.friendName || "",
  message: draft.message || "",
  step: 1,
};
function saveDraft() {
  sessionStorage.setItem("caguama_draft", JSON.stringify({
    brand: state.brand, bowColor: state.bowColor,
    senderName: state.senderName, friendName: state.friendName, message: state.message,
  }));
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function disposeScene() { mountToken++; if (scene) { try { scene.dispose(); } catch (e) {} scene = null; } }
let mountToken = 0;
/* Espera un poco a que el módulo 3D defina window.Caguama3D (los
   módulos son diferidos y corren después de este script clásico);
   si no llega, usa el respaldo 2D, que siempre está. */
async function mountBottle(elId, brandId, bowColorId, pop) {
  const el = document.getElementById(elId);
  if (!el) return;
  disposeScene();
  const token = mountToken;
  const opts = { brand: BRANDS[brandId] || BRANDS.corona, bowColor: BOW_COLORS[bowColorId] || BOW_COLORS.rojo };
  let s = null;
  for (let i = 0; i < 10 && !window.Caguama3D; i++) await new Promise((r) => setTimeout(r, 50));
  if (window.Caguama3D) {
    try {
      s = await window.Caguama3D.createBottleScene(el, opts);
    } catch (e) {
      // Si la 3D truena por lo que sea, la botella 2D siempre se ve.
      el.innerHTML = "";
      s = window.Caguama2D.create(el, opts);
    }
  } else {
    s = window.Caguama2D.create(el, opts);
  }
  if (token !== mountToken) { try { s.dispose(); } catch (e) {} return; } // se navegó mientras cargaba
  scene = s;
  if (pop) setTimeout(() => scene && scene.popCap(), 900);
}
function api(path, opts) {
  return fetch(path, Object.assign({ headers: { "Content-Type": "application/json" } }, opts || {}));
}

/* PNG para Instagram: la caguama tal como se diseñó, de frente y
   con su moño (la dibuja el respaldo 2D, siempre de frente).
   Descarga caguama-para-<compa>.png en 1080x1080. */
function downloadPNG(brandId, bowColorId, senderName, friendName, btn) {
  try {
    const canvas = window.Caguama2D.renderPNG(
      { brand: BRANDS[brandId] || BRANDS.corona, bowColor: BOW_COLORS[bowColorId] || BOW_COLORS.rojo },
      { from: senderName || "", to: friendName || "" }
    );
    const slug = (friendName || "mi-compa").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mi-compa";
    const save = (url) => {
      const a = document.createElement("a");
      a.href = url; a.download = "caguama-para-" + slug + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      if (btn) { btn.textContent = "¡PNG descargado!"; setTimeout(() => { btn.textContent = "Descargar PNG para Instagram"; }, 2500); }
    };
    if (canvas.toBlob) {
      canvas.toBlob((b) => { if (b) save(URL.createObjectURL(b)); else if (btn) btn.textContent = "No se pudo descargar, inténtalo de nuevo"; });
    } else {
      save(canvas.toDataURL("image/png"));
    }
  } catch (e) {
    if (btn) btn.textContent = "No se pudo descargar, inténtalo de nuevo";
  }
}

function viewHome() {
  disposeScene();
  app.innerHTML = `
    <div class="bottle-stage" id="hero-bottle"></div>
    <h1>Regálale una caguama a tu compa</h1>
    <p class="lead">Elige su marca favorita, ponle el moño del color que quieras, escríbele algo y mándasela. Él la abre, ve su botella y reclama sus $${CLAIM_MXN}.</p>
    <span class="price-tag">🍺 $25 · una caguama</span>
    <a class="cta" href="#/crear">Enviar una caguama · $25</a>
    <div class="steps">
      <div class="step"><b class="num">1</b><div><b>Elige la marca</b><p>Corona, Modelo, Victoria, Pacífico, Tecate, Indio, Dos Equis, Sol y más.</p></div></div>
      <div class="step"><b class="num">2</b><div><b>Elige el color del moño</b><p>Rojo, dorado, azul, verde, rosa… el moño va en el cuello de la botella.</p></div></div>
      <div class="step"><b class="num">3</b><div><b>Escríbele algo a tu compa</b><p>Tu mensaje va con la caguama. Sin mensaje no hay envío.</p></div></div>
      <div class="step"><b class="num">4</b><div><b>Paga $25 y comparte el link</b><p>Pago seguro con Stripe. Tu compa abre el link, ve su caguama y cobra sus $20 con su CLABE.</p></div></div>
    </div>
    <p class="muted center">La caguama no se puede editar, cancelar ni reembolsar una vez pagada.</p>`;
  mountBottle("hero-bottle", "corona", "rojo", false);
}

function brandGridHTML() {
  return Object.entries(BRANDS).map(([id, b]) => `
    <button type="button" class="brand-pick ${state.brand === id ? "sel" : ""}" data-brand="${id}">
      <span class="swatch" style="background:linear-gradient(90deg, ${b.labelText} 0%, ${b.accent} 100%)"></span>
      <b>${esc(b.name)}</b><small>Vidrio ${b.glass === "clara" ? "claro" : b.glass === "ambar" ? "ámbar" : "verde"}</small>
    </button>`).join("");
}
function bowGridHTML() {
  return Object.entries(BOW_COLORS).map(([id, hex]) => `
    <button type="button" class="bow-pick ${state.bowColor === id ? "sel" : ""}" data-bow="${id}" style="background:${hex}" aria-label="Moño ${id}" title="Moño ${id}"></button>`).join("");
}

function viewCreate() {
  disposeScene();
  app.innerHTML = `
    <div class="bottle-stage small" id="preview-bottle"></div>
    <h1>Arma su caguama</h1>
    <p class="lead">Mira cómo queda en vivo mientras la armas.</p>

    <h2>1 · La marca</h2>
    <div class="brand-grid" id="brand-grid">${brandGridHTML()}</div>

    <h2>2 · El color del moño</h2>
    <div class="bow-grid" id="bow-grid">${bowGridHTML()}</div>
    <p>Moño: <span class="bow-name" id="bow-name">${esc(state.bowColor)}</span></p>

    <h2>3 · Tu mensaje para tu compa</h2>
    <div class="field"><label for="sender-name">Tu nombre</label>
      <input id="sender-name" maxlength="80" placeholder="Ej. Luis" value="${esc(state.senderName)}"></div>
    <div class="field"><label for="friend-name">Nombre de tu compa</label>
      <input id="friend-name" maxlength="80" placeholder="Ej. Ana" value="${esc(state.friendName)}"></div>
    <div class="field"><label for="message">Escríbele algo</label>
      <textarea id="message" maxlength="300" placeholder="Ej. ¡Feliz cumpleaños, compa! Esta va por mí.">${esc(state.message)}</textarea>
      <small>Obligatorio · máximo 300 caracteres. Sin mensaje no hay envío.</small></div>

    <h2>4 · Revisar y pagar</h2>
    <div class="summary">
      <div class="row"><span>Marca</span><span id="sum-brand">${esc(BRANDS[state.brand].name)}</span></div>
      <div class="row"><span>Moño</span><span id="sum-bow">${esc(state.bowColor)}</span></div>
      <div class="row"><span>Para</span><span id="sum-friend">${esc(state.friendName) || "—"}</span></div>
      <div class="row total"><span>Total que pagas</span><span>$${PRICE} MXN</span></div>
    </div>
    <div id="pay-area" style="display:none">
      <div id="payment-element"></div>
      <label class="check"><input type="checkbox" id="accept-refund">
        <span>Entiendo que la caguama <b>no se puede editar, cancelar ni reembolsar</b> una vez pagada.</span></label>
      <button class="cta" id="pay-btn" type="button">Pagar $${PRICE} y enviar la caguama</button>
      <p class="muted center">Pago seguro con Stripe · Tu tarjeta nunca sale de esta página.</p>
    </div>
    <button class="cta" id="to-pay" type="button">Continuar: revisar y pagar</button>
    <div id="create-error"></div>`;
  mountBottle("preview-bottle", state.brand, state.bowColor, false);

  const refreshPreview = () => {
    if (scene) scene.update(BRANDS[state.brand], BOW_COLORS[state.bowColor]);
    const sb = document.getElementById("sum-brand"); if (sb) sb.textContent = BRANDS[state.brand].name;
    const sw = document.getElementById("sum-bow"); if (sw) sw.textContent = state.bowColor;
    const bn = document.getElementById("bow-name"); if (bn) bn.textContent = state.bowColor;
    document.querySelectorAll("#brand-grid .brand-pick").forEach((b) => b.classList.toggle("sel", b.dataset.brand === state.brand));
    document.querySelectorAll("#bow-grid .bow-pick").forEach((b) => b.classList.toggle("sel", b.dataset.bow === state.bowColor));
    saveDraft();
  };
  document.getElementById("brand-grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-brand]"); if (!b) return;
    state.brand = b.dataset.brand; refreshPreview();
  });
  document.getElementById("bow-grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bow]"); if (!b) return;
    state.bowColor = b.dataset.bow; refreshPreview();
  });
  const syncFields = () => {
    state.senderName = document.getElementById("sender-name").value;
    state.friendName = document.getElementById("friend-name").value;
    state.message = document.getElementById("message").value;
    const sf = document.getElementById("sum-friend"); if (sf) sf.textContent = state.friendName.trim() || "—";
    saveDraft();
  };
  ["sender-name", "friend-name", "message"].forEach((id) => document.getElementById(id).addEventListener("input", syncFields));

  document.getElementById("to-pay").addEventListener("click", async () => {
    syncFields();
    const err = document.getElementById("create-error");
    const showErr = (m) => { err.innerHTML = `<div class="error">${esc(m)}</div>`; };
    if (!state.senderName.trim()) return showErr("Escribe tu nombre.");
    if (!state.friendName.trim()) return showErr("Escribe el nombre de tu compa.");
    if (!state.message.trim()) return showErr("Escríbele algo a tu compa: sin mensaje no hay envío.");
    if (state.message.trim().length > 300) return showErr("El mensaje debe tener máximo 300 caracteres.");
    err.innerHTML = "";
    const btn = document.getElementById("to-pay");
    btn.disabled = true; btn.textContent = "Preparando el pago…";
    try {
      const cfg = await (await api("/api/config")).json();
      if (!cfg.stripePublishableKey) throw new Error("El pago con Stripe aún no está conectado.");
      await loadStripeJs();
      if (!window.Stripe) throw new Error("No se pudo cargar Stripe. Revisa tu conexión.");
      const r = await api("/api/create-caguama", {
        method: "POST",
        body: JSON.stringify({
          sender_name: state.senderName.trim(), friend_name: state.friendName.trim(),
          message: state.message.trim(), brand: state.brand, bow_color: state.bowColor,
          accepted_no_refund: true,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.message || "No se pudo preparar el pago.");
      paymentClientSecret = data.clientSecret;
      stripe = window.Stripe(cfg.stripePublishableKey);
      stripeElements = stripe.elements({ clientSecret: paymentClientSecret, locale: "es" });
      stripeElements.create("payment").mount("#payment-element");
      document.getElementById("pay-area").style.display = "block";
      btn.style.display = "none";
      document.getElementById("pay-btn").addEventListener("click", () => payNow(data));
    } catch (e) {
      btn.disabled = false; btn.textContent = "Continuar: revisar y pagar";
      showErr(e.message || "No se pudo preparar el pago. Inténtalo de nuevo.");
    }
  });

  async function payNow(data) {
    const err = document.getElementById("create-error");
    const showErr = (m) => { err.innerHTML = `<div class="error">${esc(m)}</div>`; };
    if (!document.getElementById("accept-refund").checked) {
      return showErr("Confirma que entiendes que la caguama no se puede editar, cancelar ni reembolsar una vez pagada.");
    }
    const btn = document.getElementById("pay-btn");
    btn.disabled = true; btn.textContent = "Pagando…";
    const returnUrl = location.origin + location.pathname + "?pago=exito&code=" + encodeURIComponent(data.code);
    const result = await stripe.confirmPayment({
      elements: stripeElements,
      confirmParams: { return_url: returnUrl },
      redirect: "if_required",
    });
    if (result.error) {
      btn.disabled = false; btn.textContent = "Pagar $" + PRICE + " y enviar la caguama";
      return showErr(result.error.message || "El pago no se pudo completar. Inténtalo de nuevo.");
    }
    if (result.paymentIntent) {
      location.hash = "#/exito?code=" + encodeURIComponent(data.code) + "&pi=" + encodeURIComponent(result.paymentIntent.id);
    }
    // Si requiere redirect, Stripe ya navega a return_url.
  }
}

/* Carga Stripe.js (https://js.stripe.com/v3) solo cuando hace falta
   (al llegar al pago), no al cargar la página. */
function loadStripeJs() {
  if (window.Stripe) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("No se pudo cargar Stripe. Revisa tu conexión."));
    document.head.appendChild(s);
    setTimeout(() => { if (!window.Stripe) reject(new Error("Stripe tardó demasiado en cargar. Inténtalo de nuevo.")); }, 15000);
  });
}

function parseExitoParams() {
  const fromSearch = new URLSearchParams(location.search);
  const hashQ = (location.hash.split("?")[1] || "");
  const fromHash = new URLSearchParams(hashQ);
  return {
    code: fromSearch.get("code") || fromHash.get("code") || "",
    pi: fromSearch.get("payment_intent") || fromHash.get("pi") || "",
  };
}

async function viewExito() {
  disposeScene();
  const { code, pi } = parseExitoParams();
  app.innerHTML = `<h1>Verificando tu pago…</h1><p class="lead"><span class="spin"></span> Confirmando con Stripe que tu caguama quedó pagada.</p>`;
  if (!code || !pi) {
    app.innerHTML = `<h1>Nos falta el comprobante</h1><p class="lead">No pudimos verificar este pago. Si ya pagaste, espera un momento y vuelve a abrir el link que te llegó, o escríbenos.</p><a class="cta secondary" href="#/">Volver al inicio</a>`;
    return;
  }
  let data = null;
  try {
    const r = await api("/api/verify-caguama?payment_intent=" + encodeURIComponent(pi));
    data = await r.json().catch(() => ({}));
  } catch (e) { data = null; }
  if (!data || !data.paid) {
    app.innerHTML = `<h1>Tu pago aún no se confirma</h1><p class="lead">Stripe dice: ${esc((data && data.paymentStatus) || "sin confirmar")}. Si ya pagaste, espera un momento y recarga esta página. No se te cobró de más: un solo pago de $${PRICE}.</p><a class="cta secondary" href="#/">Volver al inicio</a>`;
    return;
  }
  const url = location.origin + location.pathname + "#/c/" + code;
  const waText = "¡Te mandé una caguama! 🍺 Abre tu regalo: " + url;
  sessionStorage.removeItem("caguama_draft");
  app.innerHTML = `
    <h1>¡Tu caguama va en camino! 🍺</h1>
    <p class="lead">Pagada y registrada. Mándale este link a <b>${esc(data.friendName || "tu compa")}</b> para que abra su caguama y lea tu mensaje.</p>
    <div class="share-box"><code id="share-url">${esc(url)}</code></div>
    <div class="btn-row">
      <button class="cta" id="copy-link" type="button">Copiar link</button>
      <a class="cta wa" href="https://wa.me/?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
    </div>
    <button class="cta secondary" id="png-btn" type="button">Descargar PNG para Instagram</button>
    <div class="notice">Tu compa abre el link, ve su botella con el moño y tu mensaje, y ahí mismo reclama sus $${CLAIM_MXN} con su CLABE.</div>
    <a class="cta secondary" href="#/crear">Enviar otra caguama · $${PRICE}</a>`;
  document.getElementById("copy-link").addEventListener("click", async () => {
    const btn = document.getElementById("copy-link");
    try { await navigator.clipboard.writeText(url); btn.textContent = "¡Link copiado!"; }
    catch (e) {
      const tmp = document.createElement("input");
      tmp.value = url; document.body.appendChild(tmp); tmp.select();
      try { document.execCommand("copy"); btn.textContent = "¡Link copiado!"; } catch (e2) { btn.textContent = "Copia el link de arriba"; }
      document.body.removeChild(tmp);
    }
    setTimeout(() => { btn.textContent = "Copiar link"; }, 2500);
  });
  document.getElementById("png-btn").addEventListener("click", (e) => downloadPNG(state.brand, state.bowColor, state.senderName, data.friendName, e.currentTarget));
}

async function viewReveal(code) {
  disposeScene();
  app.innerHTML = `<h1>Abriendo tu caguama…</h1><p class="lead"><span class="spin"></span> Buscando tu regalo.</p>`;
  let data = null;
  try {
    const r = await api("/api/get-caguama?code=" + encodeURIComponent(code));
    data = await r.json().catch(() => ({}));
    if (!r.ok) data = null;
  } catch (e) { data = null; }
  if (!data) {
    app.innerHTML = `<h1>Esa caguama no existe</h1><p class="lead">Revisa el enlace que te mandaron. Si tu compa te lo acaba de mandar, pídele que te lo reenvíe.</p><a class="cta secondary" href="#/">Quiero mandar una yo · $${PRICE}</a>`;
    return;
  }
  const brand = BRANDS[data.brand] || BRANDS.corona;
  const claimed = data.status === "claimed";
  app.innerHTML = `
    <div class="bottle-stage" id="gift-bottle"></div>
    <h1 class="center">¡${esc(data.friendName)}! 🍺</h1>
    <p class="lead center"><b>${esc(data.senderName)}</b> te mandó una caguama <b>${esc(brand.name)}</b>.</p>
    <div class="msg-card">“${esc(data.message)}”<span class="from">— ${esc(data.senderName)}</span></div>
    <button class="cta secondary" id="png-btn" type="button">Descargar PNG para Instagram</button>
    ${claimed ? `<div class="notice">Esta caguama ya fue reclamada. ¡Salud! 🍻</div>`
      : `<h2>Reclama tus $${CLAIM_MXN}</h2>
    <p>Deja tu nombre y tu CLABE para que te depositemos tus $${CLAIM_MXN}. Solo se usa para tu depósito.</p>
    <div class="field"><label for="claim-name">Tu nombre</label>
      <input id="claim-name" maxlength="80" placeholder="Tu nombre completo"></div>
    <div class="field"><label for="claim-clabe">Tu CLABE (18 dígitos)</label>
      <input id="claim-clabe" maxlength="18" inputmode="numeric" placeholder="18 dígitos de tu CLABE"></div>
    <button class="cta" id="claim-btn" type="button">Reclamar mis $${CLAIM_MXN}</button>
    <div id="claim-msg"></div>`}
    <a class="cta secondary" href="#/crear">Mándale una caguama a tu compa · $${PRICE}</a>`;
  mountBottle("gift-bottle", data.brand, data.bowColor, true);
  document.getElementById("png-btn").addEventListener("click", (e) => downloadPNG(data.brand, data.bowColor, data.senderName, data.friendName, e.currentTarget));
  if (!claimed) {
    document.getElementById("claim-btn").addEventListener("click", async () => {
      const name = document.getElementById("claim-name").value.trim();
      const clabe = document.getElementById("claim-clabe").value.trim();
      const msg = document.getElementById("claim-msg");
      const btn = document.getElementById("claim-btn");
      if (!name) { msg.innerHTML = `<div class="error">Escribe tu nombre.</div>`; return; }
      if (!/^[0-9]{18}$/.test(clabe)) { msg.innerHTML = `<div class="error">La CLABE debe tener 18 dígitos.</div>`; return; }
      btn.disabled = true; btn.textContent = "Guardando…";
      try {
        const r = await api("/api/claim-caguama", { method: "POST", body: JSON.stringify({ code, claim_name: name, claim_clabe: clabe }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "No se pudo guardar tu reclamo.");
        msg.innerHTML = `<div class="notice">¡Listo, ${esc(name)}! Tus datos quedaron guardados y tu depósito de $${CLAIM_MXN} queda registrado. ¡Salud! 🍻</div>`;
        btn.style.display = "none";
      } catch (e) {
        btn.disabled = false; btn.textContent = "Reclamar mis $" + CLAIM_MXN;
        msg.innerHTML = `<div class="error">${esc(e.message)}</div>`;
      }
    });
  }
}

function viewTerms() {
  disposeScene();
  app.innerHTML = `<h1>Términos</h1>
  <p><b>Qué es:</b> “Caguama pa' mi compa” te deja mandarle una caguama digital a tu compa por $25 MXN: eliges la marca, el color del moño, le escribes un mensaje y pagas. Tu compa abre el link, ve su botella y su mensaje, y puede reclamar sus $20 dejando su nombre y su CLABE para el depósito.</p>
  <p><b>Sin reembolsos:</b> una vez pagada, la caguama no se puede editar, cancelar ni reembolsar.</p>
  <p><b>Pago:</b> con tarjeta, de forma segura con Stripe. Tu tarjeta nunca sale de esta página.</p>
  <p><b>Marcas:</b> los nombres de las cervezas son de sus cerveceras. Las etiquetas de las botellas son diseños propios con el nombre de la marca, no copias de sus logotipos.</p>
  <p><b>Edad:</b> este es un regalo digital con dinero. El contenido es para mayores de edad.</p>
  <p><b>Datos:</b> solo guardamos lo necesario para tu regalo y el depósito: nombres, mensaje, marca, moño y, si el compa reclama, su nombre y su CLABE.</p>`;
}

function viewPrivacy() {
  disposeScene();
  app.innerHTML = `<h1>Privacidad</h1>
  <p>Guardamos tu nombre, el nombre de tu compa, tu mensaje, la marca y el color del moño que elegiste, y el comprobante del pago. Si tu compa reclama su depósito, guardamos su nombre y su CLABE solo para hacerle el depósito.</p>
  <p>No vendemos tus datos. No mostramos tu mensaje ni tus datos a nadie más que a tu compa, en el link que tú le compartes.</p>
  <p>Los pagos los procesa Stripe; tu tarjeta nunca pasa por nuestros servidores.</p>`;
}

function route() {
  window.scrollTo(0, 0); // cada pantalla empieza arriba, la botella no queda cortada
  const h = location.hash || "#/";
  const search = new URLSearchParams(location.search);
  if (search.get("pago") === "exito") { viewExito(); return; }
  if (h.startsWith("#/c/")) { viewReveal(h.slice(4).split("?")[0]); return; }
  if (h.startsWith("#/exito")) { viewExito(); return; }
  if (h === "#/crear") { viewCreate(); return; }
  if (h === "#/terminos") { viewTerms(); return; }
  if (h === "#/privacidad") { viewPrivacy(); return; }
  viewHome();
}
window.addEventListener("hashchange", route);
route();
