/* Caguama pa' mi compa — botella 2D (script clásico, siempre carga).
   Dibuja la botella — vidrio, etiqueta con la marca, corcholata y
   moño — en un canvas 2D. Es el respaldo cuando no hay WebGL o el
   módulo 3D no cargó (también en las pruebas con jsdom).
   Expone window.Caguama2D = { create(container, opts) }.
   opts: { brand, bowColor }. Devuelve { update, popCap, dispose }. */
(function () {
  "use strict";
  function create(container, opts) {
    const o = Object.assign({ brand: null, bowColor: "#d22630" }, opts || {});
    const canvas = document.createElement("canvas");
    canvas.width = 300; canvas.height = 380;
    canvas.style.width = "100%"; canvas.style.height = "100%";
    container.appendChild(canvas);
    let brand = o.brand;
    let bow = o.bowColor;
    let pop = 0;
    function draw() {
      const x = canvas.getContext("2d");
      if (!x) return; // jsdom sin canvas: no hay contexto 2D, no se dibuja.
      x.clearRect(0, 0, 300, 380);
      const glass = brand ? (brand.glass === "verde" ? "#2a5d24" : brand.glass === "ambar" ? "#8a4a16" : "#cfd8c8") : "#8a4a16";
      x.fillStyle = glass;
      x.beginPath();
      x.moveTo(95, 350); x.lineTo(95, 150);
      x.quadraticCurveTo(95, 105, 125, 88); x.lineTo(125, 62);
      x.lineTo(175, 62); x.lineTo(175, 88);
      x.quadraticCurveTo(205, 105, 205, 150); x.lineTo(205, 350);
      x.quadraticCurveTo(205, 362, 193, 362); x.lineTo(107, 362);
      x.quadraticCurveTo(95, 362, 95, 350);
      x.fill();
      if (brand) {
        x.fillStyle = brand.labelBg; x.fillRect(98, 190, 104, 110);
        x.fillStyle = brand.accent; x.fillRect(98, 190, 104, 8); x.fillRect(98, 292, 104, 8);
        x.fillStyle = brand.labelText; x.textAlign = "center";
        x.font = "900 15px Georgia, serif";
        x.fillText(brand.name.toUpperCase().slice(0, 14), 150, 235, 96);
        x.font = "700 11px Georgia, serif";
        x.fillText("CAGUAMA", 150, 258);
        x.font = "400 10px Georgia, serif";
        x.fillText("355 ml", 150, 276);
      }
      const capY = 30 - pop * 46;
      x.fillStyle = "#d4a017";
      x.fillRect(122, capY, 56, 30);
      if (pop > 0) {
        x.fillStyle = "#fffdf2";
        for (let i = 0; i < 8; i++) {
          x.beginPath();
          x.arc(150 + Math.cos(i * 0.8) * pop * 40, capY + 10 - pop * 20 + Math.sin(i) * 8, 4, 0, 7);
          x.fill();
        }
      }
      x.fillStyle = bow;
      x.beginPath(); x.moveTo(150, 78); x.lineTo(118, 58); x.lineTo(118, 92); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(150, 78); x.lineTo(182, 58); x.lineTo(182, 92); x.closePath(); x.fill();
      x.beginPath(); x.arc(150, 78, 9, 0, 7); x.fill();
      x.fillRect(142, 84, 5, 26); x.fillRect(153, 84, 5, 26);
    }
    draw();
    return {
      update: function (b, bowColor) { if (b) brand = b; if (bowColor) bow = bowColor; pop = 0; draw(); },
      popCap: function () {
        let n = 0;
        const iv = setInterval(function () { pop = Math.min(1, pop + 0.2); draw(); if (++n > 6) clearInterval(iv); }, 90);
      },
      dispose: function () { if (canvas.parentNode === container) container.removeChild(canvas); },
    };
  }
  window.Caguama2D = { create: create };
})();
