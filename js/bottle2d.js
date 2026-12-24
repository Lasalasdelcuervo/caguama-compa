/* Caguama pa' mi compa — botella 2D (script clásico, siempre carga).
   Dibuja una CAGUAMA mexicana real, según las fotos de referencia
   (Corona Familiar 940 ml y Modelo Especial 1 L): cuello LARGO
   (un tercio de la altura), hombro amplio y gradual, y DESPUÉS
   CUERPO RECTO (cilíndrico, casi la mitad de la altura) — no un
   cono hasta la base. Corcholata dorada con estrías, banda en el
   cuello y moño EN EL CUELLO (el hombro queda a la vista).
   Vidrio ámbar-marrón oscuro (Corona Familiar, Victoria, Tecate,
   Indio, Dos Equis Ámbar), claro con la cerveza dorada ADENTRO
   (Modelo, Pacífico, Sol, Carta Blanca) o verde (Dos Equis Lager).
   Etiqueta propia por marca (colores y motivo de cada cerveza,
   NUNCA el logotipo oficial): nombre en una o dos líneas como la
   etiqueta real ("CORONA / FAMILIAR", "MODELO / ESPECIAL"),
   "CAGUAMA" y el contenido ("940 ml" la Corona Familiar,
   "1 LITRO" las demás), bien arriba del borde inferior.
   Al destapar, la corcholata desaparece y queda la BOCA ABIERTA
   (elipse oscura en la punta del cuello).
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

  /* Silueta de caguama: CUELLO LARGO Y RECTO (y 58 a y 150), hombro
     gradual (y 150 a y 200) y CUERPO RECTO (cilíndrico, y 200 a
     y 356). Coordenadas en 300x380. */
  function bottlePath(x) {
    x.beginPath();
    x.moveTo(96, 356);
    x.lineTo(96, 200);
    x.bezierCurveTo(96, 182, 122, 168, 122, 150);
    x.lineTo(128, 58);
    x.lineTo(172, 58);
    x.lineTo(178, 150);
    x.bezierCurveTo(178, 168, 204, 182, 204, 200);
    x.lineTo(204, 356);
    x.quadraticCurveTo(204, 368, 192, 368);
    x.lineTo(108, 368);
    x.quadraticCurveTo(96, 368, 96, 356);
    x.closePath();
  }

  /* Nombre en una o dos líneas (como la etiqueta real) sin recortar.
     Devuelve la y de la última línea. */
  function drawName(x, name, cx, yTop, maxW) {
    const upper = name.toUpperCase();
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    x.font = "900 11px Georgia, serif";
    if (upper.indexOf(" ") > 0 && x.measureText(upper).width > maxW) {
      const words = upper.split(" ");
      const line1 = words.slice(0, -1).join(" ");
      const line2 = words[words.length - 1];
      fitFont(x, line1, maxW, 15, 9, "900", "Georgia, serif");
      x.fillText(line1, cx, yTop + 14);
      fitFont(x, line2, maxW, 15, 9, "900", "Georgia, serif");
      x.fillText(line2, cx, yTop + 32);
      return yTop + 32;
    }
    fitFont(x, upper, maxW, 15, 9, "900", "Georgia, serif");
    x.fillText(upper, cx, yTop + 16);
    return yTop + 16;
  }

  /* Dibuja la caguama en el espacio 300x380 sobre el ctx dado.
     pop: 0 (cerrada) a 1 (destapada); capAlpha: 1 a 0 (la corcholata
     se desvanece al destapar); capGone: la botella queda abierta
     con la boca a la vista, no con la tapa flotando. */
  function drawBottle(x, brand, bow, pop, capAlpha, foamAlpha, capGone) {
    if (!x) return; // jsdom sin canvas: no hay contexto 2D, no se dibuja.
    x.clearRect(0, 0, 300, 380);
    const glass = (brand && brand.glass) || "ambar";
    // Vidrio + cerveza. El vidrio claro lleva la cerveza ADENTRO
    // (inset, con borde pálido ancho y brillo) para que se lea el
    // líquido dorado dentro del vidrio y no una botella maciza.
    if (glass === "clara") {
      bottlePath(x);
      const glassG = x.createLinearGradient(0, 58, 0, 368);
      glassG.addColorStop(0, "rgba(255,252,240,0.9)");
      glassG.addColorStop(1, "rgba(240,220,170,0.7)");
      x.fillStyle = glassG; x.fill();
      x.strokeStyle = "rgba(255,255,255,0.95)"; x.lineWidth = 2; x.stroke();
      // La cerveza ADENTRO: con contorno propio y NIVEL visible
      // (llena hasta y 84, arriba queda el vidrio vacío).
      x.save();
      x.beginPath(); x.rect(0, 84, 300, 296); x.clip();
      x.translate(150, 210); x.scale(0.86, 0.94); x.translate(-150, -210);
      bottlePath(x);
      const liquidG = x.createRadialGradient(150, 300, 10, 150, 300, 130);
      liquidG.addColorStop(0, "#f7d774"); liquidG.addColorStop(0.7, "#e3a82e"); liquidG.addColorStop(1, "#c8861a");
      x.fillStyle = liquidG; x.fill();
      x.strokeStyle = "rgba(120,70,0,0.5)"; x.lineWidth = 1.5; x.stroke();
      x.restore();
      x.strokeStyle = "rgba(120,70,0,0.4)"; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(131, 84); x.lineTo(169, 84); x.stroke();
    } else if (glass === "verde") {
      bottlePath(x);
      x.fillStyle = "#1e4d1a"; x.fill();
      const glow = x.createRadialGradient(150, 300, 8, 150, 300, 45);
      glow.addColorStop(0, "rgba(140,210,90,0.30)"); glow.addColorStop(1, "rgba(140,210,90,0)");
      x.fillStyle = glow; x.fillRect(88, 258, 124, 104);
      x.strokeStyle = "rgba(200,255,180,0.35)"; x.lineWidth = 2; x.stroke();
    } else {
      // Ámbar-marrón oscuro, con apenas un brillo cálido al centro.
      bottlePath(x);
      x.fillStyle = "#5a2c08"; x.fill();
      const glow = x.createRadialGradient(150, 300, 8, 150, 300, 45);
      glow.addColorStop(0, "rgba(232,164,60,0.35)"); glow.addColorStop(1, "rgba(232,164,60,0)");
      x.fillStyle = glow; x.fillRect(88, 258, 124, 104);
      x.strokeStyle = "rgba(255,200,120,0.35)"; x.lineWidth = 2; x.stroke();
    }
    // Burbujas en el cuello y a los lados del hombro.
    x.fillStyle = "rgba(255,255,255,0.35)";
    [[138, 100, 2.5], [162, 130, 2], [140, 160, 2.5], [160, 90, 2], [108, 185, 2.5], [192, 185, 2.5]].forEach(function (b) {
      x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
    });
    // Banda del cuello con el color de la marca.
    if (brand) {
      x.fillStyle = brand.accent;
      x.fillRect(128, 66, 44, 14);
    }
    // Etiqueta propia por marca (cubre casi todo el cuerpo recto).
    if (brand) {
      x.fillStyle = brand.labelBg; x.fillRect(100, 208, 100, 152);
      x.fillStyle = brand.accent; x.fillRect(100, 208, 100, 6); x.fillRect(100, 354, 100, 6);
      drawMotif(x, brand.motif || "star", 150, 244, 9, brand.labelText);
      x.fillStyle = brand.labelText;
      const nameEnd = drawName(x, brand.name, 150, 266, 88);
      x.font = "700 11px Georgia, serif";
      x.fillText("CAGUAMA", 150, nameEnd + 18);
      x.font = "400 10px Georgia, serif";
      x.fillText(brand.size || "1 LITRO", 150, nameEnd + 36);
    }
    // Brillo de cristal sobre la etiqueta (la etiqueta es brillosa):
    // en el vidrio claro, franja ancha que muestra la cerveza dorada
    // adentro; en el ámbar/verde, franja fina.
    if (glass === "clara") {
      const hi = x.createLinearGradient(104, 0, 126, 0);
      hi.addColorStop(0, "rgba(255,255,255,0.55)"); hi.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = hi; x.fillRect(104, 210, 22, 140);
      x.fillStyle = "rgba(120,70,0,0.3)";
      x.fillRect(192, 210, 6, 140);
    } else {
      x.fillStyle = "rgba(255,255,255,0.22)";
      x.fillRect(104, 210, 8, 140);
    }
    // Boca abierta: elipse oscura en la punta del cuello.
    if (capGone) {
      x.fillStyle = "#2a1602";
      x.beginPath(); x.ellipse(150, 58, 20, 5, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "rgba(0,0,0,0.3)"; x.lineWidth = 1;
      x.beginPath(); x.ellipse(150, 58, 20, 5, 0, 0, Math.PI * 2); x.stroke();
    }
    // Espuma al destapar (en la boca, se desvanece).
    if (foamAlpha > 0) {
      x.fillStyle = "rgba(255,253,242," + foamAlpha + ")";
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.arc(150 + Math.cos(i * 0.8) * 16, 56 - Math.sin(i) * 6, 4, 0, 7);
        x.fill();
      }
    }
    // Corcholata dorada con estrías (se desvanece al destapar).
    if (capAlpha > 0) {
      const capY = 24 - pop * 40;
      x.save();
      x.globalAlpha = capAlpha;
      x.fillStyle = "#d4a017";
      x.beginPath();
      x.moveTo(128, capY + 28); x.lineTo(128, capY + 6);
      x.quadraticCurveTo(128, capY, 134, capY); x.lineTo(166, capY);
      x.quadraticCurveTo(172, capY, 172, capY + 6); x.lineTo(172, capY + 28);
      x.closePath(); x.fill();
      x.fillStyle = "rgba(120,70,0,0.55)";
      for (let rx = 134; rx <= 168; rx += 7) x.fillRect(rx, capY + 2, 2, 24);
      x.restore();
    }
    // Moño en el cuello (el hombro queda a la vista).
    x.fillStyle = bow;
    x.beginPath(); x.moveTo(150, 112); x.lineTo(116, 94); x.lineTo(116, 130); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(150, 112); x.lineTo(184, 94); x.lineTo(184, 130); x.closePath(); x.fill();
    x.beginPath(); x.arc(150, 112, 9, 0, 7); x.fill();
    x.fillRect(142, 118, 5, 22); x.fillRect(153, 118, 5, 22);
    // Montículo de nieve al pie (dibujado en el lienzo, no con CSS).
    x.fillStyle = "#fff";
    x.beginPath(); x.ellipse(150, 376, 100, 12, 0, 0, Math.PI * 2); x.fill();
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
      drawBottle(canvas.getContext("2d"), brand, bow, pop, capGone ? 0 : capAlpha, foamAlpha, capGone);
    }
    draw();
    return {
      update: function (b, bowColor) { if (b) brand = b; if (bowColor) bow = bowColor; pop = 0; capAlpha = 1; foamAlpha = 0; capGone = false; draw(); },
      popCap: function () {
        // La corcholata salta y luego desaparece: la botella queda
        // abierta, con la boca a la vista, no con la tapa flotando.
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
    drawBottle(x, o.brand, o.bowColor, 0, 1, 0, false);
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
