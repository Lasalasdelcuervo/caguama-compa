/* Caguama pa' mi compa — botella 3D (Three.js r160, vendored).
   La botella es geometría real: perfil de botella de cerveza con
   LatheGeometry (base, cuerpo, hombro, cuello), vidrio según la
   marca (clara / ámbar / verde), líquido ámbar dentro, etiqueta con
   el nombre de la marca (textura de canvas, diseño propio — NO el
   logotipo oficial de la cervecera), corcholata y un moño en 3D en el
   cuello con el color que elige el usuario.
   Animación: la botella flota suave, gira lento, suben burbujas
   dentro del vidrio; al abrirla (página del compa) la corcholata
   salta con un estallido de espuma.
   Three.js se carga con import dinámico ("three" por el importmap,
   o el CDN como respaldo); si no hay WebGL o no carga, cae al
   respaldo 2D de abajo para que la botella siempre se vea. */
let THREE_CACHE = null;
function withTimeout(p, ms) {
  return Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
}
async function loadThree() {
  if (THREE_CACHE) return THREE_CACHE;
  THREE_CACHE = (async () => {
    const local = await withTimeout(import("three").catch(() => null), 2000);
    if (local) return local;
    const cdn = await withTimeout(import("https://unpkg.com/three@0.160.0/build/three.module.js").catch(() => null), 3000);
    return cdn || null;
  })();
  return THREE_CACHE;
}

const GLASS = {
  clara: { color: 0xe9e2c8, opacity: 0.3 }, // claro: se ve la cerveza dorada
  ambar: { color: 0x5a2c08, opacity: 0.85 }, // marrón oscuro, apenas brilla
  verde: { color: 0x1e4d1a, opacity: 0.85 },
};

/* Motivo propio por marca (formas simples, no el logotipo oficial). */
function drawMotif3D(x, motif, cx, cy, s, color) {
  x.save();
  x.fillStyle = color; x.strokeStyle = color; x.lineWidth = 6;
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
    x.beginPath(); x.arc(cx, cy, s * 0.85, 0, 7); x.stroke();
    x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "900 " + Math.round(s * 0.95) + "px Georgia, serif";
    x.fillText(motif === "cb" ? "CB" : motif.toUpperCase(), cx, cy + 2);
  }
  x.restore();
}

function labelTexture(brand) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const x = c.getContext("2d");
  x.fillStyle = brand.labelBg; x.fillRect(0, 0, 512, 320);
  x.fillStyle = brand.accent; x.fillRect(0, 0, 512, 26); x.fillRect(0, 294, 512, 26);
  x.fillStyle = brand.labelText;
  drawMotif3D(x, brand.motif || "star", 256, 66, 26, brand.labelText);
  x.textAlign = "center"; x.textBaseline = "middle";
  const name = brand.name.toUpperCase();
  // Nombre en una o dos líneas, como la etiqueta real, sin recortar.
  let lines = [name];
  x.font = "900 40px Georgia, serif";
  if (name.indexOf(" ") > 0 && x.measureText(name).width > 460) {
    const words = name.split(" ");
    lines = [words.slice(0, -1).join(" "), words[words.length - 1]];
  }
  if (lines.length === 2) {
    let s1 = 56; x.font = "900 56px Georgia, serif";
    while (x.measureText(lines[0]).width > 460 && s1 > 34) { s1 -= 4; x.font = "900 " + s1 + "px Georgia, serif"; }
    x.fillText(lines[0], 256, 128);
    let s2 = 56; x.font = "900 56px Georgia, serif";
    while (x.measureText(lines[1]).width > 460 && s2 > 34) { s2 -= 4; x.font = "900 " + s2 + "px Georgia, serif"; }
    x.fillText(lines[1], 256, 182);
    x.font = "700 30px Georgia, serif";
    x.fillText("CAGUAMA · " + (brand.size || "1 LITRO"), 256, 226);
    x.font = "400 22px Georgia, serif";
    x.fillText(brand.sub || "CERVEZA", 256, 262);
  } else {
    let size = 64; x.font = "900 64px Georgia, serif";
    while (x.measureText(name).width > 460 && size > 34) { size -= 4; x.font = "900 " + size + "px Georgia, serif"; }
    x.fillText(name, 256, 150);
    x.font = "700 30px Georgia, serif";
    x.fillText("CAGUAMA · " + (brand.size || "1 LITRO"), 256, 212);
    x.font = "400 22px Georgia, serif";
    x.fillText(brand.sub || "CERVEZA", 256, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeBow(colorHex) {
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.05 });
  const bow = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), mat);
  bow.add(knot);
  const loopGeo = new THREE.TorusGeometry(0.17, 0.06, 12, 24);
  const l1 = new THREE.Mesh(loopGeo, mat);
  l1.position.set(-0.19, 0.03, 0); l1.rotation.set(0.15, 0.5, 0.9); l1.scale.set(1.35, 0.72, 0.6);
  const l2 = new THREE.Mesh(loopGeo, mat);
  l2.position.set(0.19, 0.03, 0); l2.rotation.set(0.15, -0.5, -0.9); l2.scale.set(1.35, 0.72, 0.6);
  bow.add(l1, l2);
  const tailGeo = new THREE.BoxGeometry(0.09, 0.34, 0.02);
  const t1 = new THREE.Mesh(tailGeo, mat);
  t1.position.set(-0.08, -0.22, 0.01); t1.rotation.z = 0.22;
  const t2 = new THREE.Mesh(tailGeo, mat);
  t2.position.set(0.09, -0.22, 0.01); t2.rotation.z = -0.22;
  bow.add(t1, t2);
  return { group: bow, material: mat };
}

export async function createBottleScene(container, opts) {
  const THREE = await loadThree();
  if (!THREE) return window.Caguama2D.create(container, opts);
  try {
    const probe = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl");
    if (!probe) throw new Error("sin WebGL");
  } catch (e) {
    return window.Caguama2D.create(container, opts);
  }
  const scene = new THREE.Scene();
  scene.background = null;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.7, 5.6);
  camera.lookAt(0, 1.35, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xfff2d0, 1.6);
  key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe3ff, 0.9);
  rim.position.set(-4, 3, -3); scene.add(rim);

  const bottle = new THREE.Group();
  scene.add(bottle);

  // Perfil de la caguama (radio, altura), según las fotos de
  // referencia: cuello LARGO (un tercio de la altura), hombro
  // amplio y gradual, cuerpo recto.
  const profile = [
    [0.0, 0.0], [0.4, 0.0], [0.47, 0.05], [0.48, 0.14], [0.48, 1.35],
    [0.45, 1.55], [0.36, 1.78], [0.25, 1.98], [0.19, 2.14], [0.19, 2.32],
    [0.19, 2.62], [0.21, 2.64], [0.21, 2.7], [0.0, 2.7],
  ].map((p) => new THREE.Vector2(p[0], p[1]));
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x5a2c08, transparent: true, opacity: 0.85,
    roughness: 0.08, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glassMat);
  bottle.add(glass);

  // Líquido ámbar dentro (un poco más chico que el vidrio).
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 1.3, 32),
    new THREE.MeshStandardMaterial({ color: 0xd88f1a, roughness: 0.25, transparent: true, opacity: 0.92 })
  );
  liquid.position.y = 0.7;
  bottle.add(liquid);

  // Etiqueta: cilindro parcial al frente del cuerpo, con la marca.
  const labelMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.495, 0.495, 0.95, 32, 1, true, -1.15, 2.3),
    labelMat
  );
  label.position.y = 0.85;
  bottle.add(label);

  // Corcholata dorada.
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.3, metalness: 0.7 });
  const cap = new THREE.Group();
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 24), capMat);
  capTop.position.y = 2.72;
  cap.add(capTop);
  bottle.add(cap);

  // Boca abierta: disco oscuro en la punta del cuello, oculto hasta destapar.
  const mouth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24),
    new THREE.MeshStandardMaterial({ color: 0x1a0d02, roughness: 1 })
  );
  mouth.position.y = 2.70;
  mouth.visible = false;
  bottle.add(mouth);

  // Moño en la base del cuello (color elegido por el usuario).
  const bow = makeBow(o.bowColor);
  bow.group.position.set(0, 2.0, 0.21);
  bow.group.rotation.x = -0.15;
  bottle.add(bow.group);

  // Burbujas subiendo dentro del vidrio.
  const bubbles = [];
  const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xfff6c9, roughness: 0.1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 34; i++) {
    const r = 0.018 + Math.random() * 0.028;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), bubbleMat);
    b.position.set((Math.random() - 0.5) * 0.9, 0.15 + Math.random() * 1.6, (Math.random() - 0.5) * 0.9);
    b.userData.speed = 0.25 + Math.random() * 0.45;
    bottle.add(b);
    bubbles.push(b);
  }

  // Estallido de espuma (solo al abrir).
  const foam = [];
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xfffdf2, roughness: 0.9, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 22; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.03 + Math.random() * 0.05, 8, 8), foamMat.clone());
    f.visible = false;
    scene.add(f);
    foam.push(f);
  }

  let popped = false;
  let popT = 0;
  let raf = 0;
  let dead = false;

  function resize() {
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 380;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const onResize = () => resize();
  window.addEventListener("resize", onResize);

  function applyBrand(brand) {
    const g = GLASS[brand.glass] || GLASS.ambar;
    glassMat.color.setHex(g.color);
    glassMat.opacity = g.opacity;
    if (labelMat.map) labelMat.map.dispose();
    labelMat.map = labelTexture(brand);
    labelMat.needsUpdate = true;
    capMat.color.setHex(brand.glass === "verde" ? 0xc8102e : 0xd4a017);
  }
  function applyBowColor(hex) {
    bow.material.color.setHex(hex);
  }
  if (o.brand) applyBrand(o.brand);

  const clock = new THREE.Clock();
  function tick() {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    bottle.position.y = Math.sin(t * 1.1) * 0.07;
    if (o.autoRotate) bottle.rotation.y = t * 0.45;
    for (const b of bubbles) {
      b.position.y += b.userData.speed * 0.016;
      if (b.position.y > 1.3) b.position.y = 0.15;
    }
    if (popped) {
      popT += 0.016;
      cap.position.y = Math.min(popT * popT * 3.2, 2.4);
      cap.rotation.z = popT * 4;
      capTop.material.transparent = true;
      capTop.material.opacity = Math.max(0, 1 - popT * 0.55);
      if (popT < 0.05) mouth.visible = true; // la boca queda abierta a la vista
      foam.forEach((f, i) => {
        if (popT < 0.05) {
          f.visible = true;
          const a = (i / foam.length) * Math.PI * 2;
          f.userData.vx = Math.cos(a) * (0.8 + Math.random());
          f.userData.vz = Math.sin(a) * (0.8 + Math.random());
          f.userData.vy = 1.6 + Math.random() * 1.4;
          f.position.set(0, 2.78, 0);
          f.material.opacity = 0.95;
        }
        f.position.x += (f.userData.vx || 0) * 0.016;
        f.position.z += (f.userData.vz || 0) * 0.016;
        f.position.y += (f.userData.vy || 0) * 0.016;
        f.userData.vy = (f.userData.vy || 0) - 0.09;
        f.material.opacity = Math.max(0, (f.material.opacity || 0) - 0.012);
        if (f.material.opacity <= 0) f.visible = false;
      });
      if (popT > 2.2) popped = false;
    }
    renderer.render(scene, camera);
  }
  tick();

  return {
    update(brand, bowColor) {
      if (brand) applyBrand(brand);
      if (bowColor) applyBowColor(bowColor);
    },
    popCap() { if (!popped) { popped = true; popT = 0; } },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}

window.Caguama3D = { createBottleScene };
