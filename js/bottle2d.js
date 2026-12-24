/* Caguama pa' mi compa — botella 2D (script clásico, siempre carga).
   Dibuja una CAGUAMA mexicana real, según las fotos de referencia
   (Corona Familiar 940 ml y Modelo Especial 1 L): cuello LARGO
   (un tercio de la altura), hombro amplio y gradual, cuerpo recto,
   corcholata dorada con estrías, banda en el cuello y moño.
   Vidrio ámbar-marrón (Corona Familiar, Victoria, Tecate, Indio,
   Dos Equis Ámbar), claro con la cerveza dorada a la vista
   (Modelo, Pacífico, Sol, Carta Blanca) o verde (Dos Equis Lager).
   Etiqueta propia por marca (colores y motivo de cada cerveza,
   NUNCA el logotipo oficial): nombre, "CAGUAMA" y el contenido
   ("940 ml" la Corona Familiar, "1 LITRO" las demás).
   Es el respaldo cuando no hay WebGL o el módulo 3D no cargó
   (también en las pruebas con jsdom), y es la que se usa para el
   PNG de Instagram (siempre de frente).
   Expone window.Caguama2D = { create(container, opts), renderPNG(opts, names) }.
   opts: { brand, bowColor }. Devuelve { update, popCap, dispose }. */
(function () {
  "use strict";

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

  /* Silueta de caguama: cuello largo, hombro gradual, cuerpo recto.
     Coordenadas en el espacio 300x380. */
  function bottlePath(x) {
    x.beginPath();
    x.moveTo(96, 350);
    x.lineTo(96, 232);
    x.bezierCurveTo(96, 198, 110, 178, 127, 168);
    x.lineTo(127, 64);
    x.lineTo(173, 64);
    x.lineTo(173, 168);
    x.bezierCurveTo(190, 178, 204, 198, 204, 232);
    x.lineTo(204, 350);
    x.quadraticCurveTo(204, 362, 192, 362);
    x.lineTo(108, 362);
    x.quadraticCurveTo(96, 362, 96, 350);
    x.closePath();
  }

  /* Dibuja la caguama en el espacio 300x380 sobre el ctx dado.
     pop: 0 (cerrada) a 1 (destapada); capAlpha: 1 a 0 (la corcholata
     se desvanece al destapar, la botella queda abierta, no flotando). */
  function drawBottle(x, brand, bow, pop, capAlpha, foamAlpha) {
    if (!x) return; // jsdom sin canvas: no hay contexto 2D, no se dibuja.
    x.clearRect(0, 0, 300, 380);
    const glass = (brand && brand.glass) || "ambar";
    // Vidrio + cerveza: ámbar-marrón con brillo cálido, claro con la
    // cerveza dorada a la vista, verde oscuro.
    bottlePath(x);
    if (glass === "clara") {
      const g = x.createLinearGradient(0, 60, 0, 362);
      g.addColorStop(0, "#f2cd62"); g.addColorStop(0.6, "#e3a82e"); g.addColorStop(1, "#c8861a");
      x.fillStyle = g; x.fill();
      x.strokeStyle = "rgba(255,250,230,0.75)"; x.lineWidth = 2; x.stroke();
    } else if (glass === "verde") {
      x.fillStyle = "#1e4d1a"; x.fill();
      const glow = x.createRadialGradient(150, 290, 8, 150, 290, 62);
      glow.addColorStop(0, "rgba(140,210,90,0.30)"); glow.addColorStop(1, "rgba(140,210,90,0)");
      x.fillStyle = glow; x.fillRect(88, 228, 124, 124);
    } else {
      x.fillStyle = "#6e3410"; x.fill();
      const glow = x.createRadialGradient(150, 290, 8, 150, 290, 62);
      glow.addColorStop(0, "rgba(232,164,60,0.55)"); glow.addColorStop(1, "rgba(232,164,60,0)");
      x.fillStyle = glow; x.fillRect(88, 228, 124, 124);
    }
    // Brillo del vidrio y burbujas.
    x.fillStyle = "rgba(255,255,255,0.22)";
    x.fillRect(102, 240, 8, 110);
    x.fillStyle = "rgba(255,255,255,0.35)";
    [[116, 320, 3], [184, 300, 2.5], [134, 250, 2], [176, 250, 3], [150, 340, 2.5], [194, 290, 2]].forEach(function (b) {
      x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
    });
    // Banda del cuello con el color de la marca.
    if (brand) {
      x.fillStyle = brand.accent;
      x.fillRect(127, 80, 46, 16);
    }
    // Etiqueta propia por marca (cubre casi todo el cuerpo).
    if (brand) {
      x.fillStyle = brand.labelBg; x.fillRect(100, 238, 100, 112);
      x.fillStyle = brand.accent; x.fillRect(100, 238, 100, 7); x.fillRect(100, 343, 100, 7);
      drawMotif(x, brand.motif || "star", 150, 264, 9, brand.labelText);
      x.fillStyle = brand.labelText; x.textAlign = "center"; x.textBaseline = "alphabetic";
      fitFont(x, brand.name.toUpperCase(), 88, 16, 10, "900", "Georgia, serif");
      x.fillText(brand.name.toUpperCase(), 150, 292);
      x.font = "700 11px Georgia, serif";
      x.fillText("CAGUAMA", 150, 312);
      x.font = "400 10px Georgia, serif";
      x.fillText(brand.size || "1 LITRO", 150, 330);
    }
    // Espuma al destapar (en la boca, se desvanece).
    if (foamAlpha > 0) {
      x.fillStyle = "rgba(255,253,242," + foamAlpha + ")";
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.arc(150 + Math.cos(i * 0.8) * 16, 62 - Math.sin(i) * 6, 4, 0, 7);
        x.fill();
      }
    }
    // Corcholata dorada con estrías (se desvanece al destapar).
    if (capAlpha > 0) {
      const capY = 30 - pop * 40;
      x.save();
      x.globalAlpha = capAlpha;
      x.fillStyle = "#d4a017";
      x.beginPath();
      x.moveTo(126, capY + 28); x.lineTo(126, capY + 6);
      x.quadraticCurveTo(126, capY, 132, capY); x.lineTo(168, capY);
      x.quadraticCurveTo(174, capY, 174, capY + 6); x.lineTo(174, capY + 28);
      x.closePath(); x.fill();
      x.fillStyle = "rgba(120,70,0,0.55)";
      for (let rx = 132; rx <= 170; rx += 7) x.fillRect(rx, capY + 2, 2, 24);
      x.restore();
    }
    // Moño en la base del cuello.
    x.fillStyle = bow;
    x.beginPath(); x.moveTo(150, 174); x.lineTo(114, 154); x.lineTo(114, 192); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(150, 174); x.lineTo(186, 154); x.lineTo(186, 192); x.closePath(); x.fill();
    x.beginPath(); x.arc(150, 174, 9, 0, 7); x.fill();
    x.fillRect(142, 180, 5, 24); x.fillRect(153, 180, 5, 24);
  }

  function create(container, opts) {
    const o = Object.assign({ brand: null, bowColor: "#d22630" }, opts || {});
    const canvas = document.createElement("canvas");
    canvas.width = 300; canvas.height = 380;
    canvas.style.width = "100%"; canvas.style.height = "100%";
    container.appendChild(canvas);
    let brand = o.brand;
    let bow = o.bowColor;
    let pop = 0, capAlpha = 1, foamAlpha = 0, capGone = false;
    function draw() {
      drawBottle(canvas.getContext("2d"), brand, bow, pop, capGone ? 0 : capAlpha, foamAlpha);
    }
    draw();
    return {
      update: function (b, bowColor) { if (b) brand = b; if (bowColor) bow = bowColor; pop = 0; capAlpha = 1; foamAlpha = 0; capGone = false; draw(); },
      popCap: function () {
        // La corcholata salta y luego desaparece: la botella queda
        // abierta, no con la tapa flotando encima.
        let n = 0;
        const iv = setInterval(function () {
          pop = Math.min(1, pop + 0.2); foamAlpha = 0.9; draw();
          if (++n > 6) {
            clearInterval(iv);
            let f = 0;
            const iv2 = setInterval(function () {
              capAlpha = Math.max(0, 1 - f * 0.25); foamAlpha = Math.max(0, 0.9 - f * 0.25); draw();
              if (++f > 4) { clearInterval(iv2); capGone = true; foamAlpha = 0; draw(); }
            }, 100);
          }
        }, 90);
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
    drawBottle(x, o.brand, o.bowColor, 0, 1, 0);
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
