{
const T = THREE, $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, tela = $('c');

// ---------- Regras: a FORMA vem do seu herói, o EFEITO vem do golpe absorvido ----------
const FORMAS = {
  brasa: { nome: 'Corte', txt: 'Corte largo à frente, bom contra grupos.', alcance: 1.5, dano: 16, vel: 4.3 },
  vulto: { nome: 'Investida', fem: 1, txt: 'Atravessa os inimigos e sai do outro lado.', alcance: 2.6, dano: 15, vel: 4.9 },
  aurora: { nome: 'Muralha', fem: 1, txt: 'Onda de luz que empurra para fora da arena.', alcance: 2.7, dano: 13, vel: 3.9 },
  lumi: { nome: 'Orbe', txt: 'Magia que persegue o alvo.', alcance: 5, dano: 15, vel: 4 },
  iris: { nome: 'Flecha', fem: 1, txt: 'Tiro rápido que atravessa todos na linha.', alcance: 6, dano: 14, vel: 4.4 },
  bigorna: { nome: 'Martelada', fem: 1, txt: 'Tremor que acerta tudo em volta.', alcance: 1.7, dano: 20, vel: 3.7 }
};
const EFEITOS = {
  brasa: { m: 'flamejante', f: 'flamejante', cor: '#ff7a2e', txt: 'queima e deixa fogo no chão' },
  vulto: { m: 'sombrio', f: 'sombria', cor: '#a94dff', txt: 'rouba vida e golpeia duas vezes' },
  aurora: { m: 'radiante', f: 'radiante', cor: '#ffe07a', txt: 'atordoa e cria um escudo' },
  lumi: { m: 'estelar', f: 'estelar', cor: '#ff6fe0', txt: 'solta três estrelas teleguiadas' },
  iris: { m: 'veloz', f: 'veloz', cor: '#8ff05a', txt: 'vai longe e arremessa o alvo' },
  bigorna: { m: 'sísmico', f: 'sísmica', cor: '#ffb43a', txt: 'causa um terremoto no impacto' }
};
const nomeFusao = (a, b) => `${FORMAS[a].nome} ${EFEITOS[b][FORMAS[a].fem ? 'f' : 'm']}`;
const RAIO = 5.6, RODADAS = [1, 2, 2, 3, 'chefe'], ids = Herois.lista;
const MELHORIAS = [
  ['vida', 'Coração de pedra', '+30 de vida máxima e cura completa'], ['carga', 'Mão cheia', 'Cada absorção rende mais 2 golpes fundidos'], ['janela', 'Reflexo de gato', 'Absorver dura mais e recarrega antes'],
  ['pes', 'Pés de vento', 'Você anda 18% mais rápido'], ['forca', 'Braço forte', '+25% de dano em todos os golpes'], ['cura', 'Fome de golpe', 'Absorver também cura 12 de vida']
];
let album = new Set(), recorde = 0; try { album = new Set(JSON.parse(localStorage.getItem('arena-fusoes') || '[]').filter(k => { const [a, b] = String(k).split('+'); return FORMAS[a] && EFEITOS[b] && a !== b; })); } catch {}

// ---------- Cena ----------
const R = new T.WebGLRenderer({ canvas: tela, antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.6 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
const cena = new T.Scene(), fx = new T.Group(), cam = new T.PerspectiveCamera(34, 1, 0.1, 140); cena.add(fx);
const pintar = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
cena.background = pintar(16, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); [[0, '#0b3d88'], [0.35, '#1674c8'], [0.6, '#38b6e6'], [0.8, '#8fdcf2'], [1, '#c9f0f5']].forEach(a => l.addColorStop(...a)); g.fillStyle = l; g.fillRect(0, 0, w, h); });
{
  const e = new T.Scene(), p = (c, f, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new T.Color('#4a86c8'); p('#fff3dc', 8, 4, 8, 5, 6, 6); p('#fff', 3, -7, 4, 3, 4, 7); p('#ffe9cc', 2.2, 0, 2, 9, 9, 5); p('#43c9ff', 6, -5, 3, -7, 6, 6); p('#43c9ff', 6, 6, 2, -7, 5, 6);
  cena.environment = new T.PMREMGenerator(R).fromScene(e, 0.03).texture;
}
cena.add(new T.HemisphereLight('#dff2ff', '#5f7fb0', 0.8));
const sol = new T.DirectionalLight('#fff0d4', 2.8); sol.position.set(5, 12, 6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.02; Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); cena.add(sol);
const contra = new T.DirectionalLight('#5ccfff', 1.6); contra.position.set(-4, 5, -8); cena.add(contra);
const mat = (c, r = 0.8, x = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...x });
const M = (g, m, x = 0, y = 0, z = 0, pai = cena) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pai.add(o); return o; };
const flutua = [];
{
  const piso = pintar(1536, 1536, (g, w) => {
    const c = w / 2; g.translate(c, c); g.fillStyle = '#c9b896'; g.fillRect(-c, -c, w, w);
    const an = [[0, 0.17, 1], [0.17, 0.4, 8], [0.4, 0.64, 14], [0.64, 0.86, 20], [0.86, 1.02, 28]]; let s = 7; const rd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (const [a, b, n] of an) for (let i = 0; i < n; i++) { const t0 = i / n * PI * 2 + a * 3, t1 = (i + 1) / n * PI * 2 + a * 3, l = 0.88 + rd() * 0.2, k = [206, 189, 156].map(v => Math.min(255, v * l) | 0); g.beginPath(); g.arc(0, 0, b * c, t0, t1); g.arc(0, 0, a * c, t1, t0, true); g.closePath(); g.fillStyle = `rgb(${k})`; g.fill(); g.lineWidth = 9; g.strokeStyle = '#8f7a5a'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ece0c2'; g.beginPath(); g.arc(0, 0, b * c - 9, t0 + 0.02, t1 - 0.02); g.stroke(); }
    ids.forEach((id, i) => { const a = i / 6 * PI * 2 - PI / 2, x = Math.cos(a) * c * 0.52, y = Math.sin(a) * c * 0.52; g.beginPath(); g.arc(x, y, 62, 0, 7); g.fillStyle = '#8f7a5a'; g.fill(); g.beginPath(); g.arc(x, y, 50, 0, 7); g.fillStyle = EFEITOS[id].cor; g.fill(); g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 24, y); g.lineTo(x, y + 34); g.lineTo(x - 24, y); g.closePath(); g.fillStyle = '#fff8'; g.fill(); });
    g.strokeStyle = '#2f6fb5'; g.lineWidth = 22; g.beginPath(); g.arc(0, 0, c * 0.945, 0, 7); g.stroke(); g.strokeStyle = '#ffd76a'; g.lineWidth = 6; g.stroke();
  });
  const lado = mat('#a58d68', 0.9); M(new T.CylinderGeometry(RAIO + 0.35, RAIO + 0.1, 0.7, 72), [lado, new T.MeshStandardMaterial({ map: piso, roughness: 0.75 }), lado], 0, -0.35, 0);
  const roc = new T.ConeGeometry(RAIO, 7, 22, 7), p = roc.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 2.7 + p.getY(i) * 3) * 0.13; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } roc.rotateX(PI); roc.computeVertexNormals(); M(roc, mat('#7f6a52', 0.95, { flatShading: true }), 0, -4.2, 0);
  M(new T.TorusGeometry(RAIO + 0.32, 0.09, 10, 90), mat('#ffc24a', 0.3, { metalness: 0.7 }), 0, 0, 0).rotation.x = PI / 2;
  ids.forEach((id, i) => { const a = (i + 0.5) / 6 * PI * 2, g = new T.Group(); g.position.set(Math.cos(a) * 7.7, -0.4, Math.sin(a) * 7.7); cena.add(g); const ba = new T.ConeGeometry(0.7, 1.5, 9).rotateX(PI); M(ba, mat('#7f6a52', 0.95, { flatShading: true }), 0, -0.75, 0, g); M(new T.CylinderGeometry(0.72, 0.7, 0.18, 9), mat('#8fc55a', 0.9), 0, 0, 0, g); const c = M(new T.OctahedronGeometry(0.42), mat(EFEITOS[id].cor, 0.15, { emissive: EFEITOS[id].cor, emissiveIntensity: 0.55 }), 0, 0.85, 0, g); c.scale.y = 1.7; flutua.push([g, i, c]); });
  const nv = mat('#ffffff', 1, { emissive: '#9fd4ee', emissiveIntensity: 0.4 }); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 16 + (i % 4) * 5, g = new T.Group(); g.position.set(Math.cos(a) * r, -9 - (i % 3) * 2.5, Math.sin(a) * r - 4); cena.add(g); for (let k = 0; k < 4; k++) { const n = M(new T.SphereGeometry(1.7 - Math.abs(k - 1.5) * 0.45, 14, 10), nv, (k - 1.5) * 1.7, 0, (k % 2) * 0.7, g); n.scale.y = 0.6; n.castShadow = false; } flutua.push([g, i, null]); }
}

// ---------- Efeitos visuais e som ----------
const vivos = [], bas = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, ...o });
const G = { oct: new T.OctahedronGeometry(0.07), anel: new T.RingGeometry(0.82, 1, 48), disco: new T.CircleGeometry(1, 40), orbe: new T.IcosahedronGeometry(0.17, 2), haste: new T.CylinderGeometry(0.01, 0.045, 1.1, 8).rotateX(PI / 2), chama: new T.ConeGeometry(0.13, 0.5, 7).translate(0, 0.2, 0) };
const halo = (cor, e) => { const s = new T.Sprite(new T.SpriteMaterial({ map: HALO, color: cor, depthWrite: false, transparent: true, opacity: 0.8 })); s.scale.setScalar(e); return s; };
const HALO = pintar(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const soltar = m => { fx.remove(m); m.traverse(o => { if (o.userData.minha) o.geometry.dispose(); o.material?.dispose(); }); };
const anima = (m, dur, f) => { fx.add(m); vivos.push({ m, t: 0, dur, f }); f(m, 0); return m; };
const faiscas = (p, cor, n = 10, forca = 2.4) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, d = V(Math.cos(a), 0.4 + Math.random() * 1.3, Math.sin(a)).multiplyScalar(forca * (0.4 + Math.random() * 0.6)), o = p.clone(); anima(new T.Mesh(G.oct, bas({ color: i % 3 ? cor : '#fff' })), 0.45 + Math.random() * 0.3, (m, u) => { m.position.copy(o).addScaledVector(d, u * 0.6); m.position.y = Math.max(0.05, m.position.y - u * u * 1.3); m.scale.setScalar(1 - u); m.rotation.set(u * 6, u * 8, 0); }); } };
const anel = (p, cor, r, dur = 0.45) => anima(new T.Mesh(G.anel, bas({ color: cor })), dur, (m, u) => { m.rotation.x = -PI / 2; m.position.set(p.x, 0.05, p.z); m.scale.setScalar(r * (0.2 + 0.8 * Math.sqrt(u)) + 0.001); m.material.opacity = 1 - u; });
const setor = (r, ab) => new T.RingGeometry(r * 0.5, r, 32, 1, PI / 2 - ab, ab * 2).rotateX(-PI / 2).rotateY(PI);
let ac = null, saida, mudo = false, prox = 0, bat = 0;
const som = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); saida = ac.createGain(); saida.gain.value = 0.42; saida.connect(ac.destination); prox = ac.currentTime; } ac.resume?.()?.catch?.(() => {}); } catch { ac = null; } };
const nota = (f, d = 0.15, v = 0.2, tp = 'triangle', f2, at = 0) => { if (!ac || mudo) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = tp; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(saida); o.start(t); o.stop(t + d + 0.02); };
const musica = () => { if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (prox < t - 0.4) prox = t; while (prox < t + 0.12) { const b = bat++, r = [110, 110, 87.3, 98][(b >> 4) % 4], a = prox - t; if (b % 4 === 0) nota(120, 0.12, 0.3, 'sine', 45, a); if (b % 2 === 0) nota(r * (b % 8 === 6 ? 1.5 : 1), 0.14, 0.11, 'sawtooth', null, a); if ([0, 3, 6, 10, 12].includes(b % 16)) nota(r * [4, 4.8, 6, 7.2, 8][(b * 7 >> 2) % 5], 0.16, 0.05, 'square', null, a); prox += 0.118; } };

// ---------- Lutadores ----------
const cache = {}, heroi = id => cache[id] ||= Herois.criar(id, 1024);
let eu = null, inim = [], tiros = [], fogos = [], agenda = [], fase = 'menu', rodada = 0, sel = 0, mel = {}, lento = 0, pausaGolpe = 0, tremor = 0, tempo = 0, avT = 0, usadas = new Set(), pausado = false, clima = 0;
const pts = [];
const novo = (id, h, o) => {
  const e = { id, h, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, dir: 0, hp: 100, max: 100, raio: 0.42, vel: FORMAS[id].vel, carga: 0, ef: null, abs: 0, absR: 0, inv: 0, tonto: 0, queima: 0, escudo: 0, atq: 0, esp: 1, pensa: 0, dash: null, morto: false, caindo: false, tam: 1, forca: 1, tilt: 0, ...o };
  h.raiz.visible = true; h.raiz.scale.setScalar(e.tam); h.raiz.rotation.set(0, 0, 0); cena.add(h.raiz); h.tocar('parado'); h.efeito = () => { if (!e.morto && !e.caindo) { e.preso = false; golpear(e, e.usa, e.dir); if (e.usa && e.eu) { e.carga--; if (e.carga <= 0) e.ef = null; atualizarFusao(); } } };
  if (!e.eu) { const n = document.createElement('div'); n.className = 'nome'; n.innerHTML = `<span></span><div class="barra"><i></i></div>`; n.firstChild.textContent = e.chefe ? 'Seu reflexo' : h.nome; $('nomes').append(n); e.dom = n; }
  return e;
};
const pos = e => V(e.x, 0, e.z), rumo = a => V(Math.sin(a), 0, Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alvos = e => (e.eu ? inim : [eu]).filter(a => !a.morto && !a.caindo);
const perto = e => alvos(e).sort((a, b) => dist(e, a) - dist(e, b))[0];
const numero = (e, t, cor) => { const d = document.createElement('div'); d.className = 'num'; d.textContent = t; d.style.color = cor; $('nomes').append(d); pts.push({ d, t: 0, x: e.x + (Math.random() - 0.5) * 0.5, y: 1.9 * e.tam, z: e.z }); };

const ferir = (a, dano, de, { d, empurra = 3.2, ef, som: s = true } = {}) => {
  if (a.morto || a.caindo || a.inv > 0 || fase !== 'luta') return false;
  if (a.eu && a.abs > 0 && de) return absorver(a, de);
  dano *= de?.forca || 1; if (a.escudo > 0) { const k = Math.min(a.escudo, dano); a.escudo -= k; dano -= k; }
  a.hp -= dano; numero(a, Math.max(1, Math.round(dano)), a.eu ? '#ff8d80' : ef ? EFEITOS[ef].cor : '#fff');
  if (d) { const k = empurra * (a.chefe ? 0.25 : 1); a.vx += d.x * k; a.vz += d.z * k; a.solto = 0.45; a.tilt = 0.35; }
  if (ef === 'brasa') a.queima = 2.4; if (ef === 'aurora') { a.tonto = a.chefe ? 0.7 : 1.5; de.escudo = Math.min(30, de.escudo + 10); } if (ef === 'vulto' && de) curar(de, dano * 0.4);
  if (s) { faiscas(V(a.x, 0.8 * a.tam, a.z), ef ? EFEITOS[ef].cor : '#ffe6a8', 7); nota(a.eu ? 150 : 240, 0.14, 0.3, 'square', 60); pausaGolpe = calmo ? 0 : 0.045; tremor = Math.max(tremor, a.eu ? 0.3 : 0.15); }
  if (a.eu) { a.inv = 0.55; $('hp').classList.toggle('baixa', a.hp < a.max * 0.3); }
  else if (!a.chefe && a.preso && ef) { a.h.tocar('parado'); a.preso = false; a.esp = 0.9; limparMarca(a); }
  if (a.hp <= 0) morrer(a); return true;
};
const curar = (e, v) => { const g = Math.min(v, e.max - e.hp); if (g > 0.5) { e.hp += g; numero(e, '+' + Math.round(g), '#7dff94'); } };
const morrer = a => { a.morto = true; a.hp = 0; a.vy = 5; limparMarca(a); a.dom?.remove(); faiscas(V(a.x, 0.8, a.z), Herois.DEF[a.id].cor, 24, 4); nota(a.eu ? 200 : 420, 0.5, 0.35, 'sawtooth', 50); lento = 0.35; };
const limparMarca = e => { if (e.marca) { soltar(e.marca); e.marca = null; } };
// O coração do jogo: absorver no tempo certo e fundir
const absorver = (a, de) => {
  const ef = de.usa || de.id; a.abs = 0; a.absR = 0; a.inv = 0.5; lento = 0.4; tremor = 0.2; const cor = EFEITOS[ef].cor;
  if (ef === a.id) { a.escudo = 25; curar(a, 10); avisar('Absorveu!', 'Mesmo elemento: virou escudo e cura', 1.4); }
  else {
    const k = a.id + '+' + ef, nova = !album.has(k); a.ef = ef; a.carga = 3 + (mel.carga || 0) * 2; usadas.add(k); album.add(k); try { localStorage.setItem('arena-fusoes', JSON.stringify([...album])); } catch {}
    avisar(nomeFusao(a.id, ef) + '!', (nova ? 'Fusão nova: ' : '') + EFEITOS[ef].txt, nova ? 2.3 : 1.3);
  }
  if (mel.cura) curar(a, 12 * mel.cura); if (!de.chefe) { de.tonto = Math.max(de.tonto, 0.8); } atualizarFusao();
  anel(pos(a), cor, 2.4, 0.5); anel(pos(a), '#fff', 1.6, 0.35); faiscas(V(a.x, 0.9, a.z), cor, 20, 3.4); [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.25, 0.2, 'triangle', null, i * 0.05)); return 'abs';
};
const atualizarFusao = () => { const f = $('fusao'); f.hidden = !eu?.ef; if (eu?.ef) { f.textContent = `${nomeFusao(eu.id, eu.ef)} ×${eu.carga}`; f.style.background = EFEITOS[eu.ef].cor; } };

const tiro = o => { const g = new T.Group(); if (o.tipo === 'orbe') { g.add(new T.Mesh(G.orbe, bas({ color: '#fff' })), halo(o.cor, 1.15 * (o.e || 1))); g.scale.setScalar(o.e || 1); } else if (o.tipo === 'flecha') g.add(new T.Mesh(G.haste, bas({ color: '#fff' })), halo(o.cor, 0.8)); else { const a = new T.Mesh(new T.TorusGeometry(0.75, 0.1, 8, 28, PI * 0.9).rotateZ(PI * 0.05).rotateX(PI / 2), bas({ color: o.cor, opacity: 0.85 })); a.userData.minha = 1; a.position.z = -0.5; const b = a.clone(); b.material = bas({ color: '#fff', opacity: 0.6 }); b.position.z = -0.7; b.scale.setScalar(0.8); g.add(a, b); } fx.add(g); tiros.push({ t: 0, bateu: new Set(), m: g, e: 1, ...o }); };
const impacto = (e, ef, x, z, livre) => { // o que o elemento absorvido faz no ponto do golpe
  const p = V(x, 0, z), cor = ef && EFEITOS[ef].cor; if (!ef) return;
  if (ef === 'brasa') { const g = new T.Group(); for (let i = 0; i < 7; i++) { const c = new T.Mesh(G.chama, bas({ color: i % 2 ? '#ffb43a' : '#ff6a2b', opacity: 0.9 })); c.position.set(Math.cos(i * 2.4) * 0.22 * Math.sqrt(i), 0, Math.sin(i * 2.4) * 0.22 * Math.sqrt(i)); g.add(c); } g.position.copy(p); fx.add(g); fogos.push({ g, x, z, t: 3, tic: 0, de: e }); }
  if (ef === 'lumi') for (let i = -1; i < 2; i++) tiro({ tipo: 'orbe', x, z, dir: e.dir + i * 0.9, v: 6, de: e, dano: 6, ef: null, cor, vida: 1.6, r: 0.4, guia: 5, e: 0.7, fora: livre });
  if (ef === 'bigorna') { anel(p, cor, 1.9); anel(p, '#fff', 1.3, 0.3); tremor = 0.35; nota(70, 0.4, 0.5, 'sine', 30); for (const a of alvos(e)) { const q = Math.hypot(a.x - x, a.z - z); if (q < 1.9 + a.raio) ferir(a, 9, e, { d: V(a.x - x, 0, a.z - z).normalize(), empurra: 5, som: false }); } }
};
const golpear = (e, ef, dir, eco) => {
  const F = FORMAS[e.id], d = rumo(dir), longe = ef === 'iris' ? 1.55 : 1, dano = F.dano * (ef ? 1.45 : 1) * (e.eu ? 1 : 0.72) * (eco ? 0.6 : 1), emp = ef === 'iris' ? 8.5 : 3.2, cor = ef ? EFEITOS[ef].cor : Herois.DEF[e.id].cor, k = e.tam, op = { ef, empurra: emp };
  limparMarca(e); const area = (f, cx, cz) => { for (const a of alvos(e)) if (f(a)) ferir(a, dano, e, { ...op, d: V(a.x - cx, 0, a.z - cz).normalize() }); };
  if (e.id === 'brasa') {
    const r = (F.alcance + 0.35) * longe * k, g = setor(r, 1.2), m = new T.Mesh(g, bas({ color: cor })); m.userData.minha = 1; const p = pos(e); anima(m, 0.26, (o, u) => { o.position.copy(p).setY(0.7); o.rotation.set(0, dir + (eco ? -1 : 1) * (0.9 - u * 1.3), 0); o.material.opacity = 1 - u; }); nota(700, 0.13, 0.16, 'sawtooth', 180);
    area(a => { const q = dist(a, e), an = Math.atan2(a.x - e.x, a.z - e.z) - dir; return q < r + a.raio && Math.cos(an) > 0.3; }, e.x, e.z); impacto(e, ef, e.x + d.x * r * 0.75, e.z + d.z * r * 0.75);
  } else if (e.id === 'vulto') { e.dash = { t: 0.2, v: (F.alcance + 0.6) * longe * k / 0.2, d, bateu: new Set(), dano, op, ef, cor }; e.inv = Math.max(e.inv, 0.22); nota(900, 0.2, 0.16, 'sawtooth', 200); }
  else if (e.id === 'aurora') { tiro({ tipo: 'onda', x: e.x + d.x * 0.6, z: e.z + d.z * 0.6, dir, v: 8.5, de: e, dano, ef, cor, vida: 0.36 * longe * (k > 1 ? 1.5 : 1), r: 0.85 * k, e: k, fura: true, emp: emp * 1.9 }); nota(330, 0.3, 0.22, 'triangle', 660); }
  else if (e.id === 'lumi') { tiro({ tipo: 'orbe', x: e.x + d.x * 0.7, z: e.z + d.z * 0.7, dir, v: (e.eu ? 7.5 : 5.2) * longe, de: e, dano, ef, cor, vida: e.eu ? 1.5 : 1.7, r: 0.42 * k, guia: e.eu ? 4.5 : 1.6, e: k, emp }); nota(880, 0.3, 0.18, 'sine', 1500); }
  else if (e.id === 'iris') { tiro({ tipo: 'flecha', x: e.x + d.x * 0.6, z: e.z + d.z * 0.6, dir, v: 15 * longe, de: e, dano, ef, cor, vida: 0.6, r: 0.32 * k, fura: true, e: k, emp }); nota(1200, 0.12, 0.18, 'triangle', 400); }
  else { const r = (F.alcance + 0.35) * longe * k; anel(pos(e), cor, r); anel(pos(e), '#fff', r * 0.7, 0.3); tremor = 0.35; nota(90, 0.4, 0.55, 'sine', 32); faiscas(pos(e).addScaledVector(d, 0.6), cor, 12, 3); area(a => dist(a, e) < r + a.raio, e.x, e.z); impacto(e, ef, e.x + d.x * r * 0.7, e.z + d.z * r * 0.7); }
  if (ef === 'vulto' && !eco) agenda.push({ t: 0.32, f: () => { if (!e.morto && !e.caindo) golpear(e, ef, e.dir, true); } });
};
const atacar = (e, ef) => { if (e.atq > 0 || e.tonto > 0 || e.morto || e.caindo) return; const a = e.h.def.ataque, pr = e.eu ? 0.2 : e.chefe ? 0.72 : 0.8 - rodada * 0.03; e.usa = ef; e.preso = true; e.rit = a.golpe / pr; e.atq = pr + (e.eu ? 0.24 : 0.5); e.h.tocar('ataque'); if (!e.eu) marcar(e); };
// Mancha no chão que avisa onde o golpe inimigo vai cair
const marcar = e => {
  const F = FORMAS[e.id], k = e.tam, l = e.usa === 'iris' ? 1.55 : 1; let g; const linha = (w, c) => new T.PlaneGeometry(w, c).rotateX(-PI / 2).translate(0, 0, c / 2);
  if (e.id === 'brasa') g = new T.CircleGeometry((F.alcance + 0.35) * k * l, 32, PI / 2 - 1.2, 2.4).rotateX(-PI / 2).rotateY(PI); else if (e.id === 'bigorna') g = new T.CircleGeometry((F.alcance + 0.35) * k * l, 40).rotateX(-PI / 2); else g = linha({ vulto: 0.9, aurora: 1.7, lumi: 0.6, iris: 0.5 }[e.id] * k, { vulto: 3.2, aurora: 3.6, lumi: 4, iris: 8 }[e.id] * (e.id === 'iris' ? 1 : k) * l);
  const m = new T.Mesh(g, bas({ color: '#ff2f3f', opacity: 0.4 })); m.userData.minha = 1; m.renderOrder = -1; fx.add(m); e.marca = m;
};

// ---------- Rodadas ----------
const avisar = (t, s, d = 1.6) => { const a = $('aviso'); a.textContent = t; if (s) { const x = document.createElement('small'); x.textContent = s; a.append(x); } a.classList.add('on'); avT = d; };
const limpar = () => { inim.forEach(e => { limparMarca(e); e.dom?.remove(); cena.remove(e.h.raiz); }); inim = []; tiros.forEach(t => soltar(t.m)); tiros = []; fogos.forEach(f => soltar(f.g)); fogos = []; agenda = []; pts.forEach(p => p.d.remove()); pts.length = 0; };
let refl = {};
const espelho = id => { // cópia arroxeada do próprio jogador
  if (refl[id]) return refl[id]; const h = Herois.criar(id, 1024), m = new Map(); h.raiz.traverse(o => { if (!o.isMesh) return; if (!m.has(o.material)) { const c = o.material.clone(); c.onBeforeCompile = o.material.onBeforeCompile; if (c.color) c.color.multiply(new T.Color('#8a6cff')); if (c.emissive) { c.emissive = new T.Color('#4a14a8'); c.emissiveIntensity = 0.35; } m.set(o.material, c); } o.material = m.get(o.material); }); return refl[id] = h;
};
const iniciarRodada = () => {
  limpar(); const q = RODADAS[rodada]; fase = 'luta'; Object.assign(eu, { x: 0, z: 2.6, y: 0, vx: 0, vz: 0, dir: PI, tonto: 0, queima: 0, atq: 0, abs: 0, absR: 0, dash: null, inv: 1, caindo: false }); eu.h.tocar('parado');
  if (q === 'chefe') { inim = [novo(eu.id, espelho(eu.id), { z: -2.8, hp: 230, max: 230, chefe: true, tam: 1.75, raio: 0.75, vel: 2.7, esp: 1.4, forca: 1.35 })]; avisar('Seu reflexo', 'Ele troca de elemento a cada golpe. Absorva todos.', 2.6); }
  else { const o = ids.filter(i => i !== eu.id).sort(() => Math.random() - 0.5); const ja = eu.vistos ||= []; o.sort((a, b) => ja.includes(a) - ja.includes(b)); inim = o.slice(0, q).map((id, i) => { ja.push(id); return novo(id, heroi(id), { x: (i - (q - 1) / 2) * 2.6, z: -2.8, hp: 42 + rodada * 9, max: 42 + rodada * 9, vel: FORMAS[id].vel * 0.62, esp: 1 + i * 0.7, forca: 0.9 + rodada * 0.1 }); }); avisar(`Rodada ${rodada + 1}`, rodada ? inim.map(e => e.h.nome).join(' e ').replace(/ e (?=.* e )/, ', ') : 'Quando o chão ficar vermelho, aperte Absorver', rodada ? 1.6 : 3.2); }
  $('rTxt').textContent = q === 'chefe' ? 'Chefe' : `Rodada ${rodada + 1} de ${RODADAS.length}`; clima = 0;
};
const comecar = s => {
  som(); limpar(); ids.forEach(i => cache[i] && cena.remove(cache[i].raiz)); mel = s?.mel || {}; rodada = s?.rodada || 0; usadas = new Set(); tempo = s?.tempo || 0; const id = ids[sel], mx = 100 + (mel.vida || 0) * 30; eu = novo(id, heroi(id), { eu: true, hp: s?.hp || mx, max: mx }); aplicar();
  $('menu').hidden = $('modal').hidden = true; $('hud').hidden = false; $('eu').textContent = eu.h.nome; $('hp').classList.remove('baixa'); pausado = false; atualizarFusao(); iniciarRodada(); document.activeElement?.blur();
};
const aplicar = () => { eu.vel = FORMAS[eu.id].vel * (1 + 0.18 * (mel.pes || 0)); eu.forca = 1 + 0.25 * (mel.forca || 0); };
const modal = (t, p, ops) => { $('mT').textContent = t; $('mP').textContent = p; const o = $('op'); o.replaceChildren(...ops.map(([n, d, f, go]) => { const b = document.createElement('button'); if (go) b.className = 'go', b.textContent = n; else { const x = document.createElement('b'); x.textContent = n; b.append(x, d); } b.onclick = f; return b; })); $('modal').hidden = false; o.firstChild.focus({ preventScroll: true }); };
const fimRodada = () => {
  if (rodada === RODADAS.length - 1) { fase = 'fim'; eu.h.tocar('vitoria'); const t = `${Math.floor(tempo / 60)}:${String(Math.floor(tempo % 60)).padStart(2, '0')}`; [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, 0.4, 0.25, 'triangle', null, i * 0.12)); return agenda.push({ t: 2.2, f: () => modal('Campeão da arena!', `${eu.h.nome} venceu em ${t} com ${usadas.size} ${usadas.size === 1 ? 'fusão usada' : 'fusões usadas'}. Você já descobriu ${album.size} de 30.`, [['Lutar de novo', '', () => comecar(), 1], ['Trocar de herói', '', menu, 1]]) }); }
  fase = 'escolha'; eu.h.tocar('vitoria'); curar(eu, 30); agenda.push({ t: 1.5, f: () => { const l = [...MELHORIAS].sort(() => Math.random() - 0.5).slice(0, 3); modal('Rodada vencida!', 'Escolha uma melhoria.', l.map(([k, n, d]) => [n, d, () => { mel[k] = (mel[k] || 0) + 1; if (k === 'vida') { eu.max += 30; eu.hp = eu.max; $('hp').classList.remove('baixa'); } aplicar(); rodada++; $('modal').hidden = true; nota(660, 0.2, 0.25); iniciarRodada(); }])); } });
};
const perdeu = () => { fase = 'fim'; agenda.push({ t: 1.4, f: () => modal('Fim de luta', `Você chegou ${RODADAS[rodada] === 'chefe' ? 'ao chefe' : `à rodada ${rodada + 1}`}. Fusões descobertas: ${album.size} de 30.`, [['Tentar de novo', '', () => comecar(), 1], ['Trocar de herói', '', menu, 1]]) }); };
const menu = () => { limpar(); if (eu) cena.remove(eu.h.raiz); eu = null; fase = 'menu'; $('hud').hidden = $('modal').hidden = true; $('menu').hidden = false; escolher(sel); };
const escolher = i => {
  sel = i; const id = ids[i], h = heroi(id); ids.forEach(k => cache[k] && cena.remove(cache[k].raiz)); h.raiz.scale.setScalar(1); h.raiz.position.set(0, 0, 0); h.raiz.rotation.set(0, 0, 0); h.raiz.visible = true; h.efeito = null; cena.add(h.raiz); if (ac) h.tocar('ataque');
  document.documentElement.style.setProperty('--cor', Herois.DEF[id].cor); $('fNome').textContent = `${h.nome}, ${h.def.classe.toLowerCase()}`; $('fTxt').textContent = FORMAS[id].txt; $('album').replaceChildren(...ids.filter(k => k !== id).map(k => { const l = document.createElement('li'), t = album.has(id + '+' + k); l.textContent = t ? nomeFusao(id, k) : 'Fusão secreta'; if (!t) l.className = 'nao'; return l; }));
  [...$('lista').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
};
$('lista').append(...ids.map((id, i) => { const b = document.createElement('button'); b.textContent = Herois.DEF[id].nome; b.onclick = () => { som(); escolher(i); }; return b; }));
$('lutar').onclick = () => comecar();
const pausar = () => { if (fase !== 'luta' || pausado) return; pausado = true; modal('Pausa', 'A luta espera por você.', [['Continuar', '', () => { pausado = false; $('modal').hidden = true; }, 1], [mudo ? 'Ligar o som' : 'Desligar o som', '', () => { mudo = !mudo; pausado = false; $('modal').hidden = true; }, 1], ['Sair da luta', '', () => { pausado = false; menu(); }, 1]]); };
$('pausa').onclick = pausar; addEventListener('blur', () => { for (const k in tecla) delete tecla[k]; pino.on = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// ---------- Controles ----------
const tecla = {}, pino = { on: false, dx: 0, dy: 0 };
const agir = { atacar() { if (fase === 'luta' && !pausado && eu.abs <= 0) { const a = perto(eu); if (a && dist(eu, a) < 7) eu.dir = Math.atan2(a.x - eu.x, a.z - eu.z); atacar(eu, eu.ef); } }, absorver() { if (fase !== 'luta' || pausado || eu.absR > 0 || eu.tonto > 0 || eu.caindo) return; eu.abs = 0.42 + 0.14 * (mel.janela || 0); eu.absR = eu.abs + 0.75 * 0.75 ** (mel.janela || 0); nota(300, 0.2, 0.14, 'sine', 700); } };
addEventListener('keydown', e => { if (!$('modal').hidden || fase === 'menu') { if (fase === 'menu' && /^Arrow(Left|Right)$/.test(e.code)) escolher((sel + (e.code === 'ArrowRight' ? 1 : 5)) % 6); return; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; tecla[e.code] = 1; if (e.code === 'KeyJ' || e.code === 'Enter') agir.atacar(); if (e.code === 'Space' || e.code === 'KeyK') agir.absorver(); if (e.code === 'Escape' || e.code === 'KeyP') pausar(); });
addEventListener('keyup', e => { delete tecla[e.code]; }); addEventListener('contextmenu', e => e.preventDefault());
tela.addEventListener('pointerdown', e => { if (fase !== 'luta') return; som(); if (e.pointerType === 'mouse') return e.button === 2 ? agir.absorver() : agir.atacar(); if (pino.on) return; Object.assign(pino, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); const p = $('pino'); p.hidden = false; p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px'; p.firstChild.style.transform = ''; try { tela.setPointerCapture(e.pointerId); } catch {} });
tela.addEventListener('pointermove', e => { if (!pino.on || e.pointerId !== pino.id) return; pino.dx = e.clientX - pino.x; pino.dy = e.clientY - pino.y; const l = Math.hypot(pino.dx, pino.dy), k = l > 40 ? 40 / l : 1; $('pino').firstChild.style.transform = `translate(${pino.dx * k}px,${pino.dy * k}px)`; });
for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, e => { if (e.pointerId === pino.id) { pino.on = false; $('pino').hidden = true; } });
for (const [b, f] of [['bAtq', 'atacar'], ['bAbs', 'absorver']]) $(b).addEventListener('pointerdown', e => { e.preventDefault(); som(); agir[f](); });

// ---------- Simulação ----------
const mover = (e, dt) => {
  if (e.dash) { const q = e.dash; q.t -= dt; e.x += q.d.x * q.v * dt; e.z += q.d.z * q.v * dt; const r = Math.hypot(e.x, e.z); if (r > RAIO) { e.x *= RAIO / r; e.z *= RAIO / r; } if (Math.random() < 0.7) { const p = V(e.x, 0.7, e.z); anima(halo(q.cor, 0.9), 0.3, (m, u) => { m.position.copy(p); m.material.opacity = 0.7 * (1 - u); }); } for (const a of alvos(e)) if (!q.bateu.has(a) && dist(a, e) < 0.65 * e.tam + a.raio) { q.bateu.add(a); ferir(a, q.dano, e, { ...q.op, d: q.d }); } if (q.t <= 0) { e.dash = null; impacto(e, q.ef, e.x, e.z); } }
  e.x += e.vx * dt; e.z += e.vz * dt; const k = Math.exp(-dt * (e.solto > 0 ? 3 : 12)); e.vx *= k; e.vz *= k; e.solto = Math.max(0, (e.solto || 0) - dt);
  const r = Math.hypot(e.x, e.z); if (r > RAIO) { if (e.solto > 0 && Math.hypot(e.vx, e.vz) > 1.6 && !e.chefe && r > RAIO + 0.3) { e.caindo = true; e.vy = 1.5; limparMarca(e); e.dash = null; avisar(e.eu ? 'Caiu!' : 'Para fora!', null, 1); nota(600, 0.7, 0.25, 'sine', 80); } else if (!(e.solto > 0)) { e.x *= RAIO / r; e.z *= RAIO / r; } }
};
const pensar = (e, dt) => {
  const a = eu; if (a.morto || a.caindo) { e.anda = 0; return; } const F = FORMAS[e.id], q = dist(e, a), an = Math.atan2(a.x - e.x, a.z - e.z); e.esp -= dt; if (e.preso) { if (e.h.ta / e.rit < 0.45 * e.h.def.ataque.golpe / e.rit) e.dir = an; return; } if (e.atq > 0) return;
  e.dir = an; const al = Math.min(F.alcance * e.tam, 4.6), ideal = al * 0.8; let vx = 0, vz = 0, s = q > ideal ? 1 : q < ideal * 0.55 && al > 3 ? -0.8 : 0; const lado = Math.sin(tempo * 0.7 + e.h.t) > 0 ? 1 : -1; vx = Math.sin(an) * s + Math.cos(an) * lado * 0.45; vz = Math.cos(an) * s - Math.sin(an) * lado * 0.45;
  for (const o of inim) if (o !== e && !o.morto) { const w = dist(o, e); if (w < 1.4 && w > 0.01) { vx += (e.x - o.x) / w; vz += (e.z - o.z) / w; } } const l = Math.hypot(vx, vz) || 1; e.x += vx / l * e.vel * dt; e.z += vz / l * e.vel * dt; e.anda = 1;
  if (e.esp <= 0 && q < al + 0.4 && !inim.some(o => o !== e && o.preso && Math.random() < 0.9)) { let ef = null; if (e.chefe) { const l = ids.filter(i => i !== e.id && i !== e.ult); ef = e.ult = l[Math.floor(Math.random() * l.length)]; anel(pos(e), EFEITOS[ef].cor, 2.2, 0.6); } atacar(e, ef); e.anda = 0; e.esp = (e.chefe ? 1.5 : 1.9 - rodada * 0.12) + Math.random() * 0.7; }
};
const passo = dt => {
  if (fase === 'luta') tempo += dt;
  for (let i = agenda.length - 1; i >= 0; i--) if ((agenda[i].t -= dt) <= 0) agenda.splice(i, 1)[0].f();
  if (!eu) return; const todos = [eu, ...inim];
  if (fase === 'luta' && !eu.morto && !eu.caindo && eu.tonto <= 0) { let x = (tecla.KeyD || tecla.ArrowRight ? 1 : 0) - (tecla.KeyA || tecla.ArrowLeft ? 1 : 0), z = (tecla.KeyS || tecla.ArrowDown ? 1 : 0) - (tecla.KeyW || tecla.ArrowUp ? 1 : 0); if (pino.on) { const l = Math.hypot(pino.dx, pino.dy); if (l > 9) { x = pino.dx / Math.max(l, 45); z = pino.dy / Math.max(l, 45); } } const l = Math.hypot(x, z); eu.anda = l > 0.1; if (l > 0.1) { const v = eu.vel * (eu.atq > 0 ? 0.4 : eu.abs > 0 ? 0.55 : 1) / Math.max(1, l); eu.x += x * v * dt; eu.z += z * v * dt; if (!eu.preso) eu.alvoD = Math.atan2(x, z); if (eu.atq <= 0) eu.dir += Math.atan2(Math.sin(eu.alvoD - eu.dir), Math.cos(eu.alvoD - eu.dir)) * Math.min(1, dt * 14); } } else eu.anda = 0;
  for (const e of todos) {
    for (const k of ['atq', 'abs', 'absR', 'inv']) e[k] = Math.max(0, e[k] - dt);
    if (e.morto) { e.y += e.vy * dt; e.vy -= 9 * dt; e.gira = (e.gira || 0) + dt * 12; e.some = (e.some || 0) + dt; continue; }
    if (e.caindo) { e.vy -= 16 * dt; e.y += e.vy * dt; e.x += e.vx * dt * 0.5; e.z += e.vz * dt * 0.5; if (e.y < -7) { if (e.eu) { e.caindo = false; Object.assign(e, { x: 0, z: 0, y: 0, vx: 0, vz: 0, inv: 1.6, vy: 0 }); e.hp -= 25; numero(e, 25, '#ff8d80'); anel(pos(e), '#6fd8ff', 1.5); if (e.hp <= 0) morrer(e); } else { e.morto = true; e.some = 9; e.dom?.remove(); } } continue; }
    if (e.queima > 0) { e.queima -= dt; e.tic = (e.tic || 0) + dt; if (e.tic > 0.6) { e.tic = 0; ferir(e, 3, null, { som: false }); faiscas(V(e.x, 0.9, e.z), '#ff7a2e', 3, 1); } }
    if (e.tonto > 0) { e.tonto -= dt; e.anda = 0; if (e.preso) { e.preso = false; e.h.tocar('parado'); limparMarca(e); } } else if (!e.eu && fase === 'luta') pensar(e, dt);
    mover(e, dt);
  }
  for (const a of todos) for (const b of todos) if (a !== b && !a.morto && !b.morto && !a.caindo && !b.caindo && !a.dash && !b.dash) { const w = dist(a, b), m = a.raio + b.raio; if (w < m && w > 0.001) { const k = (m - w) / w * 0.5 * (a.chefe ? 0.1 : 1); a.x += (a.x - b.x) * k; a.z += (a.z - b.z) * k; } }
  for (let i = tiros.length - 1; i >= 0; i--) {
    const t = tiros[i]; t.t += dt; if (t.guia) { const a = alvos(t.de).sort((p, q) => dist(p, t) - dist(q, t))[0]; if (a) { const w = Math.atan2(a.x - t.x, a.z - t.z) - t.dir; t.dir += clamp(Math.atan2(Math.sin(w), Math.cos(w)), -t.guia * dt, t.guia * dt); } }
    t.x += Math.sin(t.dir) * t.v * dt; t.z += Math.cos(t.dir) * t.v * dt; t.m.position.set(t.x, 0.65, t.z); t.m.rotation.y = t.dir; if (t.tipo === 'onda') t.m.scale.setScalar(t.e * (0.7 + 0.5 * t.t / t.vida)); let fim = t.t > t.vida;
    for (const a of alvos(t.de)) if (!t.bateu.has(a) && dist(a, t) < t.r + a.raio) { t.bateu.add(a); const r = ferir(a, t.dano, t.de, { d: rumo(t.dir), empurra: t.emp ?? 2.5, ef: t.ef }); if (r === 'abs') { fim = 'abs'; break; } if (r && (!t.fura || t.ef) && !t.imp) { t.imp = true; impacto(t.de, t.ef, t.x, t.z); } if (r && !t.fura) fim = 'ok'; }
    if (fim) { if (fim === true && t.ef && !t.imp && Math.hypot(t.x, t.z) < RAIO) impacto(t.de, t.ef, t.x, t.z); soltar(t.m); tiros.splice(tiros.indexOf(t), 1); }
  }
  for (let i = fogos.length - 1; i >= 0; i--) { const f = fogos[i]; f.t -= dt; f.tic -= dt; f.g.children.forEach((c, k) => { c.scale.set(1, (calmo ? 1 : 0.8 + Math.sin(tempo * 13 + k * 2) * 0.3) * Math.min(1, f.t * 2), 1); }); if (f.tic <= 0) { f.tic = 0.5; for (const a of alvos(f.de)) if (Math.hypot(a.x - f.x, a.z - f.z) < 0.85 + a.raio && !(a.eu && a.abs > 0)) { if (a.inv <= 0) { ferir(a, 4, null, { som: false }); if (a.eu) a.inv = 0.3; } } } if (f.t <= 0) { soltar(f.g); fogos.splice(i, 1); } }
  for (let i = inim.length - 1; i >= 0; i--) if (inim[i].morto && inim[i].some > 0.8) { cena.remove(inim[i].h.raiz); inim.splice(i, 1); }
  if (fase === 'luta') { if (eu.morto) perdeu(); else if (!inim.length && !eu.caindo) { tiros.forEach(t => soltar(t.m)); tiros = []; fimRodada(); } }
};

// ---------- Desenho ----------
const bolha = new T.Mesh(new T.SphereGeometry(1.05, 32, 22), new T.MeshBasicMaterial({ color: '#8fe6ff', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false })), orbitas = Array.from({ length: 9 }, () => { const o = new T.Mesh(G.oct, bas({ color: '#fff' })); o.scale.setScalar(1.5); cena.add(o); return o; }), escd = new T.Mesh(G.anel, bas({ color: '#ffe07a' })), base = new T.Mesh(G.anel, bas({ color: '#6fd8ff', opacity: 0.8 })); escd.rotation.x = base.rotation.x = -PI / 2; cena.add(bolha, escd, base);
const v3 = V(), camP = V(0, 3, 9), camA = V(0, 1, 0);
const desenhar = (dt, dr, t) => {
  for (const e of eu ? [eu, ...inim] : []) {
    const r = e.h.raiz; if (!e.morto && !e.caindo && !(e.h.acao === 'ataque') && e.h.acao !== 'vitoria') { const q = e.anda ? 'correr' : 'parado'; if (e.h.acao !== q) e.h.tocar(q); }
    e.tilt *= Math.exp(-dt * 8); r.position.set(e.x, e.y, e.z); r.rotation.y += Math.atan2(Math.sin(e.dir + (e.gira || 0) - r.rotation.y), Math.cos(e.dir + (e.gira || 0) - r.rotation.y)) * Math.min(1, dr * 20); r.rotation.x = -e.tilt; r.rotation.z = e.tonto > 0 && !calmo ? Math.sin(t * 9) * 0.12 : 0; if (e.morto) r.scale.setScalar(e.tam * Math.max(0.001, 1 - (e.some || 0) / 0.75)); r.visible = !(e.eu && e.inv > 0 && !e.dash && e.abs <= 0 && fase === 'luta' && !calmo && t * 14 % 2 < 0.7 && eu.inv < 0.5);
    const ritmo = e.h.acao === 'ataque' ? (e.preso ? e.rit : 1.5) : 1; e.h.atualizar(dt * ritmo);
    if (e.marca) { e.marca.position.set(e.x, 0.03, e.z); e.marca.rotation.y = e.dir; const p = clamp(e.h.ta / e.h.def.ataque.golpe, 0, 1); e.marca.material.opacity = 0.18 + p * 0.45; e.marca.material.color.set(p > 0.62 ? '#ff1f33' : '#ff7a4d'); }
    if (e.dom) { v3.set(e.x, 2.35 * e.tam, e.z).project(cam); e.dom.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${clamp((1 - v3.y) / 2 * innerHeight, 70, 1e4)}px)`; e.dom.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, e.hp / e.max)})`; }
  }
  const on = eu && fase !== 'menu' && !eu.morto; bolha.visible = !!on && eu.abs > 0; base.visible = !!on && !eu.caindo; escd.visible = !!on && eu.escudo > 0; if (on) { bolha.position.set(eu.x, 0.95, eu.z); bolha.scale.setScalar(1 + Math.sin(t * 30) * 0.02); base.position.set(eu.x, 0.04, eu.z); base.scale.setScalar(0.6); escd.position.set(eu.x, 0.06, eu.z); escd.scale.setScalar(0.8); $('hp').style.transform = `scaleX(${Math.max(0, eu.hp / eu.max)})`; $('bAbs').className = eu.absR > 0 ? 'espera' : ''; }
  orbitas.forEach((o, i) => { o.visible = !!on && !!eu.ef && i < eu.carga; if (o.visible) { const a = t * 3 + i / eu.carga * PI * 2; o.position.set(eu.x + Math.cos(a) * 0.85, 0.7 + Math.sin(t * 4 + i) * 0.1, eu.z + Math.sin(a) * 0.85); o.material.color.set(EFEITOS[eu.ef].cor); } });
  for (let i = vivos.length - 1; i >= 0; i--) { const q = vivos[i]; q.t += dt; const u = q.t / q.dur; if (u >= 1) { soltar(q.m); vivos.splice(i, 1); } else q.f(q.m, u); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; p.t += dr; if (p.t > 0.8) { p.d.remove(); pts.splice(i, 1); continue; } v3.set(p.x, p.y + p.t * 0.9, p.z).project(cam); p.d.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) scale(${1.2 - p.t * 0.4})`; p.d.style.opacity = Math.min(1, (0.8 - p.t) * 4); }
  if (!calmo) flutua.forEach(([g, i, c]) => { g.position.y += Math.sin(t * 0.8 + i) * 0.0012; if (c) c.rotation.y = t * 0.8 + i; });
  if (avT > 0 && (avT -= dr) <= 0) $('aviso').classList.remove('on');
};
const camera = (dr, t, ja) => {
  const a = cam.aspect, em = a < 0.85; let px, py, pz, ax, ay, az;
  if (fase === 'menu') { const d = em ? 7.2 : 6; ax = em ? 0 : -0.75; ay = em ? 0.05 : 0.95; az = 0; px = ax + 0.4; py = ay + (em ? 1.3 : 0.6); pz = d; if (innerHeight < 560) ax = -1.3, px = -1; }
  else { let cx = eu.x, cz = eu.z, n = 1; for (const e of inim) if (!e.morto) { cx += e.x * 0.5; cz += e.z * 0.5; n += 0.5; } cx = cx / n * 0.6; cz = cz / n * 0.55; if (fase !== 'luta') { cx = eu.x; cz = eu.z; } const d = fase === 'luta' ? (em ? 17.5 : 13.6) : em ? 10 : 8; ax = cx; ay = fase === 'luta' ? 0.4 : 0.9; az = cz + (em && fase === 'luta' ? 0.6 : 0); px = cx; py = d * (fase === 'luta' ? 0.7 : 0.32); pz = cz + d * (fase === 'luta' ? 0.76 : 0.95); }
  const k = ja ? 1 : 1 - Math.exp(-dr * 4); camP.lerp(v3.set(px, py, pz), k); camA.lerp(v3.set(ax, ay, az), k); cam.position.copy(camP); if (tremor > 0) { tremor -= dr; if (!calmo) { cam.position.x += Math.sin(t * 80) * tremor * 0.3; cam.position.y += Math.cos(t * 93) * tremor * 0.3; } } cam.lookAt(camA);
};
const medir = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', medir); medir();
let ult = 0, rel = 0;
const tique = dr => { rel += dr; let dt = dr; if (pausado) dt = 0; if (pausaGolpe > 0) { pausaGolpe -= dr; dt = 0; } if (lento > 0) { lento -= dr; dt *= 0.3; } passo(dt); desenhar(dt, dr, rel); if (fase === 'menu') { const h = heroi(ids[sel]); h.raiz.rotation.y = calmo ? 0.25 : 0.25 + Math.sin(rel * 0.6) * 0.35; h.atualizar(dr); } camera(dr, rel); };
const quadro = ms => { requestAnimationFrame(quadro); const dr = Math.min(0.05, (ms - ult) / 1000 || 0.016); ult = ms; tique(dr); if (fase === 'luta' && !pausado) musica(); R.render(cena, cam); };
const iniciar = s => { if (ids[s?.sel]) sel = s.sel; escolher(sel); $('lutar').disabled = false; if (s?.rodada != null && RODADAS[s.rodada]) { comecar(s); pausar(); } camera(0, 0, true); requestAnimationFrame(quadro); };
window.claude?.hot?.snapshot?.(() => ({ sel, ...(eu && ['luta', 'escolha'].includes(fase) ? { rodada, mel, hp: Math.max(20, eu.hp), tempo } : {}) }));
if (window.claude?.hot?.ready) window.claude.hot.ready(iniciar); else iniciar(window.claude?.hot?.data);
window.arena = { agir, tecla, tique, comecar, escolher, menu, ids, atacar, absorver, novo, golpear, nomeFusao, desenha: () => R.render(cena, cam), rodada: n => { rodada = n; iniciarRodada(); }, get e() { return { eu, inim, fase, rodada, tempo, tiros, album, vivos }; } };
}
