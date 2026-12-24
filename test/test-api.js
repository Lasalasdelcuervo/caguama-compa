/* Caguama pa' mi compa — pruebas del API (Node, fetch simulado).
   Cubre: reparto $25 → $20/$5, validación (mensaje obligatorio, marca
   y moño, sin opción gratis), create-caguama (PaymentIntent + fila
   pendiente + metadata interna), verify-caguama (solo marca paid si
   Stripe dice succeeded), get-caguama (solo pagadas, sin CLABE ni
   ids de Stripe), claim-caguama (CLABE de 18 dígitos, una sola vez),
   y que ningún mensaje al usuario hable de reparto o comisiones.
   Uso: node test/test-api.js */
"use strict";
const fs = require("fs");
const shared = require("../api/_shared");

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log("  ok - " + name); }
  else { failed++; console.log("  FALLO - " + name + (extra ? ": " + extra : "")); }
}

function mockRes() {
  const r = { code: null, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (o) => { r.body = o; return r; };
  return r;
}
function stripePiOk() {
  return { id: "pi_3TestCaguama000000000001", client_secret: "pi_3TestCaguama000000000001_secret_test", status: "succeeded", amount: 2500 };
}
const VALID = {
  sender_name: "Luis", friend_name: "Ana", message: "¡Feliz cumple, compa!",
  brand: "corona", bow_color: "rojo", accepted_no_refund: true,
};

(async () => {
  console.log("== 1. Reparto $25 → $20 / $5 ==");
  const s = shared.split();
  check("precio fijo $25", s.amountMxn === 25 && s.amountCents === 2500);
  check("para el compa $20 (2000 centavos)", s.recipientCents === 2000);
  check("para Las $5 (500 centavos)", s.commissionCents === 500);
  check("el reparto suma el total", s.recipientCents + s.commissionCents === s.amountCents);

  console.log("== 2. Marcas y moños ==");
  check("10 marcas de México", Object.keys(shared.BRANDS).length === 10, Object.keys(shared.BRANDS).join(","));
  check("todas las marcas tienen vidrio y colores de etiqueta", Object.values(shared.BRANDS).every((b) => b.name && b.glass && b.labelBg && b.labelText && b.accent));
  check("10 colores de moño", Object.keys(shared.BOW_COLORS).length === 10);
  check("todos los colores de moño son hex válidos", Object.values(shared.BOW_COLORS).every((h) => /^#[0-9a-f]{6}$/i.test(h)));

  console.log("== 3. Validación: el mensaje es obligatorio, no hay gratis ==");
  check("válida pasa", shared.validateCaguamaBody(VALID) === null);
  check("sin mensaje → error", shared.validateCaguamaBody(Object.assign({}, VALID, { message: "   " })) !== null);
  check("mensaje vacío → error", shared.validateCaguamaBody(Object.assign({}, VALID, { message: "" })) !== null);
  check("mensaje de 301 caracteres → error", shared.validateCaguamaBody(Object.assign({}, VALID, { message: "x".repeat(301) })) !== null);
  check("mensaje de 300 caracteres pasa", shared.validateCaguamaBody(Object.assign({}, VALID, { message: "x".repeat(300) })) === null);
  check("sin nombre del compa → error", shared.validateCaguamaBody(Object.assign({}, VALID, { friend_name: "" })) !== null);
  check("marca inválida → error", shared.validateCaguamaBody(Object.assign({}, VALID, { brand: "heineken-usa" })) !== null);
  check("moño inválido → error", shared.validateCaguamaBody(Object.assign({}, VALID, { bow_color: "arcoiris" })) !== null);
  check("monto distinto de $25 → error", shared.validateCaguamaBody(Object.assign({}, VALID, { amount: 50 })) !== null);
  check("sin aceptar no-reembolso → error", shared.validateCaguamaBody(Object.assign({}, VALID, { accepted_no_refund: false })) !== null);
  check("id de caguama: 'c' + 11 caracteres", /^c[a-z0-9]{11}$/.test(shared.caguamaId()));
  check("código para compartir: 6 caracteres", /^[a-z0-9]{6}$/.test(shared.shareCode()));

  console.log("== 4. create-caguama (fetch simulado) ==");
  process.env.CAGUAMA_STRIPE_SECRET_KEY = "rk_test_falso";
  process.env.CAGUAMA_SUPABASE_URL = "https://falso.supabase.co";
  process.env.CAGUAMA_SUPABASE_SERVICE_KEY = "sb_falso";
  const create = require("../api/create-caguama");
  let stripeBody = "";
  let sbRow = null;
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("api.stripe.com")) {
      stripeBody = (opts && opts.body) || "";
      return { ok: true, json: async () => stripePiOk() };
    }
    if (u.includes("/rest/v1/caguamas")) { sbRow = JSON.parse(opts.body); return { ok: true, json: async () => [sbRow] }; }
    return { ok: false, json: async () => ({}) };
  };
  let res = mockRes();
  await create({ method: "POST", body: Object.assign({}, VALID) }, res);
  check("create devuelve 200 con clientSecret y código", res.code === 200 && !!res.body.clientSecret && /^[a-z0-9]{6}$/.test(res.body.code), JSON.stringify(res.body));
  check("Stripe cobra 2500 centavos ($25)", stripeBody.includes("amount=2500"));
  check("Stripe: moneda MXN", stripeBody.includes("currency=mxn"));
  check("Stripe metadata: proyecto caguama-compa", stripeBody.includes("metadata%5Bproject%5D=caguama-compa"));
  check("Stripe metadata interna: recipient_20 = 2000", stripeBody.includes("metadata%5Brecipient_20%5D=2000"));
  check("Stripe metadata interna: commission_5 = 500", stripeBody.includes("metadata%5Bcommission_5%5D=500"));
  check("Stripe metadata: marca elegida", stripeBody.includes("metadata%5Bbrand%5D=corona"));
  check("fila pendiente en Supabase con $20/$5", sbRow && sbRow.status === "pending" && sbRow.recipient_cents === 2000 && sbRow.commission_cents === 500 && sbRow.amount_mxn === 25, JSON.stringify(sbRow));
  check("fila guarda marca y moño", sbRow && sbRow.brand === "corona" && sbRow.bow_color === "rojo");
  check("fila guarda mensaje obligatorio", sbRow && sbRow.message === "¡Feliz cumple, compa!");
  res = mockRes();
  await create({ method: "POST", body: Object.assign({}, VALID, { message: "" }) }, res);
  check("create rechaza sin mensaje (400)", res.code === 400);
  res = mockRes();
  await create({ method: "GET" }, res);
  check("GET = health check con configured", res.code === 200 && res.body.configured === true);

  console.log("== 5. verify-caguama ==");
  const verify = require("../api/verify-caguama");
  let patched = null;
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("api.stripe.com")) return { ok: true, json: async () => stripePiOk() };
    if (u.includes("/rest/v1/caguamas") && opts && opts.method === "PATCH") {
      patched = JSON.parse(opts.body);
      return { ok: true, json: async () => [{ id: "ctest1", code: "ab1234", friend_name: "Ana", brand: "corona", bow_color: "rojo" }] };
    }
    if (u.includes("/rest/v1/caguamas")) return { ok: true, json: async () => [] };
    return { ok: false, json: async () => ({}) };
  };
  res = mockRes();
  await verify({ method: "GET", query: { payment_intent: "pi_3TestCaguama000000000001" } }, res);
  check("verify: succeeded → paid true + código", res.code === 200 && res.body.paid === true && res.body.code === "ab1234", JSON.stringify(res.body));
  check("verify: marca la caguama paid en Supabase", patched && patched.status === "paid" && !!patched.paid_at);
  res = mockRes();
  await verify({ method: "GET", query: { payment_intent: "pi_test_" } }, res);
  check("verify: rechaza id con formato falso (pi_test_)", res.code === 400, JSON.stringify(res.body));
  global.fetch = async (url) => {
    if (String(url).includes("api.stripe.com")) return { ok: true, json: async () => ({ id: "pi_3TestCaguama000000000001", status: "requires_payment_method", amount: 2500 }) };
    return { ok: true, json: async () => [] };
  };
  res = mockRes();
  await verify({ method: "GET", query: { payment_intent: "pi_3TestCaguama000000000001" } }, res);
  check("verify: no pagado → paid false", res.code === 200 && res.body.paid === false);

  console.log("== 6. get-caguama ==");
  const getC = require("../api/get-caguama");
  global.fetch = async (url) => {
    if (String(url).includes("caguamas_public")) {
      return { ok: true, json: async () => [{ code: "ab1234", sender_name: "Luis", friend_name: "Ana", message: "¡Feliz cumple!", brand: "modelo", bow_color: "dorado", status: "paid", created_at: "2026-12-24T00:00:00Z" }] };
    }
    return { ok: false, json: async () => ({}) };
  };
  res = mockRes();
  await getC({ method: "GET", query: { code: "ab1234" } }, res);
  check("get: devuelve la caguama pagada con mensaje y marca", res.code === 200 && res.body.paid === true && res.body.message === "¡Feliz cumple!" && res.body.brand === "modelo" && res.body.bowColor === "dorado", JSON.stringify(res.body));
  check("get: NO expone CLABE ni PaymentIntent ni reparto", res.body && !("claim_clabe" in res.body) && !("stripe_payment_intent_id" in res.body) && !("recipient_cents" in res.body) && !("commission_cents" in res.body));
  global.fetch = async () => ({ ok: true, json: async () => [] });
  res = mockRes();
  await getC({ method: "GET", query: { code: "zz9999" } }, res);
  check("get: código inexistente → 404", res.code === 404);
  res = mockRes();
  await getC({ method: "GET", query: { code: "ABC" } }, res);
  check("get: código con formato inválido → 400", res.code === 400);

  console.log("== 7. claim-caguama ==");
  const claim = require("../api/claim-caguama");
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("/rest/v1/caguamas") && (!opts || opts.method === "GET")) {
      return { ok: true, json: async () => [{ id: "ctest1", status: "paid" }] };
    }
    if (u.includes("/rest/v1/caguamas") && opts && opts.method === "PATCH") {
      return { ok: true, json: async () => [{ id: "ctest1", status: "claimed" }] };
    }
    return { ok: false, json: async () => ({}) };
  };
  res = mockRes();
  await claim({ method: "POST", body: { code: "ab1234", claim_name: "Ana", claim_clabe: "012345678901234567" } }, res);
  check("claim válido → claimed true", res.code === 200 && res.body.claimed === true);
  res = mockRes();
  await claim({ method: "POST", body: { code: "ab1234", claim_name: "Ana", claim_clabe: "12345678901234567" } }, res);
  check("claim: CLABE de 17 dígitos → 400", res.code === 400);
  global.fetch = async (url, opts) => {
    if (String(url).includes("/rest/v1/caguamas") && (!opts || opts.method === "GET")) {
      return { ok: true, json: async () => [{ id: "ctest1", status: "claimed" }] };
    }
    return { ok: false, json: async () => ({}) };
  };
  res = mockRes();
  await claim({ method: "POST", body: { code: "ab1234", claim_name: "Ana", claim_clabe: "012345678901234567" } }, res);
  check("claim: ya reclamada → 409", res.code === 409);

  console.log("== 8. Ningún mensaje al usuario habla de reparto o comisiones ==");
  const apiSrc = ["_shared", "config", "create-caguama", "verify-caguama", "get-caguama", "claim-caguama"]
    .map((f) => fs.readFileSync(__dirname + "/../api/" + f + ".js", "utf8")).join("\n");
  const msgLines = apiSrc.split("\n").filter((l) => /message\s*:/.test(l) || /"[^"]*"/.test(l));
  const userText = msgLines.join(" ");
  check("ningún mensaje dice 'comisión' ni '95%' ni 'reparto'", !/comisi|95%|reparto/i.test(userText), userText.slice(0, 200));
  const frontSrc = fs.readFileSync(__dirname + "/../js/app.js", "utf8") + fs.readFileSync(__dirname + "/../index.html", "utf8");
  // Solo el texto que se renderiza: quita los comentarios del código.
  const rendered = frontSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  check("el frontend no muestra 'comisión', '95%' ni 'reparto'", !/comisi|95%|reparto/i.test(rendered));
  check("el frontend no ofrece nada 'gratis'", !/gratis/i.test(rendered));

  console.log("\nResultado: " + passed + " ok, " + failed + " fallos");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
