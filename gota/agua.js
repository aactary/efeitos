// Água rasa cristalina em Canvas 2D (vista de cima, sem bibliotecas)
"use strict";

const params = new URLSearchParams(location.search);
const CAPTURA = params.get("captura") === "1";
if (params.get("pagina") === "1") document.body.classList.add("com-pagina");

const tela = document.getElementById("agua");
const ctx = tela.getContext("2d", { alpha: false });
const grade = document.createElement("canvas");
const gCtx = grade.getContext("2d", { alpha: false });
const ESCALA = 3, FREQ = 240, AMORT = 0.9974;
const SENO = Float32Array.from({ length: 1024 }, (_, k) =>
  Math.sin((k / 1024) * Math.PI * 2),
);
const sen = (a) => SENO[a & 1023];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
let larg = 0, alt = 0, w = 0, h = 0, passo = -1;
let atual, antes, prox, areia, img, p32;

// 1. Fundo: areia fina e pedrinhas lisas geradas com semente fixa
function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul((n ^ (n >>> 13)) >>> 0, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function gerarFundo() {
  const im = gCtx.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rel = (sen(x * 5 + y * 3) + sen(x * -3 + y * 6)) * 7;
      const gr = (hash(x, y) - 0.5) * 11 - (hash(x + 9, y + 3) > 0.97 ? 18 : 0);
      const o = (y * w + x) << 2;
      d[o] = 205 + rel + gr;
      d[o + 1] = 198 + rel + gr;
      d[o + 2] = 180 + rel * 0.85 + gr;
      d[o + 3] = 255;
    }
  }
  gCtx.putImageData(im, 0, 0);
  let sem = 1;
  const rng = () => hash(sem++, 884217);
  const cores = [
    [138, 151, 141], [112, 126, 121], [182, 173, 158],
    [152, 146, 134], [118, 114, 106], [96, 109, 110], [168, 161, 145],
  ];
  const menor = Math.min(w, h), pedras = [];
  for (let k = 0; k < 400 && pedras.length < 26; k++) {
    const px = (0.06 + rng() * 0.88) * w, py = (0.06 + rng() * 0.88) * h;
    const tam = rng() < 0.35 ? 0.032 + rng() * 0.022 : 0.013 + rng() * 0.017;
    const rx = menor * tam;
    const perto = (p) => Math.hypot(px - p.px, py - p.py) < (rx + p.rx) * 1.18;
    if (pedras.some(perto)) continue; // sem pedra em cima de pedra
    pedras.push({ px, py, rx });
    const ry = rx * (0.64 + rng() * 0.28), ang = rng() * 6.28;
    const [cr, cg, cb] = cores[Math.floor(rng() * cores.length)];
    const gr = gCtx.createRadialGradient(
      px - rx * 0.3, py - rx * 0.35, 1, px, py, rx * 1.15,
    );
    gr.addColorStop(0, `rgb(${cr + 26},${cg + 24},${cb + 20})`);
    gr.addColorStop(1, `rgb(${cr - 32},${cg - 30},${cb - 26})`);
    gCtx.fillStyle = "rgba(56,54,48,0.22)";
    gCtx.beginPath();
    gCtx.ellipse(px + rx * 0.24, py + rx * 0.28, rx, ry, ang, 0, 6.29);
    gCtx.fill();
    gCtx.fillStyle = gr;
    gCtx.beginPath();
    gCtx.ellipse(px, py, rx, ry, ang, 0, 6.29);
    gCtx.fill();
  }
  return new Uint8ClampedArray(gCtx.getImageData(0, 0, w, h).data);
}

// 2. Simulação: grade de números e equação de onda
function avancarOnda() {
  for (let y = 1; y < h - 1; y++) {
    const lin = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = lin + x;
      const orto =
        atual[i - 1] + atual[i + 1] +
        atual[i - w] + atual[i + w];
      const diag =
        atual[i - w - 1] + atual[i - w + 1] +
        atual[i + w - 1] + atual[i + w + 1];
      const lap = orto * 0.16 + diag * 0.04;
      const h2 = atual[i] * 1.2 + lap;
      prox[i] = (h2 - antes[i]) * AMORT;
    }
  }
  [antes, atual, prox] = [atual, prox, antes];
}

function simularAte(alvo) {
  if (alvo < passo || passo < 0) {
    for (const buf of [atual, antes, prox]) buf.fill(0);
    pingar(w * 0.22, h * 0.24, 11, 0.44);
    pingar(w * 0.8, h * 0.72, 11.5, 0.38);
    for (let p = 0; p < 360; p++) avancarOnda();
    passo = 0;
  }
  while (passo < alvo) {
    for (const g of GOTAS) {
      const pI = Math.round(g.tI * FREQ), pR = Math.round(g.tR * FREQ);
      if (passo === pI) pingar(g.fx * w, g.fy * h, g.r, g.f);
      if (passo === pI + 22) { // a cratera fecha e empurra o jato
        pingar(g.fx * w, g.fy * h, g.r * 0.85, -g.f * 0.52);
      }
      if (passo === pR) pingar(g.fx * w, g.fy * h, g.r * 0.74, g.f * 0.48);
    }
    avancarOnda();
    passo++;
  }
}

// 3. Gota: impacto, rebote e queda com sombra e lente
const GOTAS = [
  { fx: 0.5, fy: 0.41, tQ: 0.04, tI: 0.36, tR: 0.7, f: 2.8, r: 8.4, rT: 0.027 },
  { fx: 0.35, fy: 0.58, tQ: 2.66, tI: 3, tR: 3.35, f: 2.55, r: 7.8, rT: 0.025 },
  { fx: 0.65, fy: 0.33, tQ: 5.22, tI: 5.5, tR: 5.82, f: 1.9, r: 6.6, rT: 0.02 },
];

function pingar(cx, cy, raio, forca) {
  const rMax = Math.ceil(raio * 2.8), s2 = raio * raio, lim = rMax * rMax;
  const x0 = Math.max(2, Math.floor(cx - rMax));
  const x1 = Math.min(w - 3, Math.ceil(cx + rMax));
  const y0 = Math.max(2, Math.floor(cy - rMax));
  const y1 = Math.min(h - 3, Math.ceil(cy + rMax));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy, lin = y * w;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 > lim) continue;
      const u = d2 / s2;
      const perfil =
        (1 - u * 0.5) * Math.exp(-u);
      atual[lin + x] -= forca * perfil;
    }
  }
}

function circ(x, y, r, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.29);
  ctx.fill();
}

function desenharGota(cx, cy, rBase, z, op) {
  if (op <= 0.01) return;
  const sx = cx + z * 0.6, sy = cy + z * 0.68, rS = rBase * (1.08 + z * 0.011);
  const fS = (0.36 / (1 + z * 0.011)) * op, foco = (0.5 / (1 + z * 0.008)) * op;
  const grS = ctx.createRadialGradient(sx, sy, 0, sx, sy, rS);
  grS.addColorStop(0, `rgba(255,252,238,${foco.toFixed(3)})`);
  grS.addColorStop(0.46, `rgba(38,42,38,${fS.toFixed(3)})`);
  grS.addColorStop(1, "rgba(38,42,38,0)");
  circ(sx, sy, rS, grS);

  const raio = rBase * (1 + z * 0.0026);
  ctx.save();
  ctx.globalAlpha = op;
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, 6.29);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(-1.45, -1.45);
  ctx.drawImage(grade, 1, 1, w - 2, h - 2, -cx, -cy, larg, alt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const aro = ctx.createRadialGradient(cx, cy, raio * 0.78, cx, cy, raio);
  aro.addColorStop(0, "rgba(32,42,42,0)");
  aro.addColorStop(0.8, "rgba(28,38,38,0.42)");
  aro.addColorStop(1, "rgba(24,34,34,0.78)");
  circ(cx, cy, raio, aro);
  circ(cx - raio * 0.3, cy - raio * 0.34, raio * 0.14, "#FFFDF8");
  ctx.restore();
}

function desenharGotas(t) {
  const menor = Math.min(larg, alt);
  for (const g of GOTAS) {
    const cx = g.fx * larg, cy = g.fy * alt, rb = Math.max(10, menor * g.rT);
    if (t >= g.tQ && t < g.tI) {
      const u = (t - g.tQ) / (g.tI - g.tQ), z = menor * 0.2 * (1 - u * u);
      desenharGota(cx, cy, rb, z, Math.min(1, u / 0.16));
    }
    if (t >= g.tI + 0.08 && t < g.tR) {
      const u = (t - g.tI - 0.08) / (g.tR - g.tI - 0.08);
      const op = Math.min(1, u / 0.14) * Math.min(1, (1 - u) / 0.06);
      desenharGota(cx, cy, rb * 0.48, menor * 0.27 * u * (1 - u), op);
    }
  }
}

// 4. Luz: refração e cáustica viva
function renderizar(t) {
  const maxX = w - 2, maxY = h - 2;
  const f1 = (t * 78) | 0, f2 = (t * 61) | 0;
  const f3 = (t * 94) | 0, f4 = (t * 53) | 0;
  for (let y = 1; y < h - 1; y++) {
    const lin = y * w, linC = clamp(y - 4, 1, h - 3) * w;
    for (let x = 1; x < w - 1; x++) {
      const i = lin + x;
      const gx = (atual[i + 1] - atual[i - 1]) * 3.5;
      const gy = (atual[i + w] - atual[i - w]) * 3.5;
      const ic = linC + clamp(x - 4, 1, w - 3);
      const viz =
        atual[ic - 1] + atual[ic + 1] + atual[ic - w] + atual[ic + w];

      const wx = (x + sen(x * 4 + y * 3 + f4) * 26 +
        sen(x * -3 + y * 5 - f2) * 18 + gx * 12) | 0;
      const wy = (y + sen(x * 5 - y * 3 + f3) * 26 +
        sen(x * 3 + y * 4 + f1) * 18 + gy * 12) | 0;
      const sU = sen(wx * 11 + wy * 3 + f1) +
        sen(wx * -5 + wy * 10 + f2) + sen(wx * -7 - wy * 8 - f3);
      const sV = sen(wx * 15 - wy * 6 - f4) +
        sen(wx * 6 + wy * 14 + f2) + sen(wx * -11 - wy * 9 + f1);
      const cA = 1 - Math.min(1, Math.abs(sU) * 0.62);
      const cB = 1 - Math.min(1, Math.abs(sV) * 0.68);
      const fA = cA * cA * cA * cA, fB = cB * cB * cB * cB;
      const rede = fA * 0.34 + fB * 0.22 + fA * fB * 0.38;
      const sombra = -0.1 * (1 - Math.max(cA, cB));

      let nx = -gx * 0.85;
      let ny = -gy * 0.85;
      const d = Math.sqrt(nx * nx + ny * ny + 1);
      nx /= d;
      ny /= d;
      const sx = clamp(x - nx * 4.2, 0, maxX);
      const sy = clamp(y - ny * 4.2, 0, maxY);
      const curv = atual[ic] - viz * 0.25;
      const caust = curv * 8.4 + rede + sombra;

      const q = ((sy | 0) * w + (sx | 0)) << 2, nz = 1 / d;
      const c = clamp(caust, 0, 1), foco = c * 0.56 + c * c * 0.4;
      const esc = caust < 0 ? Math.max(0.64, 1 + caust * 0.54) : 1;
      const k = 1 - nz, fres = 0.02 + 0.98 * k * k * k * k * k;
      const dir = -(2 * nx * nz * 0.65 + 2 * ny * nz * 0.76);
      const ndh = nx * -0.262 + ny * -0.305 + nz * 0.915;
      const esp = ndh > 0.918
        ? Math.min(1, ((ndh - 0.918) / 0.082) ** 10 * 1.4) : 0;
      const luz = Math.min(1, Math.max(0, dir * (0.09 + fres * 1.2)) + esp);
      const sm = dir < 0 ? Math.max(0.78, 1 + dir * (0.09 + fres * 0.7)) : 1;
      const bR = areia[q] * 0.955, bG = areia[q + 1] * 0.978;
      const bB = areia[q + 2] * 0.972;
      const r = (bR + (255 - bR) * foco) * esc * sm;
      const g = (bG + (252 - bG) * foco * 0.96) * esc * sm;
      const b = (bB + (234 - bB) * foco * 0.84) * esc * sm;
      p32[i] = 0xff000000 |
        (clamp(b + (252 - b) * luz, 0, 255) << 16) |
        (clamp(g + (255 - g) * luz, 0, 255) << 8) |
        (clamp(r + (255 - r) * luz, 0, 255) | 0);
    }
  }
  gCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(grade, 1, 1, w - 2, h - 2, 0, 0, larg, alt);
}

// 5. Laço: tempo real, rastro do mouse e quadro(t)
function redimensionar() {
  const dpr = CAPTURA ? 1 : Math.min(devicePixelRatio || 1, 2);
  larg = tela.width = Math.max(300, Math.round(innerWidth * dpr));
  alt = tela.height = Math.max(300, Math.round(innerHeight * dpr));
  w = grade.width = Math.round(larg / ESCALA);
  h = grade.height = Math.round(alt / ESCALA);
  [atual, antes, prox] = [0, 1, 2].map(() => new Float32Array(w * h));
  areia = gerarFundo();
  img = gCtx.createImageData(w, h);
  p32 = new Uint32Array(img.data.buffer);
  passo = -1;
  simularAte(0);
}

function quadro(t) {
  simularAte(Math.max(0, Math.round(t * FREQ)));
  renderizar(t);
  desenharGotas(t);
}

window.quadro = quadro;
redimensionar();
quadro(0);
window.__pronto = true;

if (!CAPTURA) {
  let inicio = null, ciclo = 0, ult = null;
  const rastro = (e, f, r) => {
    const b = tela.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * w;
    const y = ((e.clientY - b.top) / b.height) * h;
    pingar(x, y, r, f);
  };
  addEventListener("pointermove", (e) => {
    if (ult && Math.hypot(e.clientX - ult.x, e.clientY - ult.y) < 10) return;
    ult = { x: e.clientX, y: e.clientY };
    rastro(e, 0.45, 4.8);
  });
  addEventListener("pointerdown", (e) => {
    if (!e.target?.closest?.(".cartao")) rastro(e, 2.3, 7.4);
  });
  document.getElementById("btn-gota")?.addEventListener("click", () =>
    pingar(w * 0.56, h * 0.62, 7.8, 2.6),
  );
  addEventListener("resize", () => (redimensionar(), inicio = null));
  const animar = (agora) => {
    if (inicio === null) inicio = agora;
    const tTotal = (agora - inicio) / 1000, tC = tTotal % 8;
    if (Math.floor(tTotal / 8) > ciclo) {
      ciclo = Math.floor(tTotal / 8);
      passo = 0;
    }
    simularAte(passo + clamp(Math.round(tC * FREQ) - passo, 1, 5));
    renderizar(tTotal);
    desenharGotas(tC);
    requestAnimationFrame(animar);
  };
  requestAnimationFrame(animar);
}
