/* Caguama pa' mi compa — botella 2D (script clásico, siempre carga).
   Dibuja una CAGUAMA mexicana de 1 litro — cuerpo ancho, cuello
   corto, corcholata con estrías, banda en el cuello y moño — con
   vidrio ámbar (la mayoría), claro pajizo (Corona, Pacífico, Sol)
   o verde (Dos Equis Lager), y etiqueta propia por marca (colores y
   motivo de cada cerveza, NUNCA el logotipo oficial): nombre,
   "CAGUAMA" y "1 LITRO". Es el respaldo cuando no hay WebGL o el
   módulo 3D no cargó (también en las pruebas con jsdom), y es la
   que se usa para el PNG de Instagram (siempre de frente).
   Expone window.Caguama2D = { create(container, opts), renderPNG(opts, names) }.
   opts: { brand, bowColor }. Devuelve { update, popCap, dispose }. */
(function () {
  "use strict";

  function glassColor(brand) {
    if (!brand) return "#7a3c10";
    if (brand.glass === "verde") return "#1e4d1a";
    if (brand.glass === "clara") return "#e9e2c8"; // claro pajizo, nunca azul
    return "#7a3c10"; // ámbar
  }

  function fitFont(x, text, maxWidth, startSize, minSize, weight, family) {
    let size = startSize;
    x.font = weight + " " + size + "px " + family;
    while (size > minSize && x.measureText(text).width > maxWidth) {
      size -= 1;
      x.font = weight + " " + size + "px " + family;
    }
    return size;
  }

  /* Motivo propio por marca (formas simples, no el logotipo oficial). */
  function drawMotif(x, motif, cx, cy, s, color) {
    x.save();
    x.fillStyle = color;
    x.strokeStyle = color;
    x.lineWidth = 2;
    if (motif === "crown") {
      x.beginPath();
      x.moveTo(cx - s, cy + s * 0.6); x.lineTo(cx - s, cy - s * 0.2);
      x.lineTo(cx - s * 0.5, cy + s * 0.2); x.lineTo(cx, cy - s * 0.7);
      x.lineTo(cx + s * 0.5, cy + s * 0.2); x.lineTo(cx + s, cy - s * 0.2);
      x.lineTo(cx + s, cy + s * 0.6); x.closePath(); x.fill();
      x.fillRect(cx - s, cy + s * 0.6, s * 2, s * 0.25);
    } else if (motif === "star") {
      x.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.fill();
    } else if (motif === "sun") {
      x.beginPath(); x.arc(cx, cy, s * 0.55, 0, 7); x.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * s * 0.75, cy + Math.sin(a) * s * 0.75);
        x.lineTo(cx + Math.cos(a) * s * 1.15, cy + Math.sin(a) * s * 1.15);
        x.stroke();
      }
    } else if (motif === "anchor") {
      x.beginPath(); x.arc(cx, cy - s * 0.55, s * 0.28, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(cx, cy - s * 0.3); x.lineTo(cx, cy + s * 0.7); x.stroke();
      x.beginPath(); x.moveTo(cx - s * 0.55, cy - s * 0.05); x.lineTo(cx + s * 0.55, cy - s * 0.05); x.stroke();
      x.beginPath(); x.moveTo(cx - s * 0.7, cy + s * 0.15); x.quadraticCurveTo(cx - s * 0.7, cy + s * 0.8, cx, cy + s * 0.7);
      x.quadraticCurveTo(cx + s * 0.7, cy + s * 0.8, cx + s * 0.7, cy + s * 0.15); x.stroke();
    } else if (motif === "diamond") {
      x.beginPath();
      x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.7, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.7, cy);
      x.closePath(); x.stroke();
      x.beginPath(); x.arc(cx, cy, s * 0.25, 0, 7); x.fill();
    } else {
      // "v", "t", "xx", "cb": monograma en círculo.
      x.beginPath(); x.arc(cx, cy, s * 0.85, 0, 7); x.stroke();
      x.textAlign = "center"; x.textBaseline = "middle";
      x.font = "900 " + Math.round(s * 0.95) + "px Georgia, serif";
      x.fillText(motif === "cb" ? "CB" : motif.toUpperCase(), cx, cy + 1);
    }
    x.restore();
  }

  /* Dibuja la caguama en el espacio 300x380 sobre el ctx dado. */
  function drawBottle(x, brand, bow, pop) {
    if (!x) return; // jsdom sin canvas: no hay contexto 2D, no se dibuja.
    x.clearRect(0, 0, 300, 380);
    const glass = glassColor(brand);
    // Silueta de caguama 1L: cuerpo ancho, hombro redondo, cuello corto.
    x.fillStyle = glass;
    x.beginPath();
    x.moveTo(90, 350);
    x.lineTo(90, 185);
    x.quadraticCurveTo(90, 150, 112, 132);
    x.quadraticCurveTo(124, 122, 126, 112);
    x.lineTo(126, 74);
    x.lineTo(174, 74);
    x.lineTo(174, 112);
    x.quadraticCurveTo(176, 122, 188, 132);
    x.quadraticCurveTo(210, 150, 210, 185);
    x.lineTo(210, 350);
    x.quadraticCurveTo(210, 362, 198, 362);
    x.lineTo(102, 362);
    x.quadraticCurveTo(90, 362, 90, 350);
    x.fill();
    // Brillo del vidrio y burbujas.
    x.fillStyle = "rgba(255,255,255,0.22)";
    x.fillRect(98, 178, 9, 168);
    x.fillStyle = "rgba(255,255,255,0.35)";
    [[112, 320, 3], [186, 300, 2.5], [130, 250, 2], [178, 210, 3], [150, 340, 2.5], [196, 250, 2]].forEach(function (b) {
      x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
    });
    // Banda del cuello con el color de la marca.
    if (brand) {
      x.fillStyle = brand.accent;
      x.fillRect(126, 86, 48, 14);
    }
    // Etiqueta propia por marca.
    if (brand) {
      x.fillStyle = brand.labelBg; x.fillRect(94, 202, 112, 110);
      x.fillStyle = brand.accent; x.fillRect(94, 202, 112, 8); x.fillRect(94, 304, 112, 8);
      drawMotif(x, brand.motif || "star", 150, 230, 9, brand.labelText);
      x.fillStyle = brand.labelText; x.textAlign = "center"; x.textBaseline = "alphabetic";
      fitFont(x, brand.name.toUpperCase(), 100, 16, 10, "900", "Georgia, serif");
      x.fillText(brand.name.toUpperCase(), 150, 264);
      x.font = "700 11px Georgia, serif";
      x.fillText("CAGUAMA", 150, 282);
      x.font = "400 10px Georgia, serif";
      x.fillText("1 LITRO", 150, 298);
    }
    // Corcholata dorada con estrías.
    const capY = 38 - pop * 46;
    x.fillStyle = "#d4a017";
    x.beginPath();
    x.moveTo(122, capY + 30); x.lineTo(122, capY + 6);
    x.quadraticCurveTo(122, capY, 128, capY); x.lineTo(172, capY);
    x.quadraticCurveTo(178, capY, 178, capY + 6); x.lineTo(178, capY + 30);
    x.closePath(); x.fill();
    x.fillStyle = "rgba(120,70,0,0.55)";
    for (let rx = 128; rx <= 174; rx += 7) x.fillRect(rx, capY + 2, 2, 26);
    if (pop > 0) {
      x.fillStyle = "#fffdf2";
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.arc(150 + Math.cos(i * 0.8) * pop * 40, capY + 10 - pop * 20 + Math.sin(i) * 8, 4, 0, 7);
        x.fill();
      }
    }
    // Moño en el cuello.
    x.fillStyle = bow;
    x.beginPath(); x.moveTo(150, 122); x.lineTo(116, 102); x.lineTo(116, 138); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(150, 122); x.lineTo(184, 102); x.lineTo(184, 138); x.closePath(); x.fill();
    x.beginPath(); x.arc(150, 122, 9, 0, 7); x.fill();
    x.fillRect(142, 128, 5, 26); x.fillRect(153, 128, 5, 26);
  }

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
      drawBottle(canvas.getContext("2d"), brand, bow, pop);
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

  /* PNG cuadrado 1080x1080 para Instagram: la caguama tal como se
     diseñó, de frente y con su moño, fondo festivo con nieve y
     luces, y "De X para Y". Devuelve el canvas (sin descargar). */
  function renderPNG(opts, names) {
    const o = Object.assign({ brand: null, bowColor: "#d22630" }, opts || {});
    const n = Object.assign({ from: "", to: "" }, names || {});
    const canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 1080;
    const x = canvas.getContext("2d");
    if (!x) return canvas;
    const g = x.createRadialGradient(540, 420, 60, 540, 540, 760);
    g.addColorStop(0, "#fffdf2"); g.addColorStop(0.55, "#ffeec2"); g.addColorStop(1, "#f7d98a");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    // Guirnalda de luces arriba.
    const bulbColors = ["#ff5252", "#ffd23f", "#37d67a", "#4aa8ff"];
    for (let i = 0; i < 14; i++) {
      x.fillStyle = bulbColors[i % 4];
      x.beginPath(); x.arc(40 + i * 74, 52 + Math.sin(i * 0.9) * 10, 13, 0, 7); x.fill();
    }
    x.strokeStyle = "#1d4d2b"; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, 60);
    for (let i = 0; i <= 14; i++) x.lineTo(i * 77, 52 + Math.sin(i * 0.9) * 10);
    x.stroke();
    // Nieve.
    x.fillStyle = "rgba(255,255,255,0.9)";
    const snow = [[90, 180], [200, 320], [330, 150], [880, 200], [980, 350], [760, 120], [120, 700], [960, 700], [60, 480], [1020, 520], [420, 90], [640, 100]];
    snow.forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 7, 0, 7); x.fill(); });
    // La caguama, de frente, centrada.
    x.save();
    x.translate(210, 120);
    x.scale(2.2, 2.2);
    drawBottle(x, o.brand, o.bowColor, 0);
    x.restore();
    // Textos.
    x.fillStyle = "#3a1c00"; x.textAlign = "center";
    if (n.from && n.to) {
      x.font = "900 44px Georgia, serif";
      x.fillText("De " + n.from + " para " + n.to, 540, 1010);
    }
    x.fillStyle = "#8a5a00"; x.font = "700 28px Georgia, serif";
    x.fillText("Regálale una caguama a tu compa", 540, 1052);
    return canvas;
  }

  window.Caguama2D = { create: create, renderPNG: renderPNG };
})();
