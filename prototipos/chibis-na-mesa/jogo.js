{
const $ = id => document.getElementById(id);
if (!window.THREE) { $('jogar').textContent = 'Não carregou. Recarregue a página'; throw new Error('three.js ausente'); }
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Regras ----------
const TOTAL = 27, DEGRAU = 0.4, PASSO = 0.6, BOLA_MIN = 8, VELA_MIN = 22;
const BOLO = { x: 46, z: -2 };

// Tudo em que se pisa. alt = altura do topo; muro = ninguém sobe.
const chao = [
  { r: [-15, 9, -9, 9], alt: 0 },                    // mesa
  { c: [18.5, 1, 4.1], alt: 0 },                     // banqueta
  { r: [31, 60, -11, 10], alt: 0 },                  // balcão
  { r: [-12, -7, -7, -3.5], alt: 1.15 },             // livro
  { r: [-5, -1, -8, -4.5], alt: 2.3 },               // pilha de livros
  { r: [0.4, 4.4, -8.2, -5], alt: 3.15 },            // caixa de cereal
  { c: [-1, 4, 2.6], alt: 0.14 },                    // prato
  { c: [-13.1, -1.3, 1.6], muro: 1 },                     // caneca
  { r: [4.4, 9, 4.3, 4.6], muro: 1 },                // régua
  { r: [4.4, 4.75, 4.6, 9], muro: 1, biscoito: 1 },  // biscoitos
  { r: [17.4, 20.2, -2.4, -0.6], alt: 1.6 },         // manteiga
  { r: [33, 38, -10, -7], alt: 3.95 },               // torradeira
  { c: [56, -4, 2], alt: 5.95 },                     // lata de chá
  { c: [52, 7, 1.4], muro: 1 },                      // açucareiro
  { c: [BOLO.x, BOLO.z, 6.2], alt: 0.75 },
  { c: [BOLO.x, BOLO.z, 5], alt: 5.5 },
  { c: [BOLO.x, BOLO.z, 2.9], alt: 9.4 },
  { c: [BOLO.x, BOLO.z, 0.35], muro: 1 }             // vela
];
const dentro = (p, x, z) => p.r ? x >= p.r[0] && x <= p.r[1] && z >= p.r[2] && z <= p.r[3]
  : (x - p.c[0]) ** 2 + (z - p.c[1]) ** 2 <= p.c[2] ** 2;
const H = (x, z) => {
  let h = -99;
  for (const p of chao) if (!p.fora && dentro(p, x, z)) h = Math.max(h, p.muro ? 99 : p.alt);
  return h;
};
// Dorminhocos, na ordem em que a seta do chão os indica.
const camas = [
  [-7, 1], [-3, -1.5], [-1, 4.4], [4, 0], [-13, 1.5], [-10, -5], [-8.4, -5.6], [-3.8, -6], [-2, -6.6], [2.4, -6.6],
  [7, 6.4], [7.8, 7.8],
  [16.4, 2.6], [20.6, 2.6], [18.8, -1.5],
  [34, -4], [35, 6], [43, 7.6], [56.5, 3.6], [35, -8.6], [36.6, -8.4], [55.4, -4], [56.8, -4.6], [49.6, -2]
];

// ---------- Cena ----------
const tela = $('c');
const R3 = new T.WebGLRenderer({ canvas: tela, antialias: true });
R3.setPixelRatio(Math.min(devicePixelRatio, 2));
R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFSoftShadowMap;
R3.toneMapping = T.ACESFilmicToneMapping; R3.toneMappingExposure = 1.12;
const cena = new T.Scene();
cena.background = new T.Color('#5f9fd8'); cena.fog = new T.Fog('#5f9fd8', 34, 95);
const cam = new T.PerspectiveCamera(42, 1, 0.1, 200);
cena.add(new T.HemisphereLight('#dcecff', '#c98a5a', 1.5));
const sol = new T.DirectionalLight('#fff0cf', 2.9);
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.03;
Object.assign(sol.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 });
cena.add(sol, sol.target);

const mat = (color, rough = 0.6, extra = {}) => new T.MeshStandardMaterial({ color, roughness: rough, ...extra });
const M = (geo, m, x = 0, y = 0, z = 0, pai = cena, sombra = true) => {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z);
  o.castShadow = sombra; o.receiveShadow = true; pai.add(o); return o;
};
const cx = (w, h, d) => new T.BoxGeometry(w, h, d);
const cil = (a, b, h, n = 48) => new T.CylinderGeometry(a, b, h, n);
const esf = (r, n = 24) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
const textura = (w, h, f, rx = 1, ry = 1) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry); t.anisotropy = 8; return t;
};
// Caixa com cantos arredondados, apoiada em y
const macia = (w, h, d, r, m, x, y, z, pai = cena) => {
  const s = new T.Shape(), a = w / 2 - r, b = d / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI);
  s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const k = Math.min(0.08, h / 4);
  const g = new T.ExtrudeGeometry(s, { depth: h - 2 * k, bevelSize: k, bevelThickness: k, bevelOffset: -k, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, k, 0);
  return M(g, m, x, y, z, pai);
};

// Parede de azulejo e janela
{
  const az = textura(256, 256, (g, w) => {
    g.fillStyle = '#f4f8fc'; g.fillRect(0, 0, w, w);
    g.strokeStyle = g.fillStyle = '#8db8e0'; g.lineWidth = 8;
    for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w]]) { g.beginPath(); g.arc(x, y, 84, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); }
    g.save(); g.translate(128, 128);
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, -32, 10, 27, 0, 0, 7); g.fill(); }
    g.restore(); g.fillStyle = '#ffc933'; g.beginPath(); g.arc(128, 128, 13, 0, 7); g.fill();
    g.strokeStyle = '#c4d6e6'; g.lineWidth = 4; g.strokeRect(0, 0, w, w);
  }, 26, 9.1);
  M(new T.PlaneGeometry(240, 84), new T.MeshStandardMaterial({ map: az, roughness: 0.35 }), 22, 6, -34, cena, false);
  M(new T.PlaneGeometry(260, 120), mat('#a5533a', 0.9), 22, -26, 10, cena, false).rotation.x = -Math.PI / 2;
}
// Mesa com toalha xadrez
{
  const xad = textura(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(216,50,47,.55)'; g.fillRect(0, 0, 64, 128); g.fillRect(0, 0, 128, 64);
  });
  const m = new T.MeshStandardMaterial({ map: xad, roughness: 0.95 }); xad.repeat.set(0.5, 0.5);
  macia(24.4, 1.4, 18.4, 0.5, m, -3, -1.4, 0);
  macia(23.6, 3, 17.6, 0.5, m, -3, -4.2, 0);
  for (const x of [-13, 7]) for (const z of [-7, 7]) M(cil(0.9, 0.6, 24), mat('#8a4b2b'), x, -15, z);
}
// Banqueta
M(cil(4.2, 4.2, 0.9, 64), mat('#1f9c8f', 0.4), 18.5, -0.45, 1);
M(new T.TorusGeometry(4.2, 0.16, 12, 64), mat('#e9edf0', 0.2, { metalness: 0.7 }), 18.5, -0.45, 1).rotation.x = Math.PI / 2;
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.8; M(cil(0.25, 0.25, 26), mat('#dfe5ea', 0.25, { metalness: 0.6 }), 18.5 + Math.cos(a) * 3, -13.8, 1 + Math.sin(a) * 3); }
// Balcão
macia(29.4, 1.2, 21.4, 0.4, mat('#ffd76a', 0.35), 45.5, -1.2, -0.5);
macia(28.4, 25, 20.4, 0.2, mat('#2f6fb5', 0.6), 45.5, -26.2, -0.5);
for (let i = 0; i < 4; i++) macia(6.4, 7, 0.4, 0.2, mat('#3f82c9', 0.6), 35 + i * 7, -9.2, 9.8);

// Livros
const livro = (w, h, d, cor, x, y, z, giro = 0) => {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = giro; cena.add(g);
  macia(w, 0.12, d, 0.08, mat(cor), 0, 0, 0, g); macia(w, 0.12, d, 0.08, mat(cor), 0, h - 0.12, 0, g);
  M(cx(w - 0.3, h - 0.2, d - 0.3), mat('#f6efdc', 0.95), 0.05, h / 2, 0, g);
  M(cx(0.12, h - 0.02, d), mat(cor), -w / 2 + 0.06, h / 2, 0, g);
  M(cx(w * 0.55, 0.02, 0.4), mat('#ffc933'), 0, h, 0, g, false); return g;
};
livro(5, 1.15, 3.5, '#d8322f', -9.5, 0, -5.25);
livro(4, 1.2, 3.5, '#1f9c8f', -3, 0, -6.25); livro(4, 1.1, 3.5, '#14284f', -3, 1.2, -6.25);
// Cereal deitado
{
  const t = textura(512, 410, (g, w, h) => {
    g.fillStyle = '#ff8a2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(256, 280, 190, 95, 0, 0, 7); g.fill();
    g.strokeStyle = '#ffc933'; g.lineWidth = 20;
    for (let i = 0; i < 13; i++) { g.beginPath(); g.arc(120 + (i * 67) % 280, 240 + (i * 37) % 85, 17, 0, 7); g.stroke(); }
    g.fillStyle = '#14284f'; g.font = '110px "Lilita One",sans-serif'; g.textAlign = 'center'; g.fillText('Rosquim', 256, 130);
  });
  const l = mat('#ff8a2b'), o = M(cx(4, 3.15, 3.2), [l, l, new T.MeshStandardMaterial({ map: t, roughness: 0.6 }), l, new T.MeshStandardMaterial({ map: t, roughness: 0.6 }), l], 2.4, 1.575, -6.6);
  o.receiveShadow = true;
}
// Prato e morango
M(cil(2.6, 1.9, 0.14, 64), mat('#f7fbff', 0.2), -1, 0.07, 4);
M(new T.TorusGeometry(2.45, 0.05, 8, 64), mat('#2f6fb5', 0.3), -1, 0.14, 4, cena, false).rotation.x = Math.PI / 2;
// Caneca
{
  const g = new T.Group(); g.position.set(-13.1, 0, -1.3); cena.add(g); const m = mat('#1f9c8f', 0.25);
  M(cil(1.55, 1.35, 3, 48), m, 0, 1.5, 0, g); M(new T.TorusGeometry(1.45, 0.12, 12, 48), m, 0, 3, 0, g).rotation.x = Math.PI / 2;
  M(cil(1.38, 1.38, 0.04), mat('#4a2412', 0.15), 0, 2.99, 0, g);
  M(new T.TorusGeometry(0.8, 0.2, 12, 32), m, -1.45, 1.6, 0.9, g).rotation.y = 0.55;
}
// Régua e biscoitos
{
  const t = textura(1024, 128, (g, w, h) => {
    g.fillStyle = '#ffc933'; g.fillRect(0, 0, w, h); g.fillStyle = '#14284f'; g.font = '42px "Lilita One",sans-serif';
    for (let i = 0; i < 40; i++) { g.fillRect(i * 26, 0, 4, i % 5 ? 28 : 52); if (i % 5 == 0) g.fillText(i / 5 + 1, i * 26 + 8, 96); }
  });
  M(cx(4.6, 1.1, 0.3), new T.MeshStandardMaterial({ map: t, roughness: 0.4 }), 6.7, 0.55, 4.45);
}
const biscoitos = [], mBis = mat('#d99a4e', 0.9), mCho = mat('#4a2412', 0.7);
for (let i = 0; i < 4; i++) {
  const g = new T.Group(); g.position.set(4.58, 0.62, 5.15 + i * 1.08); cena.add(g);
  M(cil(0.62, 0.62, 0.26, 28), mBis, 0, 0, 0, g).rotation.z = Math.PI / 2;
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) M(esf(0.09, 8), mCho, s * 0.13, Math.sin(k * 2.4) * 0.17 * Math.sqrt(k), Math.cos(k * 2.4) * 0.17 * Math.sqrt(k), g, false);
  g.userData.casa = g.position.clone(); biscoitos.push(g);
}
// Manteiga
macia(2.8, 1.55, 1.8, 0.12, mat('#ffe27a', 0.35), 18.8, 0.05, -1.5); macia(3.3, 0.06, 2.3, 0.2, mat('#fff', 0.2), 18.8, 0, -1.5);
// Torradeira
{
  const cr = mat('#e8433f', 0.2, { metalness: 0.15 });
  macia(5, 3.95, 3, 0.7, cr, 35.5, 0, -8.5);
  for (const z of [-9.1, -7.9]) M(cx(3.5, 0.03, 0.42), mat('#2a1512'), 35.5, 3.96, z, cena, false);
  M(cx(0.3, 0.5, 0.9), mat('#fff', 0.3), 38.1, 2.6, -8.5); M(cil(0.4, 0.4, 0.2, 24), mat('#fff', 0.3), 34, 1, -6.95).rotation.x = Math.PI / 2;
}
// Lata de chá
{
  const t = textura(1024, 512, (g, w, h) => {
    g.fillStyle = '#14284f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc933'; g.fillRect(0, 40, w, 14); g.fillRect(0, 458, w, 14);
    g.font = '190px "Lilita One",sans-serif'; g.textAlign = 'center'; g.fillText('Chá', w * 0.02 + 256, 320); g.fillText('Chá', 768, 320);
  });
  M(cil(2, 2, 5.6, 48), new T.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.2 }), 56, 2.8, -4).rotation.y = 1.5;
  M(cil(2.06, 2.06, 0.4, 48), mat('#ffc933', 0.3, { metalness: 0.3 }), 56, 5.75, -4);
}
// Açucareiro e cubos de açúcar
{
  const m = mat('#fff', 0.2); M(esf(1.4, 36), m, 52, 1.15, 7).scale.y = 0.85; M(esf(0.3, 16), mat('#d8322f', 0.3), 52, 2.55, 7);
  for (const [x, z, r] of [[49.6, 8.2, 0.3], [49.3, 7.2, 1], [48.9, 8.9, 0.7]]) macia(0.22, 0.22, 0.22, 0.03, mat('#fff', 0.9), x, 0, z).rotation.y = r;
}
// Bolo
const chama = new T.Group(), luzVela = new T.PointLight('#ffb84a', 0, 30, 1.4);
{
  const { x, z } = BOLO, rosa = mat('#ff9fb8', 0.55), massa = mat('#c9803f', 0.95), nata = mat('#fff7ef', 0.5);
  M(cil(6.2, 5.6, 0.5, 72), mat('#fff', 0.15), x, 0.5, z); M(cil(2.4, 3, 0.4, 48), mat('#fff', 0.15), x, 0.1, z);
  const camada = (r, y, h) => {
    M(cil(r, r, h * 0.38, 72), massa, x, y + h * 0.19, z); M(cil(r - 0.06, r - 0.06, h * 0.12, 72), mat('#d8322f', 0.4), x, y + h * 0.43, z);
    M(cil(r, r, h * 0.5, 72), rosa, x, y + h * 0.75, z);
    const n = Math.round(r * 5);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, l = 0.5 + (i * 7 % 5) * 0.22;
      M(new T.CapsuleGeometry(0.27, l, 4, 10), rosa, x + Math.cos(a) * (r - 0.1), y + h * 0.52 - l * 0.35, z + Math.sin(a) * (r - 0.1));
    }
  };
  camada(5, 0.75, 4.75); camada(2.9, 5.5, 3.9);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; M(esf(0.36, 14), nata, x + Math.cos(a) * 5.35, 0.95, z + Math.sin(a) * 5.35); }
  for (let i = 0; i < 7; i++) { const a = 0.35 + i / 7 * Math.PI * 2, o = M(esf(0.42, 16), mat('#d8322f', 0.35), x + Math.cos(a) * 2.45, 9.65, z + Math.sin(a) * 2.45); o.scale.y = 1.2; M(new T.ConeGeometry(0.25, 0.14, 6), mat('#3c9a3f'), o.position.x, 10.16, o.position.z); }
  const lst = textura(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2f6fb5'; g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(64, 64); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 64); g.lineTo(0, 64); g.fill(); }, 1, 8);
  M(cil(0.3, 0.3, 8.6, 24), new T.MeshStandardMaterial({ map: lst, roughness: 0.4 }), x, 13.7, z);
  M(cil(0.04, 0.04, 0.4, 8), mat('#222'), x, 18.2, z);
  const f = (r, c, e) => { const o = new T.Mesh(esf(r, 16), new T.MeshBasicMaterial({ color: c })); o.scale.y = e; chama.add(o); return o; };
  f(0.36, '#ff8a2b', 1.9); f(0.24, '#ffe27a', 1.8).position.set(0, -0.08, 0.16);
  chama.position.set(x, 18.9, z); chama.visible = false; cena.add(chama); luzVela.position.set(x, 19.2, z); cena.add(luzVela);
}
// Migalhas
for (let i = 0; i < 46; i++) {
  const x = -14 + (i * 7.37) % 72, z = -8 + (i * 5.13) % 16; if (H(x, z) !== 0) continue;
  M(new T.DodecahedronGeometry(0.05 + (i % 4) * 0.025), mBis, x, 0.05, z);
}

// ---------- Gato ----------
const gato = new T.Group(), olhos = [], orelhas = []; cena.add(gato);
const pelo = mat('#f08a35', 0.85), branco = mat('#fff4e6', 0.85);
const pata = new T.Group(), braco = M(new T.CapsuleGeometry(1.05, 1, 6, 18), pelo);
let chapeu;
{
  const listras = textura(512, 256, (g, w, h) => {
    g.fillStyle = '#f08a35'; g.fillRect(0, 0, w, h); g.fillStyle = '#c45a17';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(128 + (i - 2) * 17, 34 + Math.abs(i - 2) * 5, 5, 34 - Math.abs(i - 2) * 7, 0, 0, 7); g.fill(); }
    for (const s of [0, 256]) for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(s, 95 + i * 30, 48, 7, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(512, 120, 48, 7, 0, 0, 7); g.fill();
  });
  const cab = M(esf(4.6, 48), new T.MeshStandardMaterial({ map: listras, roughness: 0.85 }), 0, 0, 0, gato); cab.scale.set(1.18, 0.95, 0.92); cab.rotation.y = 0;
  M(esf(6.4, 32), pelo, 0, -9, -2, gato).scale.y = 1.3;
  for (const s of [-1, 1]) {
    const o = new T.Group(); o.position.set(s * 3.4, 3.5, -0.2); o.rotation.z = -s * 0.42; gato.add(o); orelhas.push(o);
    M(new T.ConeGeometry(1.7, 3, 28), pelo, 0, 0.6, 0, o).scale.z = 0.55; M(new T.ConeGeometry(1.05, 2, 24), mat('#ffb3a7', 0.8), 0, 0.45, 0.55, o, false).scale.z = 0.4;
    const e = new T.Group(); e.position.set(s * 1.85, 0.55, 3.65); gato.add(e);
    M(esf(1.05, 28), mat('#e9f07a', 0.12), 0, 0, 0, e, false).scale.z = 0.5;
    const p = M(esf(0.6, 20), mat('#101418', 0.08), 0, 0, 0.36, e, false); p.scale.set(0.45, 1.25, 0.4);
    const br = M(esf(0.15, 10), new T.MeshBasicMaterial({ color: '#fff' }), 0.24, 0.35, 0.62, e, false);
    olhos.push({ e, p, br });
    M(esf(1.25, 24), branco, s * 0.85, -1.45, 3.75, gato).scale.set(1, 0.78, 0.6);
    for (let i = -1; i < 2; i++) { const b = M(cil(0.025, 0.05, 4.4, 5), branco, s * 3.7, -1.3 - i * 0.4, 4.1, gato, false); b.rotation.z = Math.PI / 2 + s * i * 0.13; }
  }
  M(esf(0.42, 16), mat('#e8637a', 0.3), 0, -0.75, 4.55, gato).scale.set(1.25, 0.8, 0.6);
  chapeu = M(new T.ConeGeometry(1.5, 3.6, 32), mat('#1f9c8f', 0.5), 0.3, 6, 0, gato); M(esf(0.45, 14), mat('#ffc933'), 0, 1.9, 0, chapeu); chapeu.visible = false;
  M(esf(1.5, 28), branco, 0, 0, 0, pata).scale.set(1, 0.72, 1.1);
  for (let i = -1; i < 2; i++) M(esf(0.55, 16), branco, i * 0.8, -0.15, 1.2 - Math.abs(i) * 0.2, pata);
  cena.add(pata); pata.visible = braco.visible = false;
}
const sombraPata = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: '#14284f', transparent: true, opacity: 0, depthWrite: false }));
sombraPata.rotation.x = -Math.PI / 2; cena.add(sombraPata);

// ---------- Miúdos (peças instanciadas) ----------
const nos = [];
const lote = (geo, m, n) => { const i = new T.InstancedMesh(geo, m, n); i.castShadow = true; i.receiveShadow = true; i.frustumCulled = false; i.userData.k = 0; cena.add(i); return i; };
const br0 = () => mat('#fff', 0.7);
const mover = (g, x, y, z) => (g.translate(x, y, z), g);
const juntarGeo = gs => { // funde várias formas numa só, para desenhar cada cabelo de uma vez
  const out = new T.BufferGeometry(), ps = gs.map(g => g.index ? g.toNonIndexed() : g);
  for (const k of ['position', 'normal']) out.setAttribute(k, new T.Float32BufferAttribute(ps.flatMap(g => Array.from(g.attributes[k].array)), 3));
  return out;
};
const RC = 0.25; // raio da cabeça: metade da altura do corpo todo
const bolha = (r, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => { const g = new T.SphereGeometry(r, 14, 10); g.scale(sx, sy, sz); g.rotateZ(rz); return mover(g, x, y, z); };
const casco = () => bolha(0.262, 0, 0.04, -0.055);
const franja = (n, r, cai) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - 0.5) * 2.1; return bolha(r, Math.sin(a) * 0.215, 0.165 - Math.abs(a) * cai, Math.cos(a) * 0.19, 1, 1.35, 0.6, -a * 0.35); });
const cone = (r, h, x, y, z, rx, rz) => { const g = new T.ConeGeometry(r, h, 9); g.rotateX(rx); g.rotateZ(rz); return mover(g, x, y, z); };
const CABELOS = [
  ['Tigela', [casco(), ...franja(6, 0.075, 0.03)]],
  ['Maria-chiquinha', [casco(), ...franja(4, 0.085, 0.05), ...[-1, 1].flatMap(s => [bolha(0.06, s * 0.27, 0.13, -0.05), bolha(0.115, s * 0.36, 0.02, -0.06, 0.85, 1.5, 0.85, s * 0.35)])]],
  ['Espetado', [casco(), ...franja(5, 0.06, 0.02), ...[[0, 0.33, 0.02, 0.25, 0], [-0.15, 0.27, 0, 0.1, 0.6], [0.15, 0.27, 0, 0.1, -0.6], [0, 0.25, -0.2, -0.8, 0], [-0.24, 0.12, -0.08, -0.2, 1.3], [0.24, 0.12, -0.08, -0.2, -1.3], [-0.12, 0.08, -0.3, -1.6, 0.3], [0.12, 0.08, -0.3, -1.6, -0.3]].map(c => cone(0.105, 0.26, ...c))]],
  ['Coques', [casco(), ...franja(5, 0.075, 0.06), bolha(0.115, -0.17, 0.27, -0.04), bolha(0.115, 0.17, 0.27, -0.04)]],
  ['Black power', Array.from({ length: 34 }, (_, i) => { const y = 1 - i / 33 * 1.35, r = Math.sqrt(1 - y * y), a = i * 2.4, z = Math.sin(a) * r; return z > 0.35 && y < 0.62 ? null : bolha(0.12, Math.cos(a) * r * 0.27, 0.06 + y * 0.26, -0.05 + z * 0.24); }).filter(Boolean).concat(casco())],
  ['Comprido', [casco(), ...franja(5, 0.08, 0.05), bolha(0.23, 0, -0.13, -0.13, 1.12, 1.25, 0.6), ...[-1, 1].map(s => bolha(0.08, s * 0.235, -0.1, 0.02, 0.7, 2.1, 0.9))]]
];
// Rostos: 8 expressões num atlas, escolhidas por instância
const [NORMAL, PISCA, FELIZ, SUSTO, FORCA, TONTO, SONO, UAU] = [0, 1, 2, 3, 4, 5, 6, 7];
const atlas = textura(1024, 512, g => {
  g.lineCap = g.lineJoin = 'round';
  const tinta = '#2a1a22', linha = (pts, w = 11) => { g.lineWidth = w; g.strokeStyle = tinta; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };
  const arco = (x, y, r, a, b, w = 11) => { g.lineWidth = w; g.strokeStyle = tinta; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  const elip = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const grande = (x, s = 1) => {
    elip(x, 122, 31 * s, 43 * s, tinta); const gr = g.createLinearGradient(0, 110, 0, 165); gr.addColorStop(0, '#3a2430'); gr.addColorStop(1, '#b8683e');
    elip(x, 130, 24 * s, 33 * s, gr); elip(x - 9, 103, 12, 15, '#fff'); elip(x + 11, 144, 6, 7, '#fff');
  };
  for (let e = 0; e < 8; e++) {
    g.save(); g.beginPath(); g.rect((e % 4) * 256, (e >> 2) * 256, 256, 256); g.clip(); g.translate((e % 4) * 256, (e >> 2) * 256);
    for (const x of [36, 220]) elip(x, 176, 25, 14, 'rgba(240,80,90,.5)');
    const L2 = [72, 184];
    if (e === NORMAL) { L2.forEach(x => grande(x)); arco(128, 176, 14, 0.3, 2.84, 8); }
    if (e === PISCA) { L2.forEach(x => arco(x, 112, 27, 0.35, 2.8)); arco(128, 176, 14, 0.3, 2.84, 8); }
    if (e === FELIZ) { L2.forEach(x => arco(x, 145, 29, 3.5, 5.92, 12)); g.fillStyle = '#8e2431'; g.beginPath(); g.arc(128, 170, 25, 0, Math.PI); g.fill(); elip(128, 188, 13, 7, '#ff8d92'); }
    if (e === SUSTO) { L2.forEach(x => { elip(x, 120, 36, 42, tinta); elip(x, 120, 28, 34, '#fff'); elip(x, 122, 9, 11, tinta); }); g.lineWidth = 8; linha([[100, 190], [112, 180], [124, 190], [136, 180], [148, 190], [158, 182]], 8); elip(232, 70, 9, 14, '#8fd0ff'); }
    if (e === FORCA) { linha([[50, 98], [92, 120], [50, 142]], 12); linha([[206, 98], [164, 120], [206, 142]], 12); linha([[106, 184], [150, 184]], 13); }
    if (e === TONTO) { L2.forEach(x => { g.lineWidth = 7; g.strokeStyle = tinta; g.beginPath(); for (let a = 0; a < 17; a += 0.3) g.lineTo(x + Math.cos(a) * a * 1.9, 120 + Math.sin(a) * a * 1.9); g.stroke(); }); elip(128, 184, 15, 12, '#8e2431'); }
    if (e === SONO) { L2.forEach(x => arco(x, 112, 27, 0.35, 2.8)); elip(128, 182, 11, 13, '#8e2431'); elip(146, 200, 7, 11, '#a9dcff'); }
    if (e === UAU) { L2.forEach(x => { grande(x, 1.14); g.fillStyle = '#ffd84a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, r = i % 2 ? 10 : 23; g.lineTo(x + Math.cos(a) * r, 124 + Math.sin(a) * r); } g.fill(); }); elip(128, 184, 13, 16, '#8e2431'); }
    g.restore();
  }
});
atlas.generateMipmaps = false; atlas.minFilter = T.LinearFilter;
const geoRosto = new T.SphereGeometry(RC + 0.004, 24, 20, Math.PI / 2 - 1.02, 2.04, 0.75, 1.75);
const exprA = new T.InstancedBufferAttribute(new Float32Array(TOTAL), 1); geoRosto.setAttribute('expr', exprA);
const matRosto = new T.MeshStandardMaterial({ map: atlas, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
matRosto.onBeforeCompile = s => {
  s.vertexShader = 'attribute float expr;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + mod(expr, 4.0)) / 4.0, (uv.y + 1.0 - floor(expr / 4.0)) / 2.0);');
};
const L = {
  corpo: lote(new T.CylinderGeometry(0.075, 0.15, 0.2, 18), br0(), TOTAL),
  gola: lote(new T.TorusGeometry(0.075, 0.028, 8, 18).rotateX(Math.PI / 2), br0(), TOTAL),
  cabeca: lote(new T.SphereGeometry(RC, 28, 20), br0(), TOTAL),
  rosto: lote(geoRosto, matRosto, TOTAL),
  perna: lote(mover(new T.CapsuleGeometry(0.045, 0.05, 4, 10), 0, -0.045, 0), br0(), TOTAL * 2),
  sapato: lote(bolha(0.062, 0, -0.1, 0.022, 0.95, 0.65, 1.3), mat('#14284f', 0.5), TOTAL * 2),
  braco: lote(mover(new T.CapsuleGeometry(0.036, 0.1, 4, 10), 0, -0.07, 0), br0(), TOTAL * 2),
  mao: lote(bolha(0.045, 0, -0.145, 0), br0(), TOTAL * 2),
  dedal: lote(mover(cil(0.075, 0.115, 0.14, 20), 0, 0.07, 0), mat('#c9d2da', 0.3, { metalness: 0.6 }), TOTAL),
  tampa: lote(mover(cil(0.13, 0.15, 0.07, 14), 0, 0.03, 0), br0(), TOTAL)
};
L.rosto.castShadow = false; L.rosto.renderOrder = 2;
CABELOS.forEach(([, g], i) => L['cab' + i] = lote(juntarGeo(g), br0(), TOTAL));
const peca = (tipo, pai, x = 0, y = 0, z = 0, cor) => {
  const o = new T.Object3D(); o.position.set(x, y, z); pai.add(o); const l = L[tipo], k = l.userData.k++;
  o.pintar = c => { l.setColorAt(k, new T.Color(c)); l.instanceColor.needsUpdate = true; }; if (cor) o.pintar(cor); nos.push([l, k, o]); return o;
};
const ROUPAS = ['#d8322f', '#2f6fb5', '#ffc933', '#1f9c8f', '#ff8a2b', '#f07a9b', '#7a4fb0', '#f4f4f4'];
const PELES = ['#ffd9b8', '#8d5733', '#d99a66', '#63402a', '#ffe6d2', '#b9774a'];
const FIOS = ['#3a2219', '#17151d', '#c4662a', '#f2c14b', '#f58bb0', '#4c9fe0', '#7b52c0', '#e9edf2'];
const NOMES = ['Lili', 'Tico', 'Fubá', 'Nina', 'Pipoca', 'Zeca', 'Amora', 'Bento', 'Jujuba', 'Caju', 'Mel', 'Dudu', 'Pitanga', 'Théo', 'Canela', 'Gui', 'Paçoca', 'Iara', 'Tuca', 'Cacau', 'Lola', 'Nico', 'Goiaba', 'Rê', 'Quindim', 'Ravi', 'Bia'];
const criar = i => {
  const g = new T.Object3D(), c = new T.Object3D(); g.add(c); c.position.y = 0.13;
  const visual = { cabelo: i % 6, fio: (i * 3 + 2) % 8, roupa: i % 8, pele: i * 5 % 6 };
  const corpo = peca('corpo', c, 0, 0.08, 0), gola = peca('gola', c, 0, 0.17, 0, i % 2 ? '#fff' : '#ffc933');
  const cb = new T.Object3D(); cb.position.y = 0.385; c.add(cb);
  const cabeca = peca('cabeca', cb); peca('rosto', cb);
  const cabelos = CABELOS.map((_, k) => i && k !== visual.cabelo ? null : peca('cab' + k, cb));
  if (!i) { const t = peca('tampa', cb, 0.05, 0.3, -0.03, '#ffc933'); t.rotation.z = -0.18; }
  else if (i % 6 === 0 || i % 6 === 5) { const h = i % 4 < 2 ? 'dedal' : 'tampa', o = peca(h, cb, 0.07, 0.285, -0.03, h === 'tampa' ? ROUPAS[(i + 3) % 7] : null); o.rotation.z = -0.25; }
  const p = [-1, 1].map(s => peca('perna', c, s * 0.06, 0.0, 0)); p.forEach(o => peca('sapato', o));
  const b = [-1, 1].map(s => peca('braco', c, s * 0.085, 0.155, 0)), mao = b.map(o => peca('mao', o));
  const m = { i, g, c, cb, p, b, visual, pos: V(0, 0, 0), vy: 0, dir: 0, vis: 0, parado: 0, passo: i, vel: 0, est: 'segue', pose: 'anda', t: 0, tonto: 0, preso: 0, alegre: 0 };
  m.vestir = () => {
    const v = m.visual; cabelos.forEach((o, k) => { if (o) { o.scale.setScalar(k === v.cabelo ? 1 : 0.0001); o.pintar(FIOS[v.fio]); } });
    corpo.pintar(ROUPAS[v.roupa]); b.forEach(o => o.pintar(ROUPAS[v.roupa])); [cabeca, ...p, ...mao].forEach(o => o.pintar(PELES[v.pele]));
  };
  m.vestir(); g.scale.setScalar(i ? 0.94 + (i * 5 % 7) * 0.02 : 1.1); return m;
};
const mi = Array.from({ length: TOTAL }, (_, i) => criar(i)), lider = mi[0];
for (const k in L) L[k].count = L[k].userData.k;
// Criador do líder
const PARTES = { cabelo: CABELOS.length, fio: FIOS.length, roupa: ROUPAS.length, pele: PELES.length };
try { const v = JSON.parse(localStorage.getItem('miudos-lider') || 'null'); for (const k in PARTES) if (Number.isInteger(v?.[k])) lider.visual[k] = v[k] % PARTES[k]; } catch {}
const vestirLider = () => {
  lider.vestir(); const v = lider.visual; $('v-cabelo').textContent = CABELOS[v.cabelo][0];
  $('v-fio').style.background = FIOS[v.fio]; $('v-roupa').style.background = ROUPAS[v.roupa]; $('v-pele').style.background = PELES[v.pele];
};
const mudou = () => { vestirLider(); lider.alegre = 1.2; if (!calmo) lider.vy = 3, lider.pos.y += 0.02; try { localStorage.setItem('miudos-lider', JSON.stringify(lider.visual)); } catch {} ligarSom(); toque(hz(lider.visual.cabelo + 5), 0.15, 0.2); };
for (const k in PARTES) $('m-' + k).onclick = () => { lider.visual[k] = (lider.visual[k] + 1) % PARTES[k]; mudou(); };
$('sortear').onclick = () => { for (const k in PARTES) lider.visual[k] = Math.floor(Math.random() * PARTES[k]); mudou(); };
vestirLider();

const spr = (txt, cor) => {
  const t = textura(64, 64, g => { g.font = '52px "Lilita One",Nunito,sans-serif'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = '#14284f'; g.fillStyle = cor; g.strokeText(txt, 32, 48); g.fillText(txt, 32, 48); });
  return new T.SpriteMaterial({ map: t, depthTest: false, transparent: true });
};
const mZ = spr('z', '#fff'), mE = spr('✶', '#ffc933');
for (const m of mi) { m.z = new T.Sprite(mZ); m.z.visible = false; cena.add(m.z); }
// Prévia da torre/ponte e seta-guia
const previa = new T.InstancedMesh(esf(0.12, 10), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9 }), 40); previa.frustumCulled = false; previa.count = 0; cena.add(previa);
const setaG = new T.Shape([[0, 0.42], [0.3, -0.1], [0, 0.04], [-0.3, -0.1]].map(p => new T.Vector2(...p)));
const seta = new T.Mesh(new T.ShapeGeometry(setaG), new T.MeshBasicMaterial({ color: '#14284f', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); cena.add(seta);
// Farelos e confete
const NF = 160, far = new T.InstancedMesh(cx(0.14, 0.05, 0.14), mat('#fff', 0.8), NF), fs = Array.from({ length: NF }, () => ({ v: 0 })); far.frustumCulled = false; cena.add(far);
for (let i = 0; i < NF; i++) far.setColorAt(i, new T.Color('#fff'));
let fk = 0;
const soltar = (p, n, cores, forca = 3, esc = 1) => {
  for (let i = 0; i < n; i++) {
    const k = fk++ % NF, a = Math.random() * 7, f = forca * (0.4 + Math.random() * 0.6);
    fs[k] = { v: 1.6 + Math.random(), p: p.clone(), d: V(Math.cos(a) * f, f * (0.8 + Math.random()), Math.sin(a) * f), r: Math.random() * 6, e: esc * (0.6 + Math.random()) };
    far.setColorAt(k, new T.Color(cores[i % cores.length]));
  }
  far.instanceColor.needsUpdate = true;
};

// ---------- Som: a trilha ganha vozes conforme o bando cresce ----------
let ac = null, mudo = false, prox = 0, bat = 0, mestre;
const nota = (f, t, d, v, tipo = 'triangle', f2) => {
  if (!ac || mudo) return;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
  o.connect(g).connect(mestre); o.start(t); o.stop(t + d + 0.02);
};
const penta = [0, 2, 4, 7, 9], hz = n => 261.6 * 2 ** ((penta[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
const toque = (f, d = 0.15, v = 0.2, tipo, f2) => ac && nota(f, ac.currentTime, d, v, tipo, f2);
const ligarSom = () => {
  try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); mestre = ac.createGain(); mestre.gain.value = 0.5; mestre.connect(ac.destination); prox = ac.currentTime + 0.1; } ac.resume?.()?.catch?.(() => {}); } catch { ac = null; }
};
const trilha = n => {
  if (!ac || ac.state !== 'running') return;
  if (prox < ac.currentTime - 0.5) prox = ac.currentTime;
  while (prox < ac.currentTime + 0.15) {
    const b = bat++ % 32, c = [0, 3, 1, 4][b >> 3];
    if (b % 4 == 0) nota(hz(c - 5) / 2, prox, 0.35, 0.16);
    if (n > 5 && b % 2) nota(hz(c + b % 5), prox, 0.12, 0.05, 'square');
    if (n > 10 && [0, 3, 6].includes(b % 8)) nota(hz(c + 5 + b % 3), prox, 0.28, 0.08, 'sine');
    if (n > 16 && b % 8 == 4) nota(180, prox, 0.1, 0.18, 'sine', 60);
    if (n > 21 && b % 4 != 1) nota(hz(9 + (b * 3) % 5), prox, 0.1, 0.04);
    prox += 0.17;
  }
};

// ---------- Estado ----------
let fase = 'inicio', tempo = 0, bola = false, alvo = null, roteiro = 0, gatoT = 14, golpe = null, tremor = 0, fimT = 0, atordoado = 0, vx = 0, vz = 0, zoom = 1, avisoT = 0, dicas = {};
let bando = [];
const ballQ = new T.Quaternion(), camP = V(-10, 3, 10), camA = V(-10, 1, 0), tmp = V(0, 0, 0), qT = new T.Quaternion();
const contar = () => bando.filter(m => !m.tonto).length;
const avisar = (t, s = 3.5) => { $('aviso').textContent = t; $('aviso').classList.add('on'); avisoT = s; };
const dica = (k, t, s) => { if (!dicas[k]) { dicas[k] = 1; avisar(t, s); } };
const relogio = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const quebrar = (efeito = true) => {
  const p = chao.find(p => p.biscoito); if (p.fora) return; p.fora = 1;
  biscoitos.forEach(b => { if (efeito) soltar(b.position, 22, ['#d99a4e', '#c9803f', '#4a2412'], 4, 1.5); b.visible = false; });
  if (efeito) { toque(160, 0.25, 0.4, 'square', 50); tremor = 0.35; }
};
const montar = (salvo) => {
  bando = []; chao.forEach(p => delete p.fora); biscoitos.forEach(b => b.visible = true);
  mi.forEach((m, i) => {
    Object.assign(m, { vy: 0, est: 'segue', pose: 'anda', tonto: 0, preso: 0, vel: 0, roteiro: null }); m.g.rotation.set(0, 0, 0);
    if (i < 3) { m.pos.set(-10 + [0, -0.75, 0.8][i], 0, 2.6 - (i ? 0.55 : 0)); m.dir = 1.2; bando.push(m); }
    else { const [x, z] = camas[i - 3]; m.pos.set(x, H(x, z), z); m.est = 'dorme'; m.pose = 'dorme'; m.dir = i * 1.7; }
  });
  tempo = 0; bola = false; golpe = null; gatoT = 14; roteiro = 0; fimT = 0; atordoado = 0; vx = vz = 0; alvo = null; dicas = {};
  chama.visible = chapeu.visible = false; luzVela.intensity = 0;
  if (salvo?.c) {
    const [x, y, z] = salvo.p; if (salvo.b) quebrar(false);
    for (const i of salvo.c) { const m = mi[i]; if (!m) continue; if (!bando.includes(m)) bando.push(m); m.est = 'segue'; m.pose = 'anda'; m.pos.set(x, y, z); }
    tempo = salvo.t;
  }
};

// ---------- Movimento ----------
const andar = (m, dx, dz, margem) => {
  const y = m.pos.y + 0.32; let livre = false;
  const ok = (x, z) => { const h = H(x, z); return h > -50 && h <= y; };
  if (dx && ok(m.pos.x + dx + Math.sign(dx) * margem, m.pos.z)) { m.pos.x += dx; livre = true; }
  if (dz && ok(m.pos.x, m.pos.z + dz + Math.sign(dz) * margem)) { m.pos.z += dz; livre = true; }
  return livre;
};
const cair = (m, dt) => {
  const h = H(m.pos.x, m.pos.z); if (h < -50 || h > 50) return;
  if (m.pos.y > h + 0.01) { m.vy -= 22 * dt; m.pos.y = Math.max(h, m.pos.y + m.vy * dt); } else { m.pos.y = h; m.vy = 0; }
};
const giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const vaga = i => { const r = 0.42 * Math.sqrt(i + 0.6), a = i * 2.4; return [Math.cos(a) * r, Math.sin(a) * r]; };

// Olha em volta do líder e decide: parede vira torre, vão vira ponte.
const procurar = () => {
  const { x, y, z } = lider.pos, dv = Math.hypot(x - BOLO.x, z - BOLO.z);
  if (y > 9 && dv < 2.9) return { tipo: 'vela', n: VELA_MIN, base: V(BOLO.x + (x - BOLO.x) / (dv || 1) * 0.55, y, BOLO.z + (z - BOLO.z) / (dv || 1) * 0.55), sobe: VELA_MIN * DEGRAU };
  let melhor = null, nota0 = 1e9;
  for (let i = -5; i <= 5; i++) {
    const a = lider.dir + i * Math.PI / 12, dx = Math.sin(a), dz = Math.cos(a);
    for (let d = 0.2; d < 1.25; d += 0.1) {
      const h = H(x + dx * d, z + dz * d); let r = null;
      if (h > 50) break;
      if (h > y + 0.32) {
        const lx = x + dx * (d + 0.6), lz = z + dz * (d + 0.6); if (Math.abs(H(lx, lz) - h) > 0.02) break;
        r = { tipo: 'torre', dir: a, n: Math.ceil((h - y) / DEGRAU), sobe: h - y, base: V(x + dx * (d - 0.25), y, z + dz * (d - 0.25)), fim: V(lx, h, lz) };
      } else if (h < -50) {
        let e = d; while (e < 13 && H(x + dx * e, z + dz * e) < -50) e += 0.1;
        const lx = x + dx * (e + 0.6), lz = z + dz * (e + 0.6), hl = H(lx, lz); if (e >= 13 || hl < -50 || hl > y + 0.32) break;
        r = { tipo: 'ponte', n: Math.max(2, Math.ceil((e - d - 0.15) / PASSO)), base: V(x + dx * d, y, z + dz * d), ate: V(x + dx * e, hl, z + dz * e), fim: V(lx, hl, lz), a };
      }
      if (r) { const p = r.n + Math.abs(i) * 0.3; if (p < nota0) { nota0 = p; melhor = r; } break; }
    }
  }
  return melhor;
};
const lugarDe = (a, k) => {
  const t = a.tipo;
  if (t !== 'ponte') { const s = (k % 2 ? 1 : -1) * 0.19, w = a.dir || 0; return V(a.base.x + Math.cos(w) * s, a.base.y + k * DEGRAU, a.base.z - Math.sin(w) * s); }
  return a.base.clone().lerp(a.ate, (k + 0.5) / a.n);
};
const juntar = () => {
  if (fase !== 'jogo' || roteiro || bola || atordoado > 0) return;
  const a = alvo; if (!a) { avisar('Chegue perto de uma parede ou da beira da mesa', 2.2); toque(200, 0.1, 0.12); return; }
  const n = contar(); if (n < a.n) { avisar(`Faltam ${a.n - n} para ${a.tipo === 'ponte' ? 'a ponte' : 'a torre'}. Acorde mais amigos`); toque(170, 0.2, 0.15, 'square', 120); return; }
  const g = bando.filter(m => !m.tonto), corpo = [...g.slice(1, a.n), lider], resto = g.slice(a.n);
  if (a.tipo !== 'ponte') corpo.reverse(), corpo.push(corpo.shift()); // líder no topo
  const pronto = 0.35 + a.n * 0.045 + 0.35; let maior = 0;
  const vagas = [];
  for (let k = 0; vagas.length < g.length && k < 300; k++) {
    const [ox, oz] = vaga(k); if (a.fim && Math.abs(H(a.fim.x + ox, a.fim.z + oz) - a.fim.y) < 0.02) vagas.push(V(a.fim.x + ox, a.fim.y, a.fim.z + oz));
  }
  corpo.concat(resto).forEach((m, k) => {
    const fila = k < a.n, q = [[0, m.pos.clone(), 'pula']];
    if (fila) { const s = lugarDe(a, k), t = 0.3 + k * 0.045; q.push([t, s, a.tipo === 'ponte' ? 'deita' : 'pilha', 0.9]); q.push([pronto, s, 'anda']); }
    else q.push([pronto, m.pos.clone(), 'anda']);
    if (a.tipo !== 'vela') {
      const ord = m === lider ? 0 : a.tipo === 'ponte' ? k + 1 : fila ? a.n - k : k + 1, t = pronto + ord * 0.06;
      q.push([t, q[q.length - 1][1], 'anda']);
      const alto = a.tipo === 'ponte' ? 0.3 : 0, topo = a.tipo === 'ponte' ? a.base.clone() : V(a.base.x, a.base.y + a.sobe + 0.1, a.base.z);
      let u = t;
      if (a.tipo === 'ponte') { if (!fila || m === lider) { topo.y += alto; q.push([u += 0.2, topo, 'anda', 0.3]); } const f = a.ate.clone(); f.y += alto; q.push([u += 0.1 + q[q.length - 1][1].distanceTo(f) / 9, f, 'anda']); }
      else q.push([u += 0.12 + q[q.length - 1][1].distanceTo(topo) / 9, topo, 'pilha']);
      q.push([u += 0.25, m === lider ? a.fim.clone() : vagas[1 + k % Math.max(1, vagas.length - 1)] || a.fim.clone(), 'pula', 0.45]);
      maior = Math.max(maior, u);
    }
    m.est = 'roteiro'; m.roteiro = q; m.t = 0; m.k = k;
    if (fila) setTimeout(() => toque(hz(k), 0.12, 0.12), (0.3 + k * 0.045) * 1000);
  });
  roteiro = a.tipo === 'vela' ? 1e9 : maior + 0.02; roteiroA = a; roteiroT = 0; previa.count = 0;
  if (a.tipo === 'vela') { fase = 'final'; fimT = -pronto; $('acoes').hidden = true; }
};
let roteiroA = null, roteiroT = 0;
const alternarBola = () => {
  if (fase !== 'jogo' || roteiro || atordoado > 0) return;
  if (!bola && contar() < BOLA_MIN) { avisar(`A bola precisa de ${BOLA_MIN} chibis. Faltam ${BOLA_MIN - contar()}`); return; }
  bola = !bola; toque(bola ? 300 : 500, 0.18, 0.2, 'triangle', bola ? 600 : 250);
  if (!bola) espalhar();
};
const espalhar = () => bando.forEach((m, i) => {
  if (m === lider || m.tonto) return; const [ox, oz] = vaga(i), x = lider.pos.x + ox, z = lider.pos.z + oz, h = H(x, z);
  m.pos.set(...(h > -50 && h <= lider.pos.y + 0.32 ? [x, Math.max(h, lider.pos.y + 0.6), z] : [lider.pos.x, lider.pos.y + 0.6, lider.pos.z])); m.vy = 1; m.pose = 'anda';
});
const raioBola = () => 0.3 + 0.16 * Math.sqrt(contar());

// ---------- Entrada ----------
const tecla = {}, pino = { on: false, x: 0, y: 0, dx: 0, dy: 0 };
addEventListener('keydown', e => {
  if (fase === 'inicio' || $('fim').hidden === false) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; tecla[e.code] = 1;
  if (e.code === 'Space') juntar(); if (e.code.startsWith('Shift') || e.code === 'KeyB') alternarBola(); if (e.code === 'KeyM') $('som').click();
});
addEventListener('keyup', e => { delete tecla[e.code]; });
addEventListener('blur', () => { for (const k in tecla) delete tecla[k]; pino.on = false; });
tela.addEventListener('pointerdown', e => { if (pino.on) return; pino.on = true; pino.id = e.pointerId; pino.x = e.clientX; pino.y = e.clientY; pino.dx = pino.dy = 0; try { tela.setPointerCapture(e.pointerId); } catch {} });
tela.addEventListener('pointermove', e => { if (pino.on && e.pointerId === pino.id) { pino.dx = e.clientX - pino.x; pino.dy = e.clientY - pino.y; } });
for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, e => { if (e.pointerId === pino.id) pino.on = false; });
tela.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom + e.deltaY * 0.0008, 0.65, 1.6); }, { passive: false });
// pointerdown para que o toque com o segundo dedo funcione enquanto se anda; click cobre o teclado
const botao = (id, f) => { $(id).addEventListener('pointerdown', e => { e.preventDefault(); f(); }); $(id).addEventListener('click', e => { if (e.detail === 0) f(); }); $(id).addEventListener('keydown', e => e.stopPropagation()); };
botao('juntar', juntar); botao('bola', alternarBola);
$('som').onclick = () => { mudo = !mudo; $('som').textContent = mudo ? 'Som desligado' : 'Som ligado'; $('som').setAttribute('aria-pressed', !mudo); $('som').blur(); };
const comecar = () => { ligarSom(); fase = 'jogo'; $('inicio').hidden = $('fim').hidden = true; $('top').hidden = $('acoes').hidden = false; document.activeElement?.blur(); avisar('Siga a seta e encoste em quem está dormindo', 5); };
$('jogar').onclick = comecar; $('denovo').onclick = () => { montar(); comecar(); };
if (matchMedia('(pointer: coarse)').matches) { $('js').textContent = 'Toque'; document.querySelector('#bola small').textContent = 'Toque'; }

// ---------- Passo do jogo ----------
const passoLider = dt => {
  let ix = (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0), iz = (tecla.KeyS || tecla.ArrowDown ? 1 : 0) - (tecla.KeyW || tecla.ArrowUp ? 1 : 0);
  if (pino.on) { const l = Math.hypot(pino.dx, pino.dy); if (l > 10) { const f = Math.min(1, l / 60) / l; ix = pino.dx * f; iz = pino.dy * f; } }
  const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
  if (atordoado > 0) { atordoado -= dt; ix = iz = 0; }
  const v = bola ? 8.5 : 4.6, k = 1 - Math.exp(-dt * (bola ? 3 : 14)); vx += (ix * v - vx) * k; vz += (iz * v - vz) * k;
  const x0 = lider.pos.x, z0 = lider.pos.z, R = raioBola();
  if (bola) {
    const b = chao.find(p => p.biscoito), px = lider.pos.x + Math.sign(vx) * (R + 0.15);
    if (!b.fora && Math.hypot(vx, vz) > 2.5 && lider.pos.z > 4.4 && px > 4.3 && lider.pos.x < 4.8) { quebrar(); avisar('Biscoito quebrado!', 2); }
  }
  andar(lider, vx * dt, vz * dt, bola ? R : 0.2);
  const dx = lider.pos.x - x0, dz = lider.pos.z - z0; lider.vel = Math.hypot(dx, dz) / dt;
  if (bola && !Math.abs(dx)) vx *= -0.3; if (bola && !Math.abs(dz)) vz *= -0.3;
  if (l > 0.1) lider.dir = giro(lider.dir, Math.atan2(ix, iz), 1 - Math.exp(-dt * 14));
  cair(lider, dt);
  if (bola) { const d = Math.hypot(dx, dz); if (d > 1e-5) ballQ.premultiply(qT.setFromAxisAngle(tmp.set(dz / d, 0, -dx / d), d / (R + 0.25))); }
};
const passoSegue = (m, i, dt) => {
  const [ox, oz] = vaga(i), atras = 0.35 + 0.18 * Math.sqrt(bando.length), s = Math.sin(lider.dir), c = Math.cos(lider.dir);
  const dx = lider.pos.x - s * atras + ox - m.pos.x, dz = lider.pos.z - c * atras + oz - m.pos.z, d = Math.hypot(dx, dz);
  m.vel = 0;
  if (d > 0.12) {
    const v = Math.min(7.5, d * 4.5) * dt / d, x0 = m.pos.x, z0 = m.pos.z; andar(m, dx * v, dz * v, 0.12);
    m.vel = Math.hypot(m.pos.x - x0, m.pos.z - z0) / dt; if (m.vel > 0.3) m.dir = giro(m.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12));
  } else m.dir = giro(m.dir, lider.dir, dt * 3);
  const longe = Math.abs(m.pos.y - lider.pos.y) > 0.4 || Math.hypot(lider.pos.x - m.pos.x, lider.pos.z - m.pos.z) > 3.4;
  m.preso = longe && m.vel < 1 ? m.preso + dt : 0; cair(m, dt);
  if (m.preso > 0.7 && lider.vy === 0) { m.preso = 0; pular(m); }
};
const pular = m => { m.est = 'roteiro'; m.solo = true; m.t = 0; m.roteiro = [[0, m.pos.clone(), 'pula'], [0.55, lider.pos.clone(), 'pula', 1.4 + Math.max(0, lider.pos.y - m.pos.y) * 0.4]]; };
const passoRoteiro = (m, dt) => {
  m.t += dt; const q = m.roteiro; let k = 0; while (k < q.length - 1 && q[k + 1][0] <= m.t) k++;
  const a = q[k], b = q[k + 1]; m.vel = 0;
  if (!b) { m.pos.copy(a[1]); m.pose = a[2]; if (m.solo) { m.solo = false; m.est = 'segue'; m.pose = 'anda'; m.vy = 0; } else if (roteiroA?.tipo === 'vela') m.pose = m.k < VELA_MIN ? 'pilha' : 'festa'; return; }
  const u = clamp((m.t - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1), parado = a[1].distanceToSquared(b[1]) < 1e-4;
  m.pos.lerpVectors(a[1], b[1], u); m.pos.y += (b[3] || 0) * 4 * u * (1 - u);
  m.pose = parado ? a[2] === 'pula' ? 'anda' : a[2] : b[3] ? 'pula' : 'anda';
  if (!parado) { m.vel = 5; const dx = b[1].x - a[1].x, dz = b[1].z - a[1].z; if (Math.abs(dx) + Math.abs(dz) > 0.05) m.dir = Math.atan2(dx, dz); }
  if (parado && a[2] === 'deita') m.dir = roteiroA.a;
};
const acordar = m => {
  const volta = m.tonto > 0; m.tonto = 0; m.est = 'segue'; m.pose = 'anda'; m.vy = 4; m.pos.y += 0.05;
  if (volta) return;
  bando.push(m); bando.forEach(x => x.alegre = 1.1); m.alegre = 2.2; const n = bando.length; avisar(`${NOMES[m.i]} acordou!`, 1.6); toque(hz(n % 15), 0.3, 0.3); ac && nota(hz(n % 15 + 2), ac.currentTime + 0.09, 0.35, 0.25);
  soltar(tmp.copy(m.pos).setY(m.pos.y + 0.4), 8, ['#ffc933', '#fff', '#d8322f'], 2);
  if (n === BOLA_MIN) dica('bola', 'Com 8 já dá para virar bola. Os biscoitos em pé não vão resistir', 6);
  else if (n === 9) dica('ponte', 'Com 9 a ponte alcança a banqueta. Vá até a beira direita da mesa', 6);
  else if (n === 14) dica('ponte2', 'Com 14 vocês atravessam até o balcão do bolo', 6);
  else if (n === VELA_MIN) dica('vela', 'Já são 22: a torre alcança o pavio da vela!', 6);
  else if (n === TOTAL) dica('todos', 'Todos os 27 acordados!', 5);
};
const passoGato = dt => {
  const p = lider.pos; gato.position.x += (p.x * 0.96 + 0.8 - gato.position.x) * (1 - Math.exp(-dt * 1.4));
  const t = performance.now() / 1000, feliz = fase === 'final' && fimT > 1.2;
  gato.position.y = 3 + (calmo ? 0 : Math.sin(t * 0.9) * 0.2) + clamp(p.y * 0.55, 0, 6) + (golpe ? 0.7 : 0); gato.position.z = -19; gato.rotation.z = Math.sin(t * 0.5) * 0.04; gato.rotation.x = 0.16;
  const pisca = feliz ? 0.12 : t % 4.3 < 0.13 ? 0.08 : 1, dx = clamp((p.x - gato.position.x) * 0.12, -0.35, 0.35);
  olhos.forEach(o => { o.e.scale.y += (pisca - o.e.scale.y) * 0.4; o.p.position.x = dx; o.p.position.y = -0.25; const l = golpe ? 1.25 : 0.5; o.p.scale.x += (l - o.p.scale.x) * 0.12; });
  orelhas.forEach((o, i) => { o.rotation.x = golpe ? 0.25 : Math.sin(t * 1.3 + i * 2) > 0.96 ? 0.2 : 0; });
  if (fase === 'jogo' && !golpe && !roteiro && bando.length >= 7 && p.y < 3) {
    gatoT -= dt;
    if (gatoT <= 0) { golpe = { t: 0, x: clamp(p.x + vx * 0.5, -60, 60), z: p.z + vz * 0.5, y: p.y }; const h = H(golpe.x, golpe.z); if (h < -50 || h > 50) { golpe.x = p.x; golpe.z = p.z; } else golpe.y = h; dica('gato', 'O gato quer brincar! Saia de cima da sombra', 3.5); toque(420, 0.5, 0.16, 'sawtooth', 300); }
  }
  const on = !!golpe; pata.visible = braco.visible = on; if (!on) { sombraPata.material.opacity = 0; return; }
  const g = golpe; g.t += dt; const BATE = 1.35;
  const y = g.t < BATE - 0.16 ? 6.5 : g.t < BATE ? 6.5 - 5.6 * (g.t - BATE + 0.16) / 0.16 : g.t < BATE + 0.6 ? 0.9 : 0.9 + (g.t - BATE - 0.6) * 12;
  const ent = clamp(g.t / 0.7, 0, 1), sai = clamp((g.t - BATE - 0.6) / 0.5, 0, 1), f = ent * (1 - sai);
  pata.position.set(gato.position.x + 4 + (g.x - gato.position.x - 4) * f, g.y + y, -15 + (g.z + 15) * f);
  const o = tmp.set(gato.position.x + 4.5, 1, -18), m = o.clone().add(pata.position).multiplyScalar(0.5), d = pata.position.clone().sub(o), c = d.length();
  braco.position.copy(m); braco.scale.set(1, Math.max(0.1, (c + 0.4) / 3.1), 1); braco.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  sombraPata.position.set(g.x, g.y + 0.03, g.z); const e = 2.1 * clamp(g.t / 0.5, 0.2, 1); sombraPata.scale.set(e, e, 1); sombraPata.material.opacity = g.t < BATE + 0.6 ? 0.42 : 0;
  if (!g.bateu && g.t >= BATE) {
    g.bateu = true; tremor = 0.5; toque(110, 0.35, 0.6, 'sine', 35); soltar(V(g.x, g.y + 0.1, g.z), 14, ['#fff', '#d99a4e'], 3);
    if (fase === 'jogo' && !roteiro) {
      const perto = bando.filter(m => !m.tonto && m.est !== 'roteiro' && Math.hypot(m.pos.x - g.x, m.pos.z - g.z) < 1.9 && Math.abs(m.pos.y - g.y) < 1.5);
      if (perto.length) {
        if (bola) { bola = false; espalhar(); }
        if (perto.includes(lider)) atordoado = 0.7;
        const c = perto.filter(m => m !== lider).slice(0, 3); c.forEach(m => { m.tonto = 7; m.est = 'tonto'; m.pose = 'dorme'; m.pos.y = Math.max(m.pos.y, H(m.pos.x, m.pos.z)); });
        if (c.length) avisar(`${c.length} ${c.length > 1 ? 'ficaram tontos' : 'ficou tonto'}. Encoste para acordar`, 3);
      }
    }
  }
  if (g.t > BATE + 1.15) { golpe = null; gatoT = 11 + Math.random() * 7; }
};

const passo = dt => {
  if (fase === 'inicio') cair(lider, dt);
  if (fase === 'jogo') { tempo += dt; if (!roteiro) passoLider(dt); }
  if (roteiro) {
    roteiroT += dt;
    if (roteiroT >= roteiro) { roteiro = 0; roteiroA = null; vx = vz = 0; bando.forEach(m => { if (m.est === 'roteiro') { m.pos.copy(m.roteiro[m.roteiro.length - 1][1]); m.est = 'segue'; m.pose = 'anda'; m.vy = 0; m.solo = false; } }); }
  }
  const R = raioBola(); let k = 0; const n = contar();
  bando.forEach((m, i) => {
    if (m.est === 'roteiro' && !(bola && m.solo)) return passoRoteiro(m, dt);
    if (m.tonto > 0) { m.tonto -= dt; cair(m, dt); if (m.tonto <= 0) { m.tonto = 0.01; acordar(m); } return; }
    if (bola) { m.est = 'segue'; m.solo = false; m.pose = 'bola'; m.k = k++; return; }
    if (roteiro) return; m.pose = 'anda'; if (m !== lider) passoSegue(m, i, dt);
  });
  if (bola) for (const m of bando) if (!m.tonto && m !== lider) m.pos.copy(lider.pos);
  if (fase === 'jogo' && !roteiro) for (const m of mi) if (m.est === 'dorme' || (m.est === 'tonto' && m.tonto < 6)) {
    if (Math.hypot(m.pos.x - lider.pos.x, m.pos.z - lider.pos.z) < (bola ? R + 0.6 : 0.95) && Math.abs(m.pos.y - lider.pos.y) < 0.8) acordar(m);
  }
  passoGato(dt);
  if (fase === 'final') {
    const antes = fimT; fimT += dt;
    if (antes < 0.2 && fimT >= 0.2) { chama.visible = true; soltar(chama.position, 70, ['#ffc933', '#d8322f', '#2f6fb5', '#1f9c8f', '#ff9fb8'], 6, 1.6); [0, 2, 4, 5, 7, 9].forEach((h, i) => ac && nota(hz(h), ac.currentTime + i * 0.12, 0.5, 0.3)); }
    if (antes < 1.3 && fimT >= 1.3) { chapeu.visible = true; toque(95, 1.6, 0.25, 'sawtooth', 80); soltar(tmp.copy(gato.position).setY(gato.position.y + 5).setZ(-14), 40, ['#ffc933', '#d8322f', '#fff'], 5, 2); }
    luzVela.intensity = chama.visible ? 60 + (calmo ? 0 : Math.sin(tempo * 9 + fimT * 11) * 10) : 0;
    if (antes < 3.6 && fimT >= 3.6) encerrar();
  }
  if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').classList.remove('on');
};
const encerrar = () => {
  let rec = null; try { rec = +localStorage.getItem('miudos-recorde') || null; if (!rec || tempo < rec) localStorage.setItem('miudos-recorde', tempo); } catch {}
  const n = bando.length;
  $('placar').textContent = `Vela acesa em ${relogio(tempo)}, com ${n} de ${TOTAL} chibis. ` + (n < TOTAL ? `${TOTAL - n === 1 ? 'Um ainda dorme' : `${TOTAL - n} ainda dormem`} pela cozinha. ` : 'Ninguém ficou para trás. ') + (!rec ? 'Este é seu primeiro recorde.' : tempo < rec ? `Novo recorde! O anterior era ${relogio(rec)}.` : `Seu recorde é ${relogio(rec)}.`);
  $('fim').hidden = false; $('denovo').focus();
};

// ---------- Desenho ----------
const desenharMiudos = (t, dt) => {
  const R = raioBola(), n = contar();
  for (const m of mi) {
    const { g, c, p, b, cb } = m; m.parado = m.vel > 0.3 ? 0 : m.parado + dt; m.vis = giro(m.vis, m.pose === 'dorme' || m.pose === 'deita' ? m.dir : m.pose === 'pilha' || m.parado > 0.5 ? (m.i % 5 - 2) * 0.13 : m.dir, 1 - Math.exp(-dt * (m.parado > 0.5 ? 6 : 16))); let bal = 0, br = [0.5, 0.5], bx = [0, 0]; c.rotation.set(0, 0, 0); c.position.set(0, 0.13, 0); g.position.copy(m.pos); g.rotation.set(0, m.pose === 'deita' ? m.dir : m.vis, 0); cb.rotation.set(0, 0, 0);
    m.passo += dt * m.vel * 3.4;
    if (m.pose === 'anda') { const a = clamp(m.vel / 3, 0, 1); if (m.alegre > 0 && !calmo) { br = [2.5, 2.5]; c.position.y += Math.abs(Math.sin(m.alegre * 9)) * 0.12; } cb.rotation.z = calmo ? 0 : Math.sin(t * 1.6 + m.i * 2) * 0.07 * (1 - a) - Math.sin(m.passo) * 0.07 * a; bal = Math.sin(m.passo) * 0.9 * a; bx = [-bal, bal]; c.position.y += Math.abs(Math.cos(m.passo)) * 0.05 * a; c.rotation.z = Math.sin(m.passo) * 0.08 * a; if (!a && !calmo) c.scale.y = 1 + Math.sin(t * 2.5 + m.i) * 0.025; else c.scale.y = 1; }
    else if (m.pose === 'pula') { bal = 0.7; br = [2.4, 2.4]; }
    else if (m.pose === 'pilha') { br = [2.75, 2.75]; c.rotation.z = calmo ? 0 : Math.sin(t * 5 + m.i) * 0.05; }
    else if (m.pose === 'festa') { br = [2.6, 2.6]; c.position.y += Math.abs(Math.sin(t * 7 + m.i)) * 0.2; }
    else if (m.pose === 'deita') { c.rotation.x = Math.PI / 2; c.position.set(0, 0.02, -0.3); br = [2.9, 2.9]; }
    else if (m.pose === 'dorme') { c.rotation.x = -Math.PI / 2; c.position.set(0, 0.2, 0.2); cb.rotation.x = 0.25; c.scale.y = 1; br = [1.1, 0.5]; }
    else if (m.pose === 'bola') {
      const y = 1 - (m.k + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = m.k * 2.4; tmp.set(Math.cos(a) * r, y, Math.sin(a) * r);
      qT.setFromUnitVectors(V(0, 1, 0), tmp); g.quaternion.copy(ballQ).multiply(qT); tmp.applyQuaternion(ballQ).multiplyScalar(R * 0.62); g.position.copy(lider.pos).add(tmp); g.position.y += R + 0.3; br = [1.4, 1.4];
    }
    p[0].rotation.x = bal; p[1].rotation.x = -bal; m.alegre = Math.max(0, m.alegre - dt);
    [-1, 1].forEach((s, i) => { b[i].rotation.z = s * br[i]; b[i].rotation.x = bx[i]; });
    const medo = golpe && !golpe.bateu && Math.hypot(m.pos.x - golpe.x, m.pos.z - golpe.z) < 3.5;
    exprA.array[m.i] = m.tonto ? TONTO : m.pose === 'dorme' ? SONO : medo ? SUSTO : m.pose === 'pilha' || m.pose === 'deita' ? fase === 'final' && fimT > 0.2 ? FELIZ : FORCA : m.pose === 'festa' || m.pose === 'bola' ? FELIZ : m.alegre > 0 ? m.alegre > 1.4 ? UAU : FELIZ : m.pose === 'pula' ? UAU : (t + m.i * 0.7) % 3.7 < 0.13 ? PISCA : NORMAL;
    m.z.visible = m.pose === 'dorme';
    if (m.z.visible) { const u = (t * 0.6 + m.i * 0.37) % 1; m.z.material = m.tonto ? mE : mZ; m.z.position.set(m.pos.x + Math.sin(u * 5) * 0.1, m.pos.y + 0.75 + u * 0.5, m.pos.z); m.z.scale.setScalar(0.34 + 0.2 * Math.sin(u * Math.PI)); }
    g.updateMatrixWorld(true);
  }
  for (const [l, k, o] of nos) l.setMatrixAt(k, o.matrixWorld);
  for (const k in L) L[k].instanceMatrix.needsUpdate = true;
  exprA.needsUpdate = true;
};
const mx = new T.Matrix4(), eu = new T.Euler(), cSim = new T.Color('#ffc933'), cNao = new T.Color('#ffffff');
const desenharExtras = (t, dt) => {
  previa.count = 0; seta.visible = false;
  if (fase === 'jogo' && !roteiro) {
    alvo = bola ? null : procurar(); const n = contar(), j = $('juntar');
    if (alvo) {
      previa.count = Math.min(40, alvo.n);
      for (let k = 0; k < previa.count; k++) { const p = lugarDe(alvo, k); mx.makeTranslation(p.x, p.y + 0.2, p.z); previa.setMatrixAt(k, mx); previa.setColorAt(k, k < n ? cSim : cNao); }
      previa.instanceMatrix.needsUpdate = true; previa.instanceColor.needsUpdate = true;
      if (n >= alvo.n && alvo.tipo === 'torre') dica('torre', 'Vocês alcançam ali em cima! Aperte Juntar', 4);
    }
    const tit = !alvo ? 'Juntar' : alvo.tipo === 'ponte' ? 'Ponte' : alvo.tipo === 'vela' ? 'Acender' : 'Torre', sub = !alvo ? null : n >= alvo.n ? `Usa ${alvo.n}` : `Faltam ${alvo.n - n}`;
    if ($('jt').textContent !== tit) $('jt').textContent = tit; const s2 = sub || (matchMedia('(pointer: coarse)').matches ? 'Toque' : 'Espaço'); if ($('js').textContent !== s2) $('js').textContent = s2;
    j.className = alvo ? n >= alvo.n ? 'pode' : 'falta' : ''; $('bola').className = bola ? 'on' : '';
    const d = bando.length >= VELA_MIN && lider.pos.x > 30 && lider.pos.y > 5 ? null : mi.find(m => m.est === 'dorme'), dx = (d ? d.pos.x : BOLO.x) - lider.pos.x, dz = (d ? d.pos.z : BOLO.z) - lider.pos.z, l = Math.hypot(dx, dz);
    if (l > 1.4 && lider.vy === 0) { seta.visible = true; const r = (bola ? raioBola() + 0.7 : 0.85) + (calmo ? 0 : Math.sin(t * 5) * 0.06); seta.position.set(lider.pos.x + dx / l * r, lider.pos.y + 0.06, lider.pos.z + dz / l * r); seta.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz)); }
  }
  for (let i = 0; i < NF; i++) {
    const f = fs[i]; if (f.v > 0) { f.v -= dt; f.d.y -= 12 * dt; f.p.addScaledVector(f.d, dt); const h = H(f.p.x, f.p.z); if (h > -50 && h < 50 && f.p.y < h + 0.04) { f.p.y = h + 0.04; f.d.multiplyScalar(0.4); f.d.y = 0; } f.r += dt * 5; mx.makeRotationFromEuler(eu.set(f.r, f.r * 1.3, 0)); mx.scale(tmp.setScalar(f.e * clamp(f.v * 2, 0, 1))); mx.setPosition(f.p); } else mx.makeScale(0, 0, 0);
    far.setMatrixAt(i, mx);
  }
  far.instanceMatrix.needsUpdate = true;
  if (chama.visible) chama.scale.set(1, 1 + (calmo ? 0 : Math.sin(t * 13) * 0.08), 1);
  const nt = `${bando.length} de ${TOTAL}`; if ($('num').textContent !== nt) $('num').textContent = nt; const r = relogio(tempo); if ($('tempo').textContent !== r) $('tempo').textContent = r;
};
const camera = (t, dt, ja) => {
  const p = lider.pos, retrato = cam.aspect < 0.8 ? 1.25 : 1; let d = (8.2 + Math.sqrt(bando.length) * 0.6) * zoom * retrato, ax = p.x, ay = p.y + 1.5, az = p.z - 1.2, h = 0.56;
  if (fase === 'inicio') { const l = cam.aspect > 1; d = l ? 3.5 : 4.4; ax = p.x - (l ? 0.95 : 0); ay = l ? 0.55 : -0.62; az = p.z; h = l ? 0.2 : 0.4; }
  if (roteiro && roteiroA) { if (roteiroA.sobe) { d += roteiroA.sobe * 0.9; ay = roteiroA.base.y + roteiroA.sobe * 0.5 + 1; } else d += roteiroA.n * 0.25; }
  if (fase === 'final') { h = 0.22; d = 19 * retrato; ay = 14.2; ax = BOLO.x + (cam.aspect > 1 ? -2.5 : 0); az = BOLO.z; }
  const k = ja ? 1 : 1 - Math.exp(-dt * (fase === 'jogo' && !roteiro ? 5 : 2.6)); camA.lerp(tmp.set(ax, ay, az), k); camP.lerp(tmp.set(ax, ay + d * h, az + d), k);
  cam.position.copy(camP); if (tremor > 0) { tremor -= dt; if (!calmo) { cam.position.x += Math.sin(t * 70) * tremor * 0.3; cam.position.y += Math.cos(t * 83) * tremor * 0.3; } } cam.lookAt(camA);
  sol.position.set(camA.x - 13, camA.y + 26, camA.z + 15); sol.target.position.copy(camA);
};
const medir = () => { const w = innerWidth, h = innerHeight; R3.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
addEventListener('resize', medir); medir();

let ult = 0;
const quadro = ms => {
  requestAnimationFrame(quadro); const dt = Math.min(0.05, (ms - ult) / 1000 || 0.016); ult = ms; const t = ms / 1000;
  passo(dt); desenharMiudos(t, dt); desenharExtras(t, dt); camera(t, dt); if (fase !== 'inicio') trilha(bando.length); R3.render(cena, cam);
};
const iniciar = s => {
  montar(s); if (s?.c) { comecar(); avisar('Continuando de onde você estava', 3); } camera(0, 0, true);
  $('jogar').disabled = false; $('jogar').textContent = 'Jogar'; requestAnimationFrame(quadro);
};
const quente = window.claude?.hot;
quente?.snapshot?.(() => fase === 'jogo' ? { c: bando.map(m => m.i), p: roteiroA?.fim ? roteiroA.fim.toArray() : lider.pos.toArray(), t: tempo, b: !!chao.find(p => p.biscoito).fora } : {});
if (quente?.ready) quente.ready(iniciar); else iniciar(quente?.data ?? {});
// Gancho para os testes automáticos
window.jogo = { mi, H, camas, juntar, alternarBola, tecla, get lider() { return lider; }, get estado() { return { fase, n: bando.length, ativos: contar(), roteiro, alvo, bola, tempo, golpe: !!golpe }; }, simular(s) { for (let i = 0; i < s * 60; i++) { passo(1 / 60); } if (fase === 'jogo' && !roteiro) alvo = bola ? null : procurar(); }, pausaGato() { gatoT = 1e9; golpe = null; }, patada() { gatoT = 0; } };
}
