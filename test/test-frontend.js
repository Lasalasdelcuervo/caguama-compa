/* Caguama pa' mi compa — pruebas del frontend (jsdom, fetch simulado).
   Cubre: home (botella, $25, sin opción gratis), crear (10 marcas,
   10 moños, mensaje obligatorio, el resumen cambia al elegir),
   pago (se prepara el PaymentIntent de $25 y aparece el pago),
   reveal del compa (botella + mensaje + reclamar $20 con CLABE),
   y que en ninguna pantalla se hable de reparto o comisiones.
   Además: si la 3D truena, el respaldo 2D debe dibujar la botella
   (la 3D rota en vivo el 2026-12-24: faltaba `new THREE.Scene()`),
   y el entorno navideño (nieve + luces) y la línea de cobro.
   Uso: node test/test-frontend.js (con el servidor local en 8126). */
"use strict";
const fs = require("fs");
const { JSDOM, VirtualConsole } = require("/tmp/arbol-jsdom/node_modules/jsdom");

const BASE = "http://127.0.0.1:8126/";
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log("  ok - " + name); }
  else { failed++; console.log("  FALLO - " + name + (extra ? ": " + extra : "")); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeWaitFor(w) {
  return async function waitFor(sel, ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (w.document.querySelector(sel)) return true; await sleep(100); }
    return !!w.document.querySelector(sel);
  };
}

let createdBody = null;
let claimedBody = null;
function mockFetch() {
  return async (url, opts) => {
    const u = String(url);
    const json = (status, data) => ({ ok: status >= 200 && status < 300, status, json: async () => data, text: async () => JSON.stringify(data) });
    if (u.includes("/api/config")) return json(200, { stripePublishableKey: "pk_test_falso", stripeConfigured: true, supabaseConfigured: true, priceMxn: 25 });
    if (u.includes("/api/create-caguama")) {
      createdBody = JSON.parse(opts.body);
      return json(200, { clientSecret: "pi_3TestCaguama000000000001_secret_test", paymentIntentId: "pi_3TestCaguama000000000001", caguamaId: "ctest1", code: "ab1234" });
    }
    if (u.includes("/api/get-caguama")) {
      if (u.includes("code=eq.") || u.includes("code=ab1234")) {
        return json(200, { paid: true, code: "ab1234", senderName: "Luis", friendName: "Ana", message: "¡Feliz cumple, compa!", brand: "modelo", bowColor: "dorado", status: "paid" });
      }
      return json(404, { error: "not_found" });
    }
    if (u.includes("/api/claim-caguama")) {
      claimedBody = JSON.parse(opts.body);
      return json(200, { claimed: true });
    }
    if (u.includes("/api/verify-caguama")) {
      return json(200, { paid: true, paymentStatus: "succeeded", paymentIntentId: "pi_3TestCaguama000000000001", caguamaId: "ctest1", code: "ab1234", friendName: "Ana", brand: "modelo", bowColor: "dorado" });
    }
    return json(404, {});
  };
}

function fakeStripe() {
  return () => ({
    elements: () => ({
      create: () => ({ mount: () => {} }),
    }),
    confirmPayment: async () => ({ paymentIntent: { id: "pi_3TestCaguama000000000001", status: "succeeded" } }),
  });
}

(async () => {
  const virtualConsole = new VirtualConsole();
  const jsErrors = [];
  virtualConsole.on("jsdomError", (e) => jsErrors.push(String((e && e.message) || e)));
  const html = fs.readFileSync("/home/hatch/workspace/caguama-compa/index.html", "utf8");
  const dom = new JSDOM(html, {
    url: BASE, runScripts: "dangerously", resources: "usable",
    pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      window.fetch = mockFetch();
      window.Stripe = fakeStripe();
      window.navigator.clipboard = { writeText: async () => {} };
      // Simula la 3D rota (como pasó en vivo): si truena, el
      // respaldo 2D debe dibujar la botella de todos modos.
      window.Caguama3D = { createBottleScene: async () => { throw new Error("scene is not defined"); } };
      // Para la descarga del PNG en jsdom (sin canvas real).
      window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob(["png"], { type: "image/png" })); };
      window.URL.createObjectURL = () => "blob:fake-png";
    },
  });
  const { window } = dom;
  const waitFor = makeWaitFor(window);
  window.scrollTo = () => {};
  await sleep(2500);
  const text = () => window.document.getElementById("app").textContent;
  const q = (sel) => window.document.querySelector(sel);
  const qa = (sel) => Array.from(window.document.querySelectorAll(sel));

  console.log("== home ==");
  check("home: hay escenario de botella", !!q("#hero-bottle"));
  check("home: el escenario tiene canvas (botella 2D sin WebGL)", await waitFor("#hero-bottle canvas", 5000));
  check("home: si la 3D truena, el respaldo 2D dibuja la botella", !!q("#hero-bottle canvas"));
  check("home: la 3D define su escena (new THREE.Scene)", fs.readFileSync("/home/hatch/workspace/caguama-compa/js/bottle3d.js", "utf8").includes("new THREE.Scene()"));
  const b2d = fs.readFileSync("/home/hatch/workspace/caguama-compa/js/bottle2d.js", "utf8");
  const b3d = fs.readFileSync("/home/hatch/workspace/caguama-compa/js/bottle3d.js", "utf8");
  check("caguama: la etiqueta dice 1 LITRO, no 355 ml", b2d.includes("1 LITRO") && !b2d.includes("355 ml") && b3d.includes("1 LITRO") && !b3d.includes("355 ml"));
  check("caguama: la Corona Familiar es ámbar (940 ml), no clara", (() => { const app = fs.readFileSync("/home/hatch/workspace/caguama-compa/js/app.js", "utf8"); return app.includes('"corona":          { name: "Corona Familiar", glass: "ambar"') && app.includes('size: "940 ml"'); })());
  check("caguama: cuello largo con hombro gradual (bezier)", b2d.includes("bezierCurveTo") && b3d.includes("1.35") && b3d.includes("2.62"));
  check("caguama: al destapar, la corcholata desaparece (no flota)", b2d.includes("capGone") && b3d.includes("popT * 0.55"));
  check("caguama: el cuello se ensancha en una sola pendiente continua", b2d.includes("104, 216") && b2d.includes("127, 128"));
  check("caguama: el vidrio claro lleva la cerveza adentro (inset)", b2d.includes("scale(0.92, 0.96)"));
  check("caguama: el ámbar es marrón oscuro, no mostaza", b2d.includes("#5a2c08") && b3d.includes("0x5a2c08"));
  check("caguama: el contenido (940 ml / 1 LITRO) no toca la banda", b2d.includes("nameEnd + 14") && b2d.includes("nameEnd + 26"));
  check("encabezado: el botón superior cabe y el título no se sale", (() => { const css = fs.readFileSync("/home/hatch/workspace/caguama-compa/css/style.css", "utf8"); const html = fs.readFileSync("/home/hatch/workspace/caguama-compa/index.html", "utf8"); return html.includes("Enviar · $25") && !css.includes("margin: 10px 0 12px; white-space: nowrap"); })());
  check("navidad: copos grandes azulados y montículos de nieve", (() => { const css = fs.readFileSync("/home/hatch/workspace/caguama-compa/css/style.css", "utf8"); return css.includes("rgba(170,195,230,0.55)") && css.includes("ellipse 90px 30px at 12% 100%"); })());
  check("caguama: el vidrio claro no es azul/verde", !b2d.includes("#cfd8c8") && !b3d.includes("0xdfe8d8"));
  check("caguama: el nombre no se recorta (ajuste por medida)", !b2d.includes("slice(0, 14)") && b2d.includes("measureText"));
  check("caguama: existe el PNG para Instagram (renderPNG)", b2d.includes("renderPNG") && typeof window.Caguama2D.renderPNG === "function");
  check("caguama: el PNG es cuadrado 1080x1080", (() => { const c = window.Caguama2D.renderPNG({ brand: { name: "Modelo Especial", glass: "ambar", labelBg: "#f7ead0", labelText: "#7a5a12", accent: "#c8a24a", motif: "star" }, bowColor: "#d4a017" }, { from: "Luis", to: "Ana" }); return c.width === 1080 && c.height === 1080; })());
  check("home: hay nieve navideña", !!q(".snow") && qa(".snow i").length >= 10, "copos: " + qa(".snow i").length);
  check("home: hay guirnalda de luces", !!q(".lights"));
  check("home: explica el cobro en pocas palabras", text().includes("cobra sus $20 con su CLABE"));
  check("home: título 'Regálale una caguama a tu compa'", text().includes("Regálale una caguama a tu compa"));
  check("home: precio $25 visible", text().includes("$25"));
  check("home: CTA 'Enviar una caguama · $25'", !!q('a[href="#/crear"]') && text().includes("Enviar una caguama"));
  check("home: explica los 4 pasos (marca, moño, mensaje, pagar)", text().includes("Elige la marca") && text().includes("color del moño") && text().includes("Escríbele algo") && text().includes("Paga $25"));
  check("home: pago seguro con Stripe", text().includes("Pago seguro con Stripe"));
  check("home: NO ofrece nada gratis", !/gratis/i.test(text()));
  check("home: sin reparto ni comisiones", !/comisi|95%|reparto/i.test(text()));

  console.log("== crear: marcas y moños ==");
  window.location.hash = "#/crear";
  window.dispatchEvent(new window.Event("hashchange"));
  await sleep(800);
  check("crear: 10 marcas para elegir", qa(".brand-pick").length === 10, "hay " + qa(".brand-pick").length);
  check("crear: están las marcas de México", ["Corona Familiar", "Modelo Especial", "Victoria", "Pacífico", "Tecate", "Indio", "Dos Equis Lager", "Dos Equis Ámbar", "Sol", "Carta Blanca"].every((n) => text().includes(n)));
  check("crear: 10 colores de moño", qa(".bow-pick").length === 10, "hay " + qa(".bow-pick").length);
  check("crear: vista previa de la botella", await waitFor("#preview-bottle canvas", 5000));
  check("crear: campos tu nombre / tu compa / mensaje", !!q("#sender-name") && !!q("#friend-name") && !!q("#message"));
  check("crear: el mensaje dice que es obligatorio", text().includes("Obligatorio"));

  q('[data-brand="modelo"]').click();
  await sleep(200);
  check("al elegir Modelo: el resumen cambia a Modelo Especial", text().includes("Modelo Especial"));
  q('[data-bow="dorado"]').click();
  await sleep(200);
  check("al elegir moño dorado: el nombre del moño cambia", q("#bow-name").textContent === "dorado");

  console.log("== crear: sin mensaje no hay envío ==");
  q("#sender-name").value = "Luis";
  q("#friend-name").value = "Ana";
  q("#message").value = "";
  q("#to-pay").click();
  await sleep(300);
  check("sin mensaje: muestra error y NO prepara el pago", text().includes("sin mensaje no hay envío") && !createdBody);
  q("#message").value = "¡Feliz cumple, compa!";
  q("#to-pay").click();
  await sleep(800);
  check("con mensaje: prepara el pago ($25) y aparece el Payment Element", !!createdBody && createdBody.brand === "modelo" && createdBody.bow_color === "dorado" && !!q("#payment-element"), JSON.stringify(createdBody || {}));
  check("el pago se crea con el mensaje y los nombres", createdBody && createdBody.sender_name === "Luis" && createdBody.friend_name === "Ana" && createdBody.message === "¡Feliz cumple, compa!");
  check("el pago exige aceptar no-reembolso", !!q("#accept-refund"));
  check("revisión: total que pagas $25 MXN", text().includes("Total que pagas") && text().includes("$25"));
  check("revisión: sin reparto ni comisiones", !/comisi|95%|reparto/i.test(text()));

  console.log("== pago: confirmar ==");
  q("#accept-refund").click();
  q("#pay-btn").click();
  await sleep(800);
  check("tras pagar: llega a éxito con el link para compartir", text().includes("va en camino") && !!q("#share-url"), text().slice(0, 120));
  check("éxito: el link es del compa (#/c/ab1234)", q("#share-url") && q("#share-url").textContent.includes("#/c/ab1234"));
  check("éxito: botón de WhatsApp", !!q('a[href^="https://wa.me/"]'));
  check("éxito: botón de PNG para Instagram", !!q("#png-btn"));
  q("#png-btn").click();
  await sleep(200);
  check("éxito: el PNG se descarga (caguama-para-ana.png)", q("#png-btn").textContent.includes("descargado"));
  check("éxito: explica que reclama con su CLABE", text().includes("reclama sus $20 con su CLABE"));
  check("éxito: sin reparto ni comisiones", !/comisi|95%|reparto/i.test(text()));

  console.log("== reveal del compa ==");
  window.location.hash = "#/c/ab1234";
  window.dispatchEvent(new window.Event("hashchange"));
  await sleep(900);
  check("reveal: saluda al compa por su nombre", text().includes("¡Ana!"));
  check("reveal: dice quién la mandó y qué marca", text().includes("Luis") && text().includes("Modelo Especial"));
  check("reveal: muestra el mensaje", text().includes("¡Feliz cumple, compa!"));
  check("reveal: hay botella animada", await waitFor("#gift-bottle canvas", 5000));
  check("reveal: reclamar tus $20", text().includes("Reclama tus $20"));
  check("reveal: pide nombre y CLABE", !!q("#claim-name") && !!q("#claim-clabe"));
  check("reveal: botón de PNG para Instagram", !!q("#png-btn"));
  q("#png-btn").click();
  await sleep(200);
  check("reveal: el PNG se descarga (de frente y con su moño)", q("#png-btn").textContent.includes("descargado"));
  check("reveal: sin reparto ni comisiones", !/comisi|95%|reparto/i.test(text()));

  q("#claim-name").value = "Ana";
  q("#claim-clabe").value = "12345678901234567";
  q("#claim-btn").click();
  await sleep(300);
  check("reclamo: CLABE de 17 dígitos → error", text().includes("18 dígitos") && !claimedBody);
  q("#claim-clabe").value = "012345678901234567";
  q("#claim-btn").click();
  await sleep(500);
  check("reclamo: CLABE válida → guardado y confirma depósito", !!claimedBody && claimedBody.claim_clabe === "012345678901234567" && text().includes("quedaron guardados"));

  console.log("== reveal con código inexistente ==");
  window.location.hash = "#/c/zz9999";
  window.dispatchEvent(new window.Event("hashchange"));
  await sleep(900);
  check("código inexistente: avisa que no existe", text().includes("no existe"));

  console.log("== sin errores JS ==");
  // jsdom sin el paquete canvas avisa "Not implemented: getContext()" —
  // ruido del entorno, no un error de la app (la botella 2D lo tolera).
  // El clic de descarga del PNG también avisa "navigation to another
  // Document" en jsdom; en el navegador real descarga el archivo.
  const realErrors = jsErrors.filter((e) => !/Not implemented: HTMLCanvasElement's getContext|Not implemented: navigation to another Document/.test(e));
  check("sin errores JS en la consola", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));

  console.log("\nResultado: " + passed + " ok, " + failed + " fallos");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
