{
const T = THREE, $ = id => document.getElementById(id), V = (x, y, z) => new T.Vector3(x, y, z), tela = $('c');
const movel = matchMedia('(pointer: coarse)').matches;
const R = new T.WebGLRenderer({ canvas: tela, antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
const cena = new T.Scene(), palco = new T.Group(), fx = new T.Group(), cam = new T.PerspectiveCamera(28, 1, 0.1, 80); cena.add(palco, fx);
const pintar = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

// Estúdio: reflexos para os metais, luz principal quente e contraluz azul
{
  const e = new T.Scene(); const p = (c, f, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new T.Color('#2a5fa8'); p('#fff3dc', 9, 5, 6, 6, 5, 5); p('#ffffff', 4, -7, 3, 4, 3, 7); p('#43c9ff', 7, -5, 3, -7, 6, 6); p('#43c9ff', 7, 6, 2, -7, 5, 6); p('#ffe9cc', 2.2, 0, 1.5, 9, 9, 5); p('#0b2a5c', 1, 0, -6, 0, 20, 20);
  const g = new T.PMREMGenerator(R); cena.environment = g.fromScene(e, 0.03).texture;
}
cena.add(new T.HemisphereLight('#cfe6ff', '#28508c', 0.7));
const sol = new T.DirectionalLight('#fff0d8', 2.7); sol.position.set(4, 8, 7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.015; Object.assign(sol.shadow.camera, { left: -4.6, right: 4.6, top: 4, bottom: -3, near: 1, far: 24 }); cena.add(sol);
for (const [x, i] of [[-5, 3], [5, 2.4]]) { const l = new T.DirectionalLight('#3fc4ff', i); l.position.set(x, 4, -6); cena.add(l); }
const fundo = pintar(16, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0a3a80'); l.addColorStop(0.4, '#0f62b4'); l.addColorStop(0.63, '#23a9dc'); l.addColorStop(0.72, '#1c7cc4'); l.addColorStop(1, '#0d3f8a'); g.fillStyle = l; g.fillRect(0, 0, w, h); }); cena.background = fundo;

// Chão polido: a cena é desenhada de cabeça para baixo num alvo e borrada no chão
const alvoR = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
const chao = new T.Mesh(new T.PlaneGeometry(40, 24), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { r: { value: alvoR.texture }, tam: { value: new T.Vector2() } },
  vertexShader: 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
  fragmentShader: `uniform sampler2D r; uniform vec2 tam; varying vec3 p;
  void main(){ vec2 u=gl_FragCoord.xy/tam; vec4 s=vec4(0.); float b=.0035+.004*max(p.z,0.);
    for(int i=-3;i<=3;i++) for(int j=-3;j<=3;j++){ s+=texture2D(r,u+vec2(float(i)*.55*tam.y/tam.x,float(j))*b); }
    s/=49.; float f=smoothstep(3.6,.1,p.z)*.42; gl_FragColor=vec4(s.rgb/max(s.a,.001),s.a*f);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` })); chao.rotation.x = -Math.PI / 2; chao.position.y = -0.001; chao.renderOrder = -2; cena.add(chao);
const sombra = new T.Mesh(new T.PlaneGeometry(40, 24), new T.ShadowMaterial({ color: '#04204f', opacity: 0.5 })); sombra.rotation.x = -Math.PI / 2; sombra.receiveShadow = true; sombra.renderOrder = -1; cena.add(sombra);

// ---------- Efeitos dos golpes ----------
const vivos = [], add = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, ...o });
const lancar = (m, dur, f) => { fx.add(m); vivos.push({ m, t: 0, dur, f }); f(m, 0); };
const faiscas = (p, cor, n, forca) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, d = V(Math.cos(a), 0.5 + Math.random() * 1.4, Math.sin(a)).multiplyScalar(forca * (0.4 + Math.random() * 0.6)); lancar(new T.Mesh(new T.OctahedronGeometry(0.035), add({ color: cor })), 0.6 + Math.random() * 0.3, (m, u) => { m.position.copy(p).addScaledVector(d, u * 0.6); m.position.y = Math.max(0.02, m.position.y - u * u * 1.1); m.scale.setScalar(1 - u); m.rotation.set(u * 5, u * 7, 0); }); } };
const arco = (h, cor, inc, y, esp) => { const g = new T.RingGeometry(0.76, 0.98, 48, 1, 0, 2.6), a = g.attributes.uv; const c = []; for (let i = 0; i < a.count; i++) { const an = Math.atan2(g.attributes.position.getY(i), g.attributes.position.getX(i)); const l = (an < 0 ? an + 6.28 : an) / 2.6; c.push(1, 1, 1, l * l * 0.95); } g.setAttribute('color', new T.Float32BufferAttribute(c, 4)); const p = new T.Group(), m = new T.Mesh(g, add({ color: cor, vertexColors: true })); p.add(m); p.position.copy(h.raiz.position).setY(y); p.rotation.y = h.raiz.rotation.y; m.rotation.set(-Math.PI / 2 + inc, 0, 0); m.scale.x = esp; lancar(p, 0.34, (_, u) => { m.rotation.z = (-2.9 + u * 1.4) ; m.material.opacity = 1 - u; }); };
const mundo = (h, n, x = 0, y = 0, z = 0) => h.j[n].localToWorld(V(x, y, z)), frente = h => V(0, 0, 1).applyQuaternion(h.raiz.quaternion);
const golpes = {
  corte: h => { arco(h, '#ffb45a', 0.35, 0.65, 1); setTimeout(() => arco(h, '#ff7a3a', -0.3, 0.7, -1), 340); },
  duplo: h => { arco(h, '#b56bff', 0.55, 0.62, 1); arco(h, '#b56bff', -0.55, 0.62, 1); setTimeout(() => arco(h, '#e0b0ff', 0, 0.6, 1), 290); },
  muralha: h => { const p = mundo(h, 'armaE', 0, 0, 0.2), q = h.raiz.quaternion.clone(); for (let i = 0; i < 3; i++) setTimeout(() => lancar(new T.Mesh(new T.RingGeometry(0.27, 0.32, 6), add({ color: i % 2 ? '#7fc4ff' : '#ffd76a' })), 0.7, (m, u) => { m.quaternion.copy(q); m.position.copy(p).addScaledVector(V(0, 0, 1).applyQuaternion(q), u * 0.6); m.scale.setScalar(0.8 + u * 2.2); m.material.opacity = 1 - u; }), i * 110); faiscas(p, '#ffe08a', 12, 1); },
  magia: h => { const p = mundo(h, 'cristal'), d = frente(h), g = new T.Mesh(new T.IcosahedronGeometry(0.13, 1), add({ color: '#f58bff' })); const s = new T.Sprite(new T.SpriteMaterial({ map: h.constructor.halo, color: '#ef5cff', depthWrite: false })); s.scale.setScalar(1.3); g.add(s); faiscas(p, '#ffa9f4', 16, 0.9); lancar(g, 0.75, (m, u) => { m.position.copy(p).addScaledVector(d, u * 3); m.position.y += Math.sin(u * 3.14) * 0.35; m.scale.setScalar(u > 0.85 ? (1 - u) / 0.15 : 1); m.rotation.y = u * 9; s.material.opacity = 1 - u * 0.5; }); },
  flecha: h => { const g = new T.Group(), p = mundo(h, 'armaE'), q = h.j.armaE.getWorldQuaternion(new T.Quaternion()), d = V(0, 0, 1).applyQuaternion(q); const c = new T.Mesh(new T.CylinderGeometry(0.004, 0.022, 1, 8).rotateX(Math.PI / 2), add({ color: '#e7a8ff' })); g.add(c); g.quaternion.copy(q); faiscas(p, '#e7a8ff', 8, 0.6); lancar(g, 0.5, (m, u) => { m.position.copy(p).addScaledVector(d, u * 5.5); c.material.opacity = 1 - u; }); },
  tremor: h => { const p = mundo(h, 'armaE', 0, 0, 0.62).setY(0.03); abalo = 0.35; for (let i = 0; i < 2; i++) lancar(new T.Mesh(new T.RingGeometry(0.8, 1, 48), add({ color: i ? '#ff8a2b' : '#ffd76a' })), 0.6 + i * 0.15, (m, u) => { m.rotation.x = -Math.PI / 2; m.position.copy(p); m.scale.setScalar(0.15 + u * (1.3 - i * 0.3)); m.material.opacity = (1 - u) * 0.9; }); faiscas(p, '#ffc65a', 22, 1.5); }
};
let abalo = 0;

// ---------- Elenco ----------
const ids = Herois.lista, H = ids.map((id, i) => { const h = Herois.criar(id, movel ? 1024 : 2048); h.raiz.position.x = (i - 2.5) * 1.34; h.efeito = (h, n) => golpes[n](h); palco.add(h.raiz); h.alvoG = 0; return h; });
let foco = -1, correndo = false, prox = 2.5, giroU = 0, zoom = 1;
const lista = $('lista'); lista.innerHTML = ['Todos', ...H.map(h => h.nome)].map((n, i) => `<button data-i="${i - 1}">${n}</button>`).join('');
const focar = i => {
  foco = i; giroU = 0; const h = H[i]; $('nome').textContent = h ? h.nome : 'Heróis chibi'; $('sub').textContent = h ? `${h.def.classe} · ${h.def.golpe}` : 'Toque em um herói. Arraste para girar.';
  [...lista.children].forEach((b, k) => { b.setAttribute('aria-pressed', k - 1 === i); if (k - 1 === i) { b.style.setProperty('--cor', h ? h.def.cor : '#ffd76a'); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } });
};
lista.onclick = e => { const b = e.target.closest('button'); if (b) { focar(+b.dataset.i); if (foco >= 0 && !correndo) H[foco].tocar('ataque'); } };
const quem = () => foco < 0 ? H : [H[foco]];
const correr = v => { correndo = v; $('correr').setAttribute('aria-pressed', v); H.forEach(h => { if (v || h.acao === 'correr') h.tocar(v ? 'correr' : 'parado'); }); };
$('correr').onclick = () => correr(!correndo); for (const a of ['ataque', 'vitoria']) $(a).onclick = () => { if (correndo) correr(false); quem().forEach((h, i) => setTimeout(() => h.tocar(a), foco < 0 ? i * 130 : 0)); prox = 6; };
let px = null, andou = 0; const v3 = V();
tela.addEventListener('pointerdown', e => { px = e.clientX; andou = 0; try { tela.setPointerCapture(e.pointerId); } catch {} });
tela.addEventListener('pointermove', e => { if (px === null) return; giroU += (e.clientX - px) * 0.011; andou += Math.abs(e.clientX - px); px = e.clientX; });
tela.addEventListener('pointerup', e => { px = null; if (andou > 6 || foco >= 0) return; let m = 1e9, k = -1; H.forEach((h, i) => { v3.copy(h.raiz.position).setY(1).project(cam); const d = Math.hypot((v3.x + 1) / 2 * innerWidth - e.clientX, retrato() ? (1 - v3.y) / 2 * innerHeight - e.clientY : 0); if (d < m) { m = d; k = i; } }); focar(k); if (!correndo) H[k].tocar('ataque'); });
tela.addEventListener('pointercancel', () => px = null);
tela.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.min(1.5, Math.max(0.55, zoom + e.deltaY * 0.0008)); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') focar((foco + 1 + (e.key === 'ArrowRight' ? 1 : 6)) % 7 - 1); });

const camP = V(0, 1.4, 16), camA = V(0, 0.9, 0), tam = new T.Vector2();
const retrato = () => innerWidth / innerHeight < 0.85;
const medir = () => { // no celular em pé, duas fileiras como em foto de grupo
  H.forEach((h, i) => { const f = [0, 2, 5].includes(i), n = f ? [0, 2, 5].indexOf(i) : [1, 3, 4].indexOf(i); if (retrato()) h.raiz.position.set((n - 1) * 1.4 + (f ? -0.3 : 0.35), 0, f ? 0.4 : -1.5); else h.raiz.position.set((i - 2.5) * 1.34, 0, 0); });
  R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.getDrawingBufferSize(tam); alvoR.setSize(tam.x >> 1, tam.y >> 1); chao.material.uniforms.tam.value.copy(tam); }; addEventListener('resize', medir); medir();
const camera = (dt, ja) => {
  const pe = $('acoes').parentElement.offsetHeight / innerHeight, topo = 70 / innerHeight, livre = 1 - pe - topo * 0.6, h = H[foco], tg = Math.tan(cam.fov * Math.PI / 360), a = cam.aspect, d = (h ? Math.max(1.3 / tg / livre, 1.12 / (tg * a)) : Math.max(1.45 / tg / livre, (retrato() ? 2.5 : 4.85) / (tg * a) + (retrato() ? 1 : 0))) * zoom, k = ja ? 1 : 1 - Math.exp(-dt * 5), y = (h ? 1.02 : 1.0) - d * tg * (pe - topo);
  camA.lerp(v3.set(h ? h.raiz.position.x : 0, y, h ? h.raiz.position.z : 0), k); camP.lerp(v3.set(h ? h.raiz.position.x : 0, 1 + d * (!h && retrato() ? 0.3 : 0.09), (h ? h.raiz.position.z : 0) + d), k); cam.position.copy(camP); if (abalo > 0) { abalo -= dt; cam.position.y += Math.sin(abalo * 90) * abalo * 0.12; } cam.lookAt(camA);
};
const passo = dt => {
  if (!correndo && foco < 0 && (prox -= dt) < 0) { const l = H.filter(h => h.acao === 'parado'); l[Math.floor(Math.random() * l.length)]?.tocar('ataque'); prox = 2.6; }
  H.forEach((h, i) => { h.raiz.rotation.y += ((foco < 0 || foco === i ? giroU : 0) + (correndo ? 0.55 : 0) - h.raiz.rotation.y) * (1 - Math.exp(-dt * 10)); const v = foco < 0 || foco === i; h.raiz.visible = v; if (v) h.atualizar(dt); });
  for (let i = vivos.length - 1; i >= 0; i--) { const q = vivos[i]; q.t += dt; const u = q.t / q.dur; if (u >= 1) { fx.remove(q.m); q.m.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); }); vivos.splice(i, 1); } else q.f(q.m, u); }
};
const desenhar = () => {
  palco.scale.y = fx.scale.y = -1; chao.visible = sombra.visible = false; cena.background = null; R.shadowMap.autoUpdate = false; R.setRenderTarget(alvoR); R.setClearColor(0, 0); R.clear(); R.render(cena, cam);
  palco.scale.y = fx.scale.y = 1; chao.visible = sombra.visible = true; cena.background = fundo; R.shadowMap.autoUpdate = true; R.setRenderTarget(null); R.render(cena, cam);
};
let ult = 0; const quadro = ms => { requestAnimationFrame(quadro); const dt = Math.min(0.05, (ms - ult) / 1000 || 0.016); ult = ms; passo(dt); camera(dt); desenhar(); };
window.claude?.hot?.snapshot?.(() => ({ foco })); const ini = d => { focar(Number.isInteger(d?.foco) ? d.foco : -1); camera(0, true); requestAnimationFrame(quadro); }; if (window.claude?.hot?.ready) window.claude.hot.ready(ini); else ini(window.claude?.hot?.data);
window.vitrine = { R, H, focar, correr, passo, camera, desenhar, girar: v => giroU = v };
}
