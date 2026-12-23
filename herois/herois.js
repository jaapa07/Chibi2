// Heróis chibi: modelos 3D feitos só de código, com esqueleto, rosto e animações.
// Uso: const h = Herois.criar('brasa'); cena.add(h.raiz); a cada quadro h.atualizar(dt); h.tocar('ataque')
window.Herois = (() => {
const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const suave = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Materiais: todos ganham um contorno de luz azul, como em render de estúdio ----------
const aro = (m, forca = 0.55, cor = '#4fc8ff') => {
  m.onBeforeCompile = s => {
    s.uniforms.aroCor = { value: new T.Color(cor).multiplyScalar(forca) };
    s.fragmentShader = 'uniform vec3 aroCor;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float aroF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.2);
      totalEmissiveRadiance += aroCor * aroF * (0.45 + 0.55 * normal.y);`);
  };
  return m;
};
const std = (roughness, metalness = 0, x = {}) => new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness, metalness, ...x });
const MAT = {
  pele: aro(std(0.55, 0, { emissive: '#8a3d1e', emissiveIntensity: 0.42, envMapIntensity: 0.45 }), 0.45, '#ff9d7a'), cabelo: aro(std(0.38), 0.6), tecido: aro(std(0.82), 0.5), couro: aro(std(0.5), 0.45),
  metal: aro(std(0.24, 0.92), 0.5), luz: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
};

// ---------- Formas ----------
const esf = (r, n = 22) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
const caps = (r, l, n = 14) => new T.CapsuleGeometry(r, l, 5, n);
const cil = (a, b, h, n = 24) => new T.CylinderGeometry(a, b, h, n);
const tor = (r, t, n = 32) => new T.TorusGeometry(r, t, 10, n);
const lat = (pts, n = 32) => new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(pts.length * 4).map(p => new T.Vector2(Math.max(0, p.x), p.y)), n);
const tubo = (pts, r, n = 28, fechado = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), fechado), n, r, 8, fechado);
const ext = (pts, h, b = 0.012, curvo = false) => {
  const s = new T.Shape(); if (curvo) { s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new T.Vector2(...p))); } else pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p));
  const g = new T.ExtrudeGeometry(s, { depth: h, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -h / 2); return g;
};
const caixa = (w, h, d, b = 0.02) => ext([[-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b], [w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b]], d - 2 * b, b);
const deformar = (g, f) => { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
// Mecha de cabelo: fita grossa que segue uma curva e termina em ponta
const mecha = (pts, w, { chato = 0.5, ini = 0.6, ponta = 0, meio = 0.35, centro = [0, 0, 0] } = {}) => {
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), ns = 18, nr = 12, pos = [], cor = [], idx = [], o = V(...centro);
  for (let i = 0; i <= ns; i++) {
    const t = i / ns, q = c.getPoint(t), tg = c.getTangent(t), n = q.clone().sub(o); n.addScaledVector(tg, -n.dot(tg)).normalize(); const b = tg.clone().cross(n);
    const r = w * (t < meio ? mix(ini, 1, Math.sin(t / meio * PI / 2)) : mix(ponta, 1, Math.pow(Math.cos((t - meio) / (1 - meio) * PI / 2), 0.85)));
    for (let k = 0; k < nr; k++) { const a = k / nr * PI * 2, cr = Math.cos(a), sr = Math.sin(a), h = sr > 0 ? chato * (1 + 0.35 * (1 - Math.abs(cr))) : chato; const v = q.clone().addScaledVector(b, cr * r).addScaledVector(n, sr * r * h); pos.push(v.x, v.y, v.z); const l = mix(0.8, 1.16, t) * (sr > 0.5 ? 1.05 : 0.95); cor.push(l, l, l); }
  }
  for (let i = 0; i < ns; i++) for (let k = 0; k < nr; k++) { const a = i * nr + k, b = i * nr + (k + 1) % nr; idx.push(a, b, a + nr, b, b + nr, a + nr); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
// Aba de pano curva em volta do corpo (saiotes, golas, capas curtas)
const aba = (ang, larg, y0, y1, r0, r1, ponta = 0, z = 0.8) => {
  const nu = 12, nt = 8, pos = [], idx = [], bx = [];
  for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu * 2 - 1, t = j / nt, a = ang + u * larg * (1 + t * 0.12), r = mix(r0, r1, t ** 0.8) + Math.sin(u * 5) * 0.008 * t, y = mix(y0, y1 - ponta * (1 - Math.abs(u)), t);
    pos.push(Math.sin(a) * r, y, Math.cos(a) * r * z); if (j === nt) bx.push([Math.sin(a) * (r + 0.004), y, Math.cos(a) * (r + 0.004) * z]);
  }
  for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.barra = bx; return g;
};

// ---------- Cabeça: unidade 1 = raio do crânio ----------
const cranio = v => {
  const baixo = suave(-0.3, -1, v.y), boch = Math.exp(-((v.y + 0.32) ** 2) / 0.08);
  v.x *= (1.06 + boch * 0.05) * (1 - baixo * 0.3); v.z *= (v.z > 0 ? 0.94 : 1) * (1 - baixo * 0.12); v.y *= v.y < 0 ? 0.92 : 1;
};
const faixaRosto = { phi: 1.08, t0: 0.82, dt: 1.6 };
const desenharRosto = (h, lado) => {
  const c = document.createElement('canvas'); c.width = c.height = lado; const g = c.getContext('2d'), m = lado / 2;
  const f = h.rosto, tinta = '#24161c'; g.lineCap = g.lineJoin = 'round';
  for (let e = 0; e < 4; e++) { // 0 normal, 1 piscada, 2 riso, 3 grito de ataque
    g.save(); g.beginPath(); g.rect((e % 2) * m, (e >> 1) * m, m, m); g.clip(); g.translate((e % 2 + 0.5) * m, ((e >> 1) + 0.5) * m); g.scale(m / 2.16, m / 1.6); // unidades em radianos, y para baixo
    const bravo = f.bravo && e !== 2 || e === 3;
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      const bl = g.createRadialGradient(0.62, 0.34, 0, 0.62, 0.34, 0.2); bl.addColorStop(0, `rgba(240,80,70,${f.corado || 0.35})`); bl.addColorStop(1, 'rgba(240,80,70,0)'); g.fillStyle = bl; g.fillRect(0.35, 0.1, 0.6, 0.5);
      g.translate(0.43, 0.06); g.strokeStyle = g.fillStyle = tinta;
      const p0 = [-0.2, bravo ? 0.02 : 0], c0 = [bravo ? -0.02 : -0.04, bravo ? -0.27 : -0.36], p1 = [0.22, bravo ? -0.12 : -0.05];
      if (e === 1 || e === 2) {
        const k = e === 2 ? -0.2 : 0.14, y = e === 2 ? 0.07 : 0.06; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.2, y); g.quadraticCurveTo(0, y + k * 1.5, 0.21, y - (e === 1 ? 0.03 : 0)); g.stroke();
        if (f.cilios) { g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.19, y); g.lineTo(0.27, y - 0.06); g.stroke(); }
      } else {
        const forma = () => { g.beginPath(); g.moveTo(...p0); g.quadraticCurveTo(...c0, ...p1); g.bezierCurveTo(0.23, 0.16, 0.12, 0.25, 0.01, 0.25); g.bezierCurveTo(-0.12, 0.25, -0.21, 0.16, ...p0); g.closePath(); };
        g.save(); forma(); g.clip(); g.fillStyle = '#fff'; g.fillRect(-0.5, -0.5, 1, 1);
        const x = -0.012, y = 0.035, r = 0.172; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f.escuro; g.fill();
        const ir = g.createLinearGradient(0, y - r, 0, y + r); ir.addColorStop(0.1, f.escuro); ir.addColorStop(0.55, f.olho); ir.addColorStop(1, f.claro); g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.fillStyle = ir; g.fill();
        g.strokeStyle = f.claro; g.globalAlpha = 0.5; g.lineWidth = 0.011; for (let i = 0; i < 16; i++) { const a = 0.3 + i / 16 * 2.6; g.beginPath(); g.moveTo(x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09); g.lineTo(x + Math.cos(a) * 0.137, y + Math.sin(a) * 0.137); g.stroke(); } g.globalAlpha = 1;
        g.beginPath(); g.ellipse(x, y, 0.07, 0.08, 0, 0, 7); g.fillStyle = '#0b1118'; g.fill();
        const sm = g.createLinearGradient(0, -0.22, 0, 0.02); sm.addColorStop(0, 'rgba(20,20,50,.75)'); sm.addColorStop(1, 'rgba(20,20,50,0)'); g.fillStyle = sm; g.fillRect(-0.5, -0.5, 1, 1);
        g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-0.06 * s + x, -0.045, 0.045, 0.052, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0.075 * s + x, 0.12, 0.022, 0, 7); g.fill();
        g.fillStyle = tinta; g.beginPath(); g.moveTo(p0[0] - 0.02, p0[1] + 0.03); g.quadraticCurveTo(c0[0], c0[1] - 0.035, p1[0] + 0.06, p1[1] - 0.05); g.lineTo(p1[0] + 0.01, p1[1] + 0.06); g.quadraticCurveTo(c0[0] + 0.03, c0[1] + 0.055, p0[0], p0[1] + 0.03); g.fill();
        if (f.cilios) for (const [a, b] of [[0.17, -0.12], [0.215, -0.06]]) { g.beginPath(); g.moveTo(a - 0.03, b); g.lineTo(a + 0.1, b - 0.075); g.lineTo(a + 0.02, b + 0.035); g.fill(); }
        g.strokeStyle = tinta; g.globalAlpha = 0.55; g.lineWidth = 0.014; g.beginPath(); g.moveTo(0.17, 0.17); g.quadraticCurveTo(0.08, 0.265, -0.06, 0.245); g.stroke(); g.globalAlpha = 1;
      }
      g.fillStyle = f.sobr; const sb = bravo ? [[-0.27, -0.14], [0.05, -0.33], [0.28, -0.35], [0.02, -0.235]] : [[-0.19, -0.33], [0.04, -0.45], [0.24, -0.33], [0.04, -0.385]], q = f.grossa || 1;
      g.beginPath(); g.moveTo(sb[0][0], sb[0][1] - 0.035 * q); g.quadraticCurveTo(sb[1][0], sb[1][1] - 0.02 * q, ...sb[2]); g.quadraticCurveTo(sb[3][0], sb[3][1] + 0.02 * q, sb[0][0] + 0.01, sb[0][1] + 0.045 * q); g.closePath(); g.fill();
      g.restore();
      if (f.sardas) { g.fillStyle = 'rgba(150,70,40,.5)'; for (const [x, y] of [[0.5, 0.36], [0.58, 0.4], [0.66, 0.35]]) { g.beginPath(); g.arc(x * s, y, 0.014, 0, 7); g.fill(); } }
    }
    const ab = e === 2 || e === 3 || (e === 0 && f.sorriso) || (e === 1 && f.sorriso);
    if (ab) {
      const w = e === 3 ? 0.13 : 0.17, a = e === 3 ? 0.17 : 0.2; g.beginPath(); if (e === 3) { g.moveTo(-w, 0.42); g.quadraticCurveTo(0, 0.34, w, 0.42); g.quadraticCurveTo(w * 1.1, 0.42 + a, 0, 0.42 + a); g.quadraticCurveTo(-w * 1.1, 0.42 + a, -w, 0.42); } else { g.moveTo(-w, 0.38); g.quadraticCurveTo(0, 0.42, w, 0.38); g.bezierCurveTo(w, 0.38 + a * 1.25, -w, 0.38 + a * 1.25, -w, 0.38); }
      g.fillStyle = '#7c1f2a'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7f86'; g.beginPath(); g.ellipse(0, 0.6, 0.11, 0.07, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(-0.2, 0.36, 0.4, 0.065); g.restore(); g.strokeStyle = '#5a1a20'; g.lineWidth = 0.014; g.stroke();
    } else { g.strokeStyle = '#8b3a34'; g.lineWidth = 0.026; g.beginPath(); g.moveTo(-0.075, bravo ? 0.45 : 0.44); g.quadraticCurveTo(0, bravo ? 0.42 : 0.455, 0.075, bravo ? 0.45 : 0.44); g.stroke(); }
    g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.repeat.set(0.5, 0.5); t.anisotropy = 8; return t;
};

// ---------- Esqueleto ----------
const L1 = 0.19, L2 = 0.19, C1 = 0.23, C2 = 0.18, PE = 0.09, OMBRO = [0.205, 0.335], NEUTRA = {
  q: [0, 0, 0], t: [0, 0, 0], c: [0, 0, 0], mD: [-0.36, 0.08, 0.08], mE: [0.36, 0.08, 0.08], aD: [0, 0, 1], aE: [0, 0, 1], pD: [-0.16, 0, 0], pE: [0.16, 0, 0], g: [0], cr: [0]
};
const base = new T.Matrix4(), eX = V(), eY = V(), eZ = V();
const orientar = (q, y, frente) => { eY.copy(y).normalize(); eX.crossVectors(eY, frente); if (eX.lengthSq() < 1e-5) eX.set(1, 0, 0); eX.normalize(); eZ.crossVectors(eX, eY); return q.setFromRotationMatrix(base.makeBasis(eX, eY, eZ)); };
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), d = V(), polo = V(), a1 = V(), a2 = V();
// Cinemática inversa de dois ossos: a pose diz só onde a mão ou o pé está
const ik = (sup, inf, alvo, l1, l2, dir, sinal) => {
  d.copy(alvo).sub(sup.position); const L = clamp(d.length(), 0.06, (l1 + l2) * 0.998); d.normalize();
  polo.copy(dir).addScaledVector(d, -dir.dot(d)).normalize(); const co = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), si = Math.sqrt(1 - co * co);
  a1.copy(d).multiplyScalar(co).addScaledVector(polo, si); a2.copy(d).multiplyScalar(L).addScaledVector(a1, -l1).normalize(); polo.multiplyScalar(sinal);
  orientar(q1, a1.negate(), polo); orientar(q2, a2.negate(), polo); sup.quaternion.copy(q1); inf.quaternion.copy(q1.invert().multiply(q2)); return q2;
};

class Heroi {
  constructor(id, def, lado) {
    Object.assign(this, { id, def, nome: def.nome, raiz: new T.Group(), j: {}, balde: new Map(), t: Math.random() * 9, acao: 'parado', ta: 0, caps: [], pose: structuredClone({ ...NEUTRA, ...def.parado }), girando: [], efeito: null });
    const no = (n, pai, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); (pai || this.raiz).add(g); return this.j[n] = g; };
    const q = no('quadril', null, 0, 0.5), t = no('tronco', q), cb = no('cabeca', t, 0, 0.39), cr = no('cr', cb, 0, 0.4, 0.02); cr.scale.setScalar(0.43);
    for (const [s, k] of [[-1, 'D'], [1, 'E']]) { const o = no('braco' + k, t, s * OMBRO[0], OMBRO[1]), co = no('ante' + k, o, 0, -L1), m = no('mao' + k, co, 0, -L2); no('arma' + k, m); const p = no('coxa' + k, q, s * 0.1, 0), jo = no('perna' + k, p, 0, -C1); no('pe' + k, jo, 0, -C2); }
    this.corpo(); def.montar(this); this.fundir(); this.fazerRosto(lado);
    this.raiz.traverse(o => { if (o.isMesh && !o.userData.semSombra) o.castShadow = o.receiveShadow = true; });
  }
  // Guarda a peça; peças da mesma junta e material viram uma malha só
  p(junta, mat, geo, cor, pos = [0, 0, 0], rot = [0, 0, 0], esc = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, c = new T.Color(cor), old = g.attributes.color, a = new Float32Array(n * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox, alt = max.y - min.y || 1, pp = g.attributes.position;
    for (let i = 0; i < n; i++) { const l = mat === 'luz' ? 1 : old ? 1 : mix(0.84, 1.06, (pp.getY(i) - min.y) / alt); a[i * 3] = c.r * l * (old ? old.getX(i) : 1); a[i * 3 + 1] = c.g * l * (old ? old.getY(i) : 1); a[i * 3 + 2] = c.b * l * (old ? old.getZ(i) : 1); }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.applyMatrix4(new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(esc) ? V(...esc) : V(esc, esc, esc)));
    const k = junta + '|' + mat; if (!this.balde.has(k)) this.balde.set(k, []); this.balde.get(k).push(g); return this;
  }
  fundir() {
    for (const [k, gs] of this.balde) {
      const [junta, mat] = k.split('|'), out = new T.BufferGeometry(), n = gs.reduce((s, g) => s + g.attributes.position.count, 0);
      for (const at of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of gs) { a.set(g.attributes[at].array, o); o += g.attributes[at].array.length; } out.setAttribute(at, new T.BufferAttribute(a, 3)); }
      const m = new T.Mesh(out, MAT[mat]); if (mat === 'luz') m.userData.semSombra = true; this.j[junta].add(m);
    }
    this.balde.clear();
  }
  corpo() {
    const { pele, calca, bota, camisa, luva, sola = '#2a1a14', cano = bota } = this.def.cores, f = this.def.largo || 1;
    this.p('cabeca', 'pele', cil(0.06, 0.07, 0.12), pele, [0, -0.01, 0]);
    this.p('tronco', 'tecido', lat([[0.001, -0.06], [0.12, -0.05], [0.128, 0.06], [0.15, 0.2], [0.168, 0.3], [0.12, 0.375], [0.06, 0.4]]), camisa, [0, 0, 0], [0, 0, 0], [f, 1, 0.8 * f]);
    for (const k of ['D', 'E']) {
      const s = k === 'D' ? -1 : 1;
      this.p('coxa' + k, 'tecido', caps(0.088 * f, 0.13), calca, [0, -0.1, 0]); this.p('perna' + k, 'tecido', esf(0.086 * f), calca, [0, 0, 0.004]);
      this.p('perna' + k, 'couro', lat([[0.07, -0.18], [0.078, -0.11], [0.1, -0.02], [0.094, -0.01]], 20), cano); this.p('perna' + k, 'couro', tor(0.094, 0.018, 20), cano, [0, -0.025, 0], [PI / 2, 0, 0]);
      const pe = deformar(esf(0.1, 24), v => { v.z *= 1.55; v.x *= 1 + v.z * 0.7; if (v.y < -0.055) v.y = -0.055; if (v.z > 0) v.y *= 1.05 - v.z * 0.9; });
      this.p('pe' + k, 'couro', pe, bota, [0, -0.015, 0.035]); this.p('pe' + k, 'couro', deformar(cil(0.104, 0.104, 0.028, 26), v => { v.z *= 1.55; v.x *= 1 + v.z * 0.7; }), sola, [0, -0.076, 0.035]);
      this.p('braco' + k, 'tecido', caps(0.062, 0.12), this.def.cores.manga || camisa, [0, -0.08, 0]); this.p('ante' + k, 'pele', caps(0.052, 0.12), this.def.cores.ante || pele, [0, -0.08, 0]);
      // mão: palma, quatro dedos fechados e polegar
      this.p('mao' + k, 'couro', esf(0.07), luva, [0, -0.01, 0], [0, 0, 0], [0.82, 1, 1]);
      for (let i = 0; i < 4; i++) this.p('mao' + k, 'couro', caps(0.021, 0.036, 8), luva, [-s * 0.03, -0.055, -0.042 + i * 0.029], [0, 0, s * 1.1]);
      this.p('mao' + k, 'couro', caps(0.023, 0.04, 8), luva, [-s * 0.035, 0.0, 0.055], [0.9, 0, 0]);
    }
  }
  fazerRosto(lado) {
    const { phi, t0, dt } = faixaRosto, g = deformar(new T.SphereGeometry(1.004, 40, 34, PI / 2 - phi, phi * 2, t0, dt), cranio);
    this.mapa = desenharRosto(this.def, lado); const m = new T.Mesh(g, aro(new T.MeshStandardMaterial({ map: this.mapa, transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0)); m.userData.semSombra = true; this.j.cr.add(m); this.expr = -1;
  }
  cabeca(orelhas = true) {
    const pl = this.def.cores.pele; this.p('cr', 'pele', deformar(esf(1, 48), cranio), pl); this.p('cr', 'pele', esf(0.07, 14), pl, [0, -0.2, 0.93], [0.2, 0, 0], [0.9, 0.8, 0.8]);
    if (orelhas) for (const s of [-1, 1]) { this.p('cr', 'pele', esf(0.22, 20), pl, [s * 1.08, -0.12, -0.05], [0, s * 0.5, s * -0.12], [0.55, 1.05, 0.75]); this.p('cr', 'pele', esf(0.13, 14), new T.Color(pl).multiplyScalar(0.72), [s * 1.15, -0.13, 0.05], [0, s * 0.5, 0], [0.45, 1, 0.6]); }
  }
  calota(cor, r = 1.07, abre = 1.72) { this.p('cr', 'cabelo', deformar(new T.SphereGeometry(r, 40, 26, 0, PI * 2, 0, abre).rotateX(-0.75), cranio), new T.Color(cor).multiplyScalar(0.86)); }
  // Camadas de mechas curtas descendo do topo até a nuca
  nuca(cor) { const l = []; for (const [n, e0, e1, e2, w] of [[7, 1.15, 0.65, 0.12, 0.34], [8, 0.6, 0.1, -0.5, 0.32]]) for (let i = 0; i < n; i++) { const a = PI + (i / (n - 1) - 0.5) * 2.7 + (n % 2 ? 0 : 0.1), q = (e, r, d = 0) => [Math.sin(a + d) * Math.cos(e) * r * 1.05, Math.sin(e) * r, Math.cos(a + d) * Math.cos(e) * r]; l.push([w, [q(e0, 0.98), q(e1, 1.13), q(e2, 1.2, 0.08), q(e2 - 0.35, 1.22, 0.16)]]); } this.mechas(cor, l); }
  mechas(cor, lista, o) { for (const [w, pts, x] of lista) this.p('cr', 'cabelo', mecha(pts, w, { ...o, ...x }), cor); }
  cinto(cor, y = 0.05, r = 0.138, ouro = '#ffc24a') {
    const f = this.def.largo || 1; this.p('tronco', 'couro', cil(r * f, r * f * 1.02, 0.055, 32), cor, [0, y, 0], [0, 0, 0], [1, 1, 0.84]);
    this.p('tronco', 'metal', caixa(0.085, 0.075, 0.03, 0.01), ouro, [0, y, r * f * 0.86]); this.p('tronco', 'couro', caixa(0.045, 0.036, 0.034, 0.006), cor, [0, y, r * f * 0.88]);
  }
  saia(cor, barra, l) { for (const a of l) { const g = aba(...a); this.p('quadril', 'tecido', g, cor); if (barra) this.p('quadril', 'metal', tubo(g.barra, 0.0085, 24), barra); } }
  bracelete(k, cor, friso) { this.p('ante' + k, 'couro', lat([[0.058, -0.165], [0.064, -0.13], [0.078, -0.05], [0.074, -0.04]], 20), cor); if (friso) for (const y of [-0.155, -0.05]) this.p('ante' + k, 'metal', tor(y < -0.1 ? 0.063 : 0.077, 0.01, 20), friso, [0, y, 0], [PI / 2, 0, 0]); }
  ombreira(k, cor, friso, r = 0.105, mat = 'metal') { const s = k === 'D' ? -1 : 1; this.p('braco' + k, mat, new T.SphereGeometry(r, 24, 12, 0, PI * 2, 0, 1.45), cor, [s * 0.015, -0.015, 0], [0, 0, -s * 0.45], [1.05, 0.9, 1.05]); this.p('braco' + k, 'metal', tor(r * 1.04, 0.012, 28), friso, [s * 0.015 + s * 0.005, -0.022, 0], [PI / 2, s * 0.45, 0]); }
  capuz(cor, friso, bico = 0.5) {
    const ab = 0.98, f = v => { const c = Math.max(0, v.y * 0.6 - v.z * 0.62), b = suave(0, -1.1, v.y), fr = suave(0.1, 0.7, v.z); v.multiplyScalar(1 + bico * c ** 3 * 0.45); v.x *= 1.06 - b * 0.16 * fr; v.y += 0.02 + 0.2 * fr * Math.exp(-v.x * v.x * 5) * suave(0.4, 1, v.y); v.z += 0.14 * fr * suave(-0.2, 0.7, v.y); };
    const g = new T.SphereGeometry(1.19, 44, 26, 0, PI * 2, ab, PI - ab).rotateX(PI / 2); this.p('cr', 'tecido', deformar(g, f), cor);
    const bd = []; for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, v = V(Math.cos(a) * Math.sin(ab), Math.sin(a) * Math.sin(ab), Math.cos(ab)).multiplyScalar(1.19); f(v); bd.push([v.x, v.y, v.z]); }
    this.p('cr', 'tecido', tubo(bd, 0.045, 90, true), friso);
    this.p('tronco', 'tecido', aba(0, PI, 0.42, 0.27, 0.12, 0.27, 0.02, 0.85), cor); this.p('tronco', 'tecido', tubo(aba(0, PI, 0.42, 0.27, 0.12, 0.27, 0.02, 0.85).barra, 0.012, 40), friso);
  }
  capa(cor, friso, comp = 0.62, larg = 0.95) {
    const nu = 14, nt = 14, g = new T.PlaneGeometry(1, 1, nu, nt), c = [], a = new T.Color(cor), b = new T.Color(friso || cor);
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) { const q = j === nt || i === 0 || i === nu ? b : a, l = mix(0.75, 1.1, j / nt); c.push(q.r * l, q.g * l, q.b * l); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, MAT.tecido); m.frustumCulled = false; this.j.tronco.add(m); this.caps.push({ g, nu, nt, comp, larg });
  }
  brilho(junta, cor, tam, pos) {
    if (!Heroi.halo) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); Heroi.halo = new T.CanvasTexture(c); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: Heroi.halo, color: cor, depthWrite: false, transparent: true, opacity: 0.75 })); s.scale.setScalar(tam); s.position.set(...pos); this.j[junta].add(s); return s;
  }
  tocar(acao) { this.acao = acao; this.ta = 0; this.bateu = false; }
  atualizar(dt) {
    this.t += dt; this.ta += dt; const { def, t, ta, pose, j } = this, r = calmo ? 0 : 1, alvo = { ...NEUTRA, ...def.parado }, s = Math.sin(t * 2.2) * r; let vel = 9, e = 0, vento = 0.12;
    const soma = (k, ...v) => alvo[k] = alvo[k].map((x, i) => x + (v[i] || 0));
    if (this.acao === 'correr') {
      const f = t * 12, co = Math.cos(f), se = Math.sin(f); Object.assign(alvo, def.correr || {}); vel = 26; vento = 0.55;
      alvo.pD = [-0.09, Math.max(0, se) * 0.17, co * 0.21]; alvo.pE = [0.09, Math.max(0, -se) * 0.17, -co * 0.21]; alvo.q = [0, -0.03 + Math.abs(Math.cos(f)) * 0.05, 0]; alvo.t = [0.24, co * 0.16 + (def.corre?.[1] || 0), 0]; alvo.c = [-0.16, -co * 0.1 - (def.corre?.[1] || 0) * 0.9, 0]; soma('mD', 0, 0, -co * 0.13); soma('mE', 0, 0, co * 0.13);
    } else if (this.acao === 'ataque') {
      const q = def.ataque.passos; let k = null; for (const p of q) if (ta >= p[0]) k = p; if (k) Object.assign(alvo, k[1]); vel = 17; e = ta > 0.12 && ta < def.ataque.fim - 0.25 ? 3 : 0; vento = 0.35;
      if (!this.bateu && ta >= def.ataque.golpe) { this.bateu = true; this.efeito?.(this, def.ataque.efeito); } if (ta > def.ataque.fim) this.tocar('parado');
    } else if (this.acao === 'vitoria') {
      const u = (ta % 0.72) / 0.72, h = Math.sin(Math.min(1, u * 1.35) * PI) * 0.3 * r, no = h > 0.02; vel = 20; e = 2; vento = 0.3;
      Object.assign(alvo, def.vitoria || { mD: [-0.5, 0.5, 0.12], mE: [0.5, 0.5, 0.12], aD: [-0.3, 1, 0], aE: [0.3, 1, 0] }); alvo.t = [-0.06, 0, Math.sin(ta * 8.7) * 0.07 * r]; alvo.c = [-0.1, 0, Math.sin(ta * 8.7) * 0.09 * r];
      alvo.q = [0, h - (no ? 0 : 0.05), 0]; alvo.pD = [-0.17, h * 1.15, no ? -0.1 : 0]; alvo.pE = [0.17, h * 0.85, no ? -0.04 : 0]; if (ta > 2.9) this.tocar('parado');
    } else {
      soma('q', 0, s * 0.008); soma('mD', 0, s * 0.012); soma('mE', 0, s * 0.012); soma('c', s * 0.018, Math.sin(t * 0.7) * 0.07 * r, Math.sin(t * 1.1) * 0.02 * r); if (def.rosto.sorriso && t % 7 < 2.6) e = 2;
    }
    if (e === 0 && t % 3.9 < 0.13) e = 1;
    if (e !== this.expr) { this.expr = e; this.mapa.offset.set((e % 2) * 0.5, e < 2 ? 0.5 : 0); }
    const k = 1 - Math.exp(-dt * vel); for (const n in pose) for (let i = 0; i < pose[n].length; i++) pose[n][i] += (alvo[n][i] - pose[n][i]) * k;
    this.posar(vento * r);
  }
  posar(vento) {
    const { j, pose: p, t } = this, v = V(), f = this.def.largo || 1; j.quadril.position.set(p.q[0], 0.485 + p.q[1], p.q[2]); j.quadril.rotation.y = p.g[0]; j.tronco.rotation.set(...p.t); j.cabeca.rotation.set(...p.c);
    for (const k of ['D', 'E']) {
      const s = k === 'D' ? -1 : 1, m = p['m' + k], qm = ik(j['braco' + k], j['ante' + k], v.set(m[0], m[1], m[2]), L1, L2, V(s * 0.45, -0.6, -0.65), -1).clone();
      const a = p['a' + k]; v.set(a[0], a[1], a[2]).normalize(); const fr = this.def.cima?.[k] ? V(0, 1, 0) : V(0, 0, 1); if (Math.abs(v.dot(fr)) > 0.97) fr.set(0, 0.8, 0.6);
      eZ.copy(v); eX.crossVectors(fr, eZ).normalize(); eY.crossVectors(eZ, eX); q1.setFromRotationMatrix(base.makeBasis(eX, eY, eZ)); j['arma' + k].quaternion.copy(qm.invert().multiply(q1)); j['arma' + k].position.set(0, -0.03, 0);
      const pe = p['p' + k]; v.set(pe[0] * f - p.q[0], pe[1] + PE - 0.485 - p.q[1], pe[2] - p.q[2]); const qp = ik(j['coxa' + k], j['perna' + k], v, C1, C2, V(s * 0.25, 0, 1), 1).clone(); const inc = clamp(pe[1] * 3.2, 0, 0.8);
      j['pe' + k].quaternion.copy(qp.invert().multiply(q1.setFromEuler(new T.Euler(inc, s * 0.32, 0))));
    }
    for (const c of this.caps) {
      const a = c.g.attributes.position; let i = 0;
      for (let y = 0; y <= c.nt; y++) for (let x = 0; x <= c.nu; x++) { const u = x / c.nu * 2 - 1, q = y / c.nt, an = u * (c.larg + q * 0.12), o = Math.sin(q * 5 - t * (3 + vento * 9) + u * 1.6) * q * (0.015 + vento * 0.07), rr = 0.185 + q * 0.17 + o + Math.cos(u * 9) * 0.014 * q; a.setXYZ(i++, Math.sin(an) * rr * 1.2, 0.37 - q * c.comp * (1 - vento * 0.32), -Math.cos(an) * rr - q * vento * 0.42); }
      a.needsUpdate = true; c.g.computeVertexNormals();
    }
    this.aoPosar?.(t);
  }
}

// ---------- Armas (apontam para +z) ----------
const deitar = g => g.rotateX(PI / 2);
const lamina = (w, l, ponta) => [[-w * 0.42, 0], [-w * 0.5, l * 0.3], [-w * 0.46, l - ponta], [0, l], [w * 0.46, l - ponta], [w * 0.5, l * 0.3], [w * 0.42, 0]];
const ouro = '#ffbf45', aco = '#cfd8e4', acoE = '#7d8797';
const escudoF = (k = 1) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([0.27 * k * (t < 0.45 ? 1 - 0.05 * t : Math.cos((t - 0.45) / 0.55 * PI / 2) ** 0.8), 0.27 * k - t * 0.68 * k]); } return [[0, 0.33 * k], ...p, ...p.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; };
const curvar = g => deformar(g, v => { v.z -= v.x * v.x * 1.1; });

// ---------- Os seis heróis ----------
const DEF = {
  brasa: {
    nome: 'Brasa', classe: 'Espadachim', cor: '#ff6a2b', golpe: 'Corte cruzado',
    rosto: { olho: '#1aa6b4', escuro: '#0c4a5c', claro: '#7ff0ec', sobr: '#a8380e', bravo: 1, grossa: 1.5 },
    cores: { pele: '#ffcfa8', calca: '#33292b', bota: '#7a4426', cano: '#8d5230', camisa: '#efe4d2', luva: '#5b3524' },
    parado: { mD: [-0.44, 0.1, 0.12], aD: [-0.66, -0.4, 0.22], mE: [0.4, 0.17, 0.2], pD: [-0.22, 0, 0.05], pE: [0.23, 0, -0.03], t: [0.05, 0.1, 0], c: [0.03, -0.08, 0] },
    correr: { mD: [-0.4, 0.14, -0.05], aD: [-0.35, -0.1, -1], mE: [0.33, 0.18, 0.12] },
    ataque: { golpe: 0.3, fim: 1.05, efeito: 'corte', passos: [[0, { mD: [-0.42, 0.52, -0.1], aD: [-0.5, 0.9, -0.5], t: [-0.08, -0.55, 0], pE: [0.2, 0, 0.16], c: [0, 0.45, 0] }], [0.27, { mD: [0.12, 0.1, 0.37], aD: [0.9, -0.35, 0.55], t: [0.2, 0.6, 0], pE: [0.2, 0, 0.26], pD: [-0.2, 0, -0.16], q: [0, -0.07, 0.1], c: [-0.1, -0.5, 0] }], [0.62, { mD: [-0.42, 0.22, 0.2], aD: [-1, 0.1, 0.3], t: [0.1, -0.5, 0], pE: [0.2, 0, 0.26], pD: [-0.2, 0, -0.16], q: [0, -0.07, 0.1], c: [-0.1, 0.4, 0] }]] },
    vitoria: { mD: [-0.5, 0.48, 0.1], aD: [-0.15, 1, 0], mE: [0.44, 0.3, 0.2] },
    montar(h) {
      const lr = '#f4661c', p = '#5b3524'; h.cabeca(); h.calota(lr); h.nuca(lr);
      h.mechas(lr, [
        [0.3, [[0.3, 0.98, 0.2], [0.05, 0.98, 0.72], [-0.32, 0.62, 0.96], [-0.62, 0.22, 0.92]]], [0.27, [[0.4, 0.95, 0.25], [0.3, 0.88, 0.8], [0.06, 0.6, 1.02], [-0.2, 0.32, 1.03]]], [0.25, [[0.5, 0.9, 0.2], [0.62, 0.78, 0.7], [0.5, 0.52, 0.95], [0.28, 0.3, 1.02]]], [0.25, [[0.6, 0.8, 0.1], [0.92, 0.6, 0.5], [0.95, 0.25, 0.62], [0.82, -0.12, 0.72]]], [0.25, [[-0.4, 0.9, 0.2], [-0.8, 0.7, 0.55], [-1, 0.3, 0.55], [-0.98, -0.15, 0.6]]],
        [0.36, [[0.25, 0.85, 0.2], [0.05, 1.32, 0.3], [-0.45, 1.6, 0.25], [-1, 1.72, 0.1]]], [0.36, [[0.4, 0.85, -0.1], [0.32, 1.38, 0.02], [-0.05, 1.78, 0], [-0.5, 2.05, -0.1]]], [0.32, [[0.5, 0.8, -0.05], [0.78, 1.2, 0], [0.78, 1.5, 0], [0.55, 1.85, -0.05]]], [0.34, [[-0.3, 0.8, 0], [-0.75, 1.1, 0.1], [-1.15, 1.2, 0.05], [-1.62, 1.12, 0]]], [0.3, [[-0.6, 0.6, -0.1], [-1.05, 0.7, 0], [-1.35, 0.6, 0], [-1.62, 0.35, 0]]], [0.3, [[0.65, 0.65, -0.2], [1.08, 0.85, -0.15], [1.3, 0.95, -0.2], [1.5, 1.2, -0.25]]], [0.28, [[0.8, 0.3, -0.3], [1.12, 0.35, -0.3], [1.3, 0.2, -0.35], [1.42, -0.05, -0.35]]],
        [0.36, [[0, 0.8, -0.5], [-0.1, 1.15, -0.95], [-0.4, 1.3, -1.25], [-0.8, 1.25, -1.5]]], [0.36, [[0.3, 0.5, -0.7], [0.4, 0.6, -1.15], [0.4, 0.5, -1.4], [0.5, 0.2, -1.65]]], [0.34, [[-0.4, 0.4, -0.7], [-0.6, 0.35, -1.1], [-0.8, 0.1, -1.25], [-1, -0.25, -1.3]]], [0.32, [[0, 0, -0.9], [0.05, -0.2, -1.15], [0, -0.55, -1.15], [-0.1, -0.95, -1.1]]], [0.28, [[0.6, 0, -0.7], [0.75, -0.25, -0.85], [0.75, -0.55, -0.85], [0.7, -0.9, -0.8]]], [0.28, [[-0.6, 0, -0.7], [-0.8, -0.25, -0.8], [-0.8, -0.55, -0.8], [-0.75, -0.9, -0.75]]]
      ]);
      h.capa('#c9281f', '#8f1512', 0.6); h.p('tronco', 'tecido', tor(0.12, 0.05, 28), '#d63226', [0, 0.355, 0.01], [PI / 2 - 0.15, 0, 0], [1.15, 1, 0.9]); h.p('tronco', 'tecido', mecha([[0.03, 0.34, 0.13], [0.08, 0.27, 0.17], [0.1, 0.17, 0.17]], 0.06, { ponta: 0.4 }), '#d63226');
      h.p('tronco', 'couro', tubo([[-0.17, 0.33, 0.04], [-0.08, 0.27, 0.13], [0.05, 0.14, 0.132], [0.13, 0.06, 0.07]], 0.017), '#7a4426'); h.p('tronco', 'metal', caixa(0.055, 0.055, 0.02, 0.008), ouro, [-0.045, 0.235, 0.145], [0, 0, 0.7]);
      h.cinto('#7a4426'); h.saia('#efe4d2', null, [[0.62, 0.5, 0.05, -0.12, 0.13, 0.2], [-0.62, 0.5, 0.05, -0.12, 0.13, 0.2], [PI, 1.3, 0.05, -0.1, 0.13, 0.19]]); h.p('tronco', 'couro', caixa(0.075, 0.08, 0.05, 0.015), '#8d5230', [0.12, 0.0, 0.09], [0, 0.6, 0]);
      for (const k of 'DE') { h.bracelete(k, '#6b3f27', '#9a6237'); h.p('perna' + k, 'metal', ext([[0, 0.06], [0.05, 0.02], [0, -0.06], [-0.05, 0.02]], 0.02), ouro, [0, -0.03, 0.095]); }
      h.p('armaD', 'metal', deitar(ext(lamina(0.19, 0.82, 0.18), 0.02, 0.018)), '#eef2f6', [0, 0, 0.1]); h.p('armaD', 'metal', deitar(ext(lamina(0.075, 0.6, 0.1), 0.05, 0.006)), '#ffd98a', [0, 0, 0.12]);
      h.p('armaD', 'metal', deitar(ext([[-0.17, 0.03], [-0.13, -0.035], [0.13, -0.035], [0.17, 0.03], [0.07, 0.05], [0, 0.09], [-0.07, 0.05]], 0.05)), ouro, [0, 0, 0.09]); h.p('armaD', 'luz', new T.OctahedronGeometry(0.04), '#4ff2e0', [0, 0.045, 0.11]); h.p('armaD', 'couro', deitar(cil(0.026, 0.026, 0.2, 12)), '#4a2a1c'); h.p('armaD', 'metal', esf(0.04, 14), ouro, [0, 0, -0.12]);
    }
  },
  vulto: {
    nome: 'Vulto', classe: 'Ladino', cor: '#a35bff', golpe: 'Lâminas gêmeas',
    rosto: { olho: '#17b9c4', escuro: '#0a4450', claro: '#8dfff6', sobr: '#2b2530', bravo: 1, grossa: 1.6, corado: 0.12 },
    cores: { pele: '#d9a27c', calca: '#2b2733', bota: '#3a3341', cano: '#4a4152', camisa: '#37313f', luva: '#2a2530', ante: '#37313f' },
    parado: { mD: [-0.42, 0.1, 0.16], aD: [-0.45, -0.7, 0.5], mE: [0.42, 0.1, 0.16], aE: [0.45, -0.7, 0.5], pD: [-0.2, 0, 0.08], pE: [0.2, 0, -0.06], q: [0, -0.025, 0], t: [0.12, 0, 0], c: [-0.06, 0, 0] },
    correr: { mD: [-0.36, 0.1, -0.16], aD: [-0.3, -0.2, -1], mE: [0.36, 0.1, -0.16], aE: [0.3, -0.2, -1] },
    ataque: { golpe: 0.24, fim: 0.95, efeito: 'duplo', passos: [[0, { mD: [-0.46, 0.42, -0.08], aD: [-0.6, 0.7, 0.2], mE: [0.46, 0.42, -0.08], aE: [0.6, 0.7, 0.2], t: [-0.1, 0, 0], q: [0, -0.06, -0.05] }], [0.22, { mD: [0.14, 0.16, 0.36], aD: [0.9, -0.3, 0.7], mE: [-0.14, 0.24, 0.36], aE: [-0.9, -0.3, 0.7], t: [0.3, 0, 0], c: [-0.25, 0, 0], q: [0, -0.1, 0.14], pD: [-0.18, 0, 0.26], pE: [0.18, 0, -0.18] }], [0.52, { mD: [-0.46, 0.2, 0.18], aD: [-1, 0, 0.4], mE: [0.46, 0.2, 0.18], aE: [1, 0, 0.4], t: [0.22, 0, 0], c: [-0.18, 0, 0], q: [0, -0.1, 0.14], pD: [-0.18, 0, 0.26], pE: [0.18, 0, -0.18] }]] },
    montar(h) {
      const cz = '#e6ebf2', r = '#a13fd6'; h.cabeca(false); h.calota(cz, 1.05);
      h.mechas(cz, [[0.27, [[0.25, 0.98, 0.4], [0.02, 0.86, 0.86], [-0.28, 0.55, 1.02], [-0.6, 0.24, 0.96]]], [0.25, [[0.3, 0.98, 0.4], [0.28, 0.8, 0.86], [0.12, 0.5, 1.05], [-0.1, 0.24, 1.06]]], [0.24, [[0.4, 0.95, 0.35], [0.6, 0.74, 0.76], [0.6, 0.46, 0.94], [0.42, 0.16, 1.02]]], [0.2, [[-0.5, 0.85, 0.4], [-0.8, 0.5, 0.7], [-0.86, 0.1, 0.72], [-0.8, -0.2, 0.76]]], [0.2, [[0.6, 0.8, 0.4], [0.84, 0.4, 0.68], [0.88, 0.05, 0.7], [0.8, -0.25, 0.74]]]]);
      h.p('cr', 'tecido', deformar(new T.SphereGeometry(1.045, 40, 20, PI / 2 - 1.75, 3.5, 1.77, 1.1), v => { cranio(v); if (Math.abs(v.x) < 0.25 && v.y > -0.3) v.z += (0.25 - Math.abs(v.x)) * 0.35; }), r); h.p('cr', 'tecido', tubo([[-0.95, -0.42, 0.45], [-0.5, -0.36, 0.9], [0, -0.3, 1.05], [0.5, -0.36, 0.9], [0.95, -0.42, 0.45]], 0.022), '#c07bff');
      h.capuz('#373140', r, 0.55); h.capa('#2f2937', r, 0.5, 0.8);
      h.p('tronco', 'couro', aba(0, 0.95, 0.31, 0.03, 0.172, 0.145, 0.03, 0.86), '#4a4254'); for (const s of [-1, 1]) h.p('tronco', 'couro', tubo([[s * 0.16, 0.32, 0.06], [s * 0.08, 0.25, 0.14], [0, 0.2, 0.158]], 0.014), '#7a5236');
      h.p('tronco', 'metal', ext([[0, 0.045], [0.045, 0], [0, -0.045], [-0.045, 0]], 0.02), aco, [0, 0.2, 0.16]); h.p('tronco', 'luz', new T.OctahedronGeometry(0.02), '#c07bff', [0, 0.2, 0.18]);
      h.cinto('#7a5236'); h.saia('#413a4b', r, [[0.75, 0.55, 0.04, -0.15, 0.135, 0.22, 0.05], [-0.75, 0.55, 0.04, -0.15, 0.135, 0.22, 0.05], [PI, 0.9, 0.04, -0.12, 0.135, 0.2, 0.04]]);
      for (const k of 'DE') {
        const s = k === 'D' ? -1 : 1; h.ombreira(k, '#4a4254', r, 0.098, 'couro'); h.bracelete(k, '#3d3647', '#8d95a6'); h.p('tronco', 'couro', caixa(0.06, 0.075, 0.045, 0.012), '#5d4030', [s * 0.125, -0.01, 0.08], [0, s * 0.8, 0]);
        for (const y of [-0.06, -0.12]) h.p('perna' + k, 'couro', tor(0.09 - (0.06 + y) * -0.2, 0.011, 20), '#8d95a6', [0, y, 0], [PI / 2, 0, 0]);
        h.p('arma' + k, 'luz', deitar(ext(lamina(0.055, 0.36, 0.16), 0.008, 0.004)), '#d9a6ff', [0, 0.012, 0.08]); h.p('arma' + k, 'metal', deitar(ext(lamina(0.1, 0.42, 0.2), 0.012, 0.01)), '#b06cf0', [0, 0, 0.08]); h.p('arma' + k, 'metal', caixa(0.16, 0.035, 0.035, 0.01), acoE, [0, 0, 0.075]); h.p('arma' + k, 'couro', deitar(cil(0.022, 0.022, 0.16, 10)), '#241d2b'); h.p('arma' + k, 'metal', esf(0.03, 10), acoE, [0, 0, -0.09]); h.brilho('arma' + k, '#a04dff', 0.42, [0, 0, 0.28]);
      }
    }
  },
  aurora: {
    nome: 'Aurora', classe: 'Cavaleira', cor: '#3f7bff', golpe: 'Muralha de luz', cima: { E: 1 },
    rosto: { olho: '#1aa7b8', escuro: '#0b4458', claro: '#7deef2', sobr: '#b23c12', cilios: 1, bravo: 1 },
    cores: { pele: '#ffd3b3', calca: '#3b4152', bota: '#c3ccd9', cano: '#aab4c4', camisa: '#8f9aac', luva: '#5c6577', ante: '#5c6577', sola: '#5c6577' },
    parado: { mE: [0.33, 0.12, 0.27], aE: [0.22, 0.04, 1], mD: [-0.4, 0.06, 0.05], pD: [-0.15, 0, 0], pE: [0.16, 0, 0.03], t: [0, -0.06, 0], c: [0, 0.05, 0] },
    correr: { mE: [0.32, 0.18, 0.24], aE: [0.35, 0, 1], mD: [-0.36, 0.16, 0.05] },
    ataque: { golpe: 0.42, fim: 1.25, efeito: 'muralha', passos: [[0, { mE: [0.36, 0.2, -0.05], aE: [0.9, 0, 0.5], t: [0, 0.7, 0], c: [0, -0.55, 0], q: [0, -0.07, -0.06], pE: [0.18, 0, -0.14], pD: [-0.18, 0, 0.12] }], [0.36, { mE: [0.1, 0.24, 0.4], aE: [0, 0, 1], mD: [-0.4, 0.14, -0.12], t: [0.12, -0.35, 0], c: [-0.05, 0.3, 0], q: [0, -0.08, 0.14], pE: [0.18, 0, 0.27], pD: [-0.18, 0, -0.17] }]] },
    vitoria: { mE: [0.46, 0.46, 0.18], aE: [0.1, 0.15, 1], mD: [-0.48, 0.48, 0.12] },
    montar(h) {
      const lr = '#ef5420', o = { ini: 0.7 }; h.cabeca(); h.calota(lr, 1.09, 1.74); h.nuca(lr);
      h.mechas(lr, [
        [0.4, [[0.25, 1.05, 0.1], [-0.12, 0.98, 0.72], [-0.6, 0.58, 0.9], [-0.92, 0.02, 0.7]]], [0.32, [[0.3, 1.05, 0.15], [0.05, 0.92, 0.86], [-0.3, 0.55, 1.04], [-0.55, 0.15, 0.98]]], [0.38, [[0.28, 1.05, 0.1], [0.55, 0.92, 0.72], [0.8, 0.5, 0.82], [0.98, -0.02, 0.62]]], [0.22, [[0.3, 1.02, 0.2], [0.32, 0.86, 0.88], [0.42, 0.55, 1.02], [0.58, 0.25, 0.98]]],
        [0.22, [[-0.85, 0.45, 0.45], [-1.1, 0, 0.45], [-1.12, -0.5, 0.45], [-0.88, -1.05, 0.5]], { ponta: 0.05 }], [0.22, [[0.88, 0.45, 0.42], [1.12, 0, 0.42], [1.1, -0.5, 0.42], [0.95, -0.95, 0.5]]], [0.28, [[-0.75, 0.2, -0.4], [-1.05, -0.3, -0.3], [-1.12, -0.8, -0.2], [-1.35, -1.25, 0]]], [0.3, [[-0.4, 0, -0.85], [-0.6, -0.5, -0.95], [-0.7, -0.95, -0.8], [-0.95, -1.3, -0.6]]], [0.3, [[0.35, 0, -0.9], [0.5, -0.5, -0.98], [0.5, -0.9, -0.85], [0.65, -1.2, -0.7]]],
        [0.42, [[0.35, 1.15, -0.45], [0.75, 1.62, -0.5], [1.32, 1.45, -0.45], [1.62, 0.75, -0.35], [1.5, 0, -0.25], [1.85, -0.55, -0.1]], { chato: 0.72, centro: [0.8, 0.5, -0.4] }], [0.32, [[0.35, 1.15, -0.55], [0.72, 1.42, -0.7], [1.15, 1.15, -0.7], [1.35, 0.5, -0.6], [1.2, -0.2, -0.5], [1.4, -0.75, -0.35]], { chato: 0.72, centro: [0.7, 0.4, -0.5] }], [0.22, [[0.4, 1.2, -0.4], [0.9, 1.75, -0.35], [1.5, 1.7, -0.3], [1.9, 1.15, -0.2], [2.0, 0.65, -0.15]], { chato: 0.7, centro: [0.8, 0.5, -0.4] }]
      ], o);
      h.p('cr', 'metal', tor(0.24, 0.07, 24), ouro, [0.42, 1.2, -0.48], [1.2, 0.75, 0]);
      const M = '#c5cedc'; h.p('tronco', 'metal', lat([[0.13, 0.05], [0.142, 0.1], [0.172, 0.23], [0.18, 0.3], [0.13, 0.375], [0.1, 0.385]]), M, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]); h.p('tronco', 'metal', tor(0.104, 0.02, 28), ouro, [0, 0.385, 0], [PI / 2, 0, 0], [1.05, 0.92, 1]);
      h.p('tronco', 'metal', ext([[0, 0.02], [0.05, 0.06], [0.12, 0.05], [0.06, -0.01], [0, -0.075], [-0.06, -0.01], [-0.12, 0.05], [-0.05, 0.06]], 0.015), ouro, [0, 0.255, 0.156], [-0.12, 0, 0]); h.p('tronco', 'luz', new T.OctahedronGeometry(0.028), '#62c8ff', [0, 0.255, 0.178]);
      h.cinto('#6b4026', 0.045, 0.142); h.saia('#2447b8', ouro, [[0, 0.42, 0.03, -0.24, 0.142, 0.2, 0.05]]); for (const s of [-1, 1]) { h.p('quadril', 'metal', aba(s * 1.05, 0.5, 0.04, -0.13, 0.146, 0.215, 0.03), M); h.p('quadril', 'metal', tubo(aba(s * 1.05, 0.5, 0.04, -0.13, 0.146, 0.215, 0.03).barra, 0.009), ouro); } h.p('quadril', 'metal', aba(PI, 1.4, 0.04, -0.12, 0.146, 0.21, 0.02), M);
      h.p('quadril', 'metal', ext([[0, 0.05], [0.02, 0.01], [0.045, 0.02], [0.03, -0.02], [0.012, -0.02], [0.02, -0.05], [-0.02, -0.05], [-0.012, -0.02], [-0.03, -0.02], [-0.045, 0.02], [-0.02, 0.01]], 0.008, 0.005), ouro, [0, -0.13, 0.156], [-0.17, 0, 0]);
      for (const k of 'DE') { h.ombreira(k, M, ouro, 0.118); h.ombreira(k, '#9da8ba', ouro, 0.09); h.bracelete(k, M, ouro); h.p('perna' + k, 'metal', lat([[0.076, -0.17], [0.084, -0.11], [0.106, -0.02], [0.1, 0.0]], 24), M); h.p('perna' + k, 'metal', esf(0.07, 18), M, [0, 0.0, 0.05], [0, 0, 0], [1, 1.05, 0.7]); h.p('perna' + k, 'metal', ext([[0, 0.045], [0.032, 0], [0, -0.045], [-0.032, 0]], 0.012), ouro, [0, 0, 0.1]); h.p('pe' + k, 'metal', deformar(esf(0.104, 22), v => { v.z *= 1.5; v.x *= 1 + v.z * 0.7; if (v.y < 0) v.y *= 0.3; }), M, [0, -0.012, 0.038]); }
      const az = '#2447b8'; h.p('armaE', 'metal', curvar(ext(escudoF(1), 0.03, 0.02)), ouro, [0, 0, 0.09]); h.p('armaE', 'metal', curvar(ext(escudoF(0.9), 0.04, 0.012)), '#dfe6ef', [0, 0, 0.1]); h.p('armaE', 'couro', curvar(ext(escudoF(0.8), 0.05, 0.012)), az, [0, 0, 0.108]);
      h.p('armaE', 'metal', curvar(ext([[0, 0.2], [0.035, 0.07], [0.055, 0.045], [0.16, 0.02], [0.055, -0.01], [0.035, -0.05], [0, -0.24], [-0.035, -0.05], [-0.055, -0.01], [-0.16, 0.02], [-0.055, 0.045], [-0.035, 0.07]], 0.03, 0.012)), ouro, [0, 0.01, 0.142]); h.p('armaE', 'couro', caixa(0.05, 0.05, 0.12, 0.01), '#4a2a1c', [0, 0, 0.03]);
    }
  },
  lumi: {
    nome: 'Lumi', classe: 'Maga', cor: '#ff6fc4', golpe: 'Estrela cadente',
    rosto: { olho: '#c04ad8', escuro: '#5a1a6e', claro: '#ffb3f5', sobr: '#c2447f', cilios: 1, sorriso: 1, corado: 0.55 },
    cores: { pele: '#ffd9c2', calca: '#ffd9c2', bota: '#7a4426', cano: '#8d5230', camisa: '#2f45c4', manga: '#f3ece2', luva: '#ffd9c2', ante: '#f3ece2' },
    parado: { mE: [0.53, 0.36, 0.16], aE: [0.34, 1, 0.12], mD: [-0.5, 0.28, 0.24], pD: [-0.12, 0, 0.02], pE: [0.13, 0, -0.05], t: [0, 0.08, 0.05], c: [0, -0.05, 0.1] },
    correr: { mE: [0.46, 0.22, 0.1], aE: [0.15, 0.9, 0.5], mD: [-0.38, 0.18, 0.1] },
    ataque: { golpe: 0.55, fim: 1.35, efeito: 'magia', passos: [[0, { mE: [0.5, 0.52, -0.02], aE: [0, 1, -0.35], mD: [-0.46, 0.42, 0.1], t: [-0.12, 0.3, 0], c: [-0.05, -0.25, 0], q: [0, 0.03, 0] }], [0.48, { mE: [0.34, 0.26, 0.38], aE: [0, 0.35, 1], mD: [-0.44, 0.2, -0.12], t: [0.14, -0.3, 0], c: [-0.05, 0.25, 0], q: [0, -0.04, 0.08], pE: [0.14, 0, 0.2], pD: [-0.14, 0, -0.14] }]] },
    vitoria: { mE: [0.52, 0.5, 0.1], aE: [0.1, 1, 0], mD: [-0.5, 0.48, 0.12] },
    montar(h) {
      const rs = '#ff8cc6', az = '#3a3fb8', rx = '#4a2f9e'; h.cabeca(); h.calota(rs, 1.08, 1.74);
      const cacho = (s, z, w, y) => [w, [[s * 0.8, 0.35, z], [s * 1.14, -0.15, z + 0.1], [s * 1.02, -0.6, z + 0.05], [s * 1.32, -1.0, z], [s * 1.08, y, z + 0.12]], { meio: 0.5, chato: 0.7 }];
      h.mechas(rs, [[0.34, [[0.1, 1.05, 0.3], [-0.2, 0.86, 0.84], [-0.55, 0.5, 0.96], [-0.82, 0.08, 0.8]]], [0.3, [[0.1, 1.05, 0.3], [0.05, 0.86, 0.92], [-0.1, 0.58, 1.06], [-0.32, 0.32, 1.05]]], [0.32, [[0.15, 1.05, 0.3], [0.4, 0.86, 0.84], [0.5, 0.55, 0.98], [0.4, 0.28, 1.04]]], [0.32, [[0.3, 1, 0.3], [0.72, 0.72, 0.68], [0.92, 0.35, 0.7], [0.92, -0.02, 0.68]]], cacho(-1, 0.35, 0.24, -1.4), cacho(1, 0.35, 0.24, -1.4), cacho(-1, -0.15, 0.34, -1.7), cacho(1, -0.15, 0.34, -1.7), cacho(-0.8, -0.65, 0.38, -1.8), cacho(0.8, -0.65, 0.38, -1.8), [0.5, [[0, 0.2, -0.9], [0.1, -0.4, -1.2], [-0.1, -1, -1.05], [0.1, -1.75, -1.1]], { meio: 0.5 }]]);
      // chapéu
      const abaC = deformar(lat([[0.86, 0.1], [1.05, 0.0], [1.45, -0.02], [1.78, 0.06], [1.8, 0.1], [1.45, 0.05], [1.02, 0.1]], 48), v => { v.y += v.x * v.x * -0.09 + Math.sin(v.z * 1.6) * 0.06; }), inc = [-0.24, 0, 0.12];
      h.p('cr', 'tecido', abaC, az, [0, 0.66, -0.12], inc); const bb = []; for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, x = Math.cos(a) * 1.8, z = Math.sin(a) * 1.8; bb.push([x, 0.1 - x * x * 0.09 + Math.sin(z * 1.6) * 0.06, z]); } h.p('cr', 'metal', tubo(bb, 0.035, 90, true), ouro, [0, 0.66, -0.12], inc);
      h.p('cr', 'tecido', mecha([[0, 0.62, -0.12], [-0.05, 1.15, -0.2], [-0.15, 1.7, -0.35], [-0.5, 2.1, -0.5], [-1.0, 2.0, -0.55]], 0.88, { chato: 1, ini: 1, meio: 0.05, centro: [0, 0.5, 4] }), rx); h.p('cr', 'couro', cil(0.9, 0.99, 0.26, 40), '#c9862e', [-0.02, 0.86, -0.15], inc); h.p('cr', 'metal', tor(0.9, 0.04, 40), ouro, [-0.035, 1.0, -0.18], [PI / 2 - 0.24, 0.12, 0]);
      const est = []; for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 0.15 : 0.34; est.push([Math.cos(a) * r, Math.sin(a) * r]); } h.p('cr', 'metal', ext(est, 0.06, 0.03), ouro, [0.16, 0.73, 0.86], [-0.3, 0.12, 0.1]);
      h.capa(az, ouro, 0.62, 1.15); h.p('tronco', 'metal', ext([[0, -0.03], [0.05, 0.03], [0.11, 0.045], [0.04, -0.03], [0, -0.07], [-0.04, -0.03], [-0.11, 0.045], [-0.05, 0.03]], 0.012), ouro, [0, 0.3, 0.13], [-0.2, 0, 0]); h.p('tronco', 'luz', new T.OctahedronGeometry(0.024), '#ff9af0', [0, 0.285, 0.155]);
      h.p('tronco', 'tecido', aba(0, 0.3, 0.27, 0.06, 0.168, 0.136, 0, 0.83), '#f3ece2'); h.cinto('#7a4426', 0.045, 0.138); h.saia('#f3ece2', null, [[0, PI, 0.03, -0.16, 0.13, 0.22]]); h.saia(az, ouro, [[1.15, 0.72, 0.04, -0.25, 0.14, 0.27, 0.03], [-1.15, 0.72, 0.04, -0.25, 0.14, 0.27, 0.03], [PI, 1.3, 0.04, -0.25, 0.14, 0.27]]);
      h.p('quadril', 'luz', esf(0.036, 16), '#ff5fb8', [-0.16, -0.04, 0.13]); h.p('quadril', 'couro', cil(0.014, 0.018, 0.04, 10), '#c98a4a', [-0.16, 0.005, 0.13]); h.p('tronco', 'couro', caixa(0.07, 0.07, 0.05, 0.014), '#8d5230', [0.12, 0.01, 0.09], [0, 0.7, 0]);
      for (const k of 'DE') { h.p('ante' + k, 'tecido', lat([[0.1, -0.15], [0.088, -0.12], [0.062, -0.03], [0.055, 0]], 22), '#f3ece2'); h.p('ante' + k, 'metal', tor(0.1, 0.011, 24), ouro, [0, -0.15, 0], [PI / 2, 0, 0]); h.p('perna' + k, 'metal', ext([[0, 0.05], [0.04, 0.02], [0, -0.05], [-0.04, 0.02]], 0.014), ouro, [0, -0.04, 0.098]); }
      h.p('armaE', 'couro', deitar(cil(0.022, 0.026, 1.0, 14)), '#6d3f2a', [0, 0, 0.0]); for (const z of [-0.48, 0.3, 0.42]) h.p('armaE', 'metal', deitar(cil(0.036, 0.036, 0.05, 16)), ouro, [0, 0, z]);
      for (const s of [-1, 1]) h.p('armaE', 'metal', mecha([[0, 0, 0.44], [s * 0.13, 0, 0.5], [s * 0.175, 0, 0.63], [s * 0.1, 0, 0.79]], 0.042, { chato: 0.9, ini: 0.8, centro: [0, 0, 0.63] }), '#e08a35');
      const cri = new T.Group(); cri.position.set(0, 0, 0.67); h.j.armaE.add(cri); h.j.cristal = cri; h.p('cristal', 'luz', deformar(new T.OctahedronGeometry(0.1, 0), v => { v.z *= 1.35; }), '#f07cff'); h.p('cristal', 'luz', new T.OctahedronGeometry(0.05, 0), '#ffe2ff', [0.02, 0.05, 0.04]); const b = h.brilho('armaE', '#e455ff', 0.8, [0, 0, 0.67]); h.aoPosar = t => { cri.rotation.z = calmo ? 0 : t * 1.4; b.scale.setScalar(0.8 + Math.sin(t * 3) * 0.08); };
    }
  },
  iris: {
    nome: 'Íris', classe: 'Arqueira', cor: '#56c23c', golpe: 'Flecha de luz', cima: { E: 1 },
    rosto: { olho: '#4aa52e', escuro: '#1f4d17', claro: '#c4f486', sobr: '#b57a1e', cilios: 1, bravo: 1 },
    cores: { pele: '#ffd3b0', calca: '#4a3626', bota: '#7a4a2a', cano: '#8d5a33', camisa: '#2f7a30', luva: '#5b3a24', ante: '#ffd3b0' },
    parado: { g: [0.35], mE: [0.17, 0.3, 0.37], aE: [0.02, 0.02, 1], mD: [-0.13, 0.31, 0.2], t: [0, 0.75, 0], c: [0.02, -0.72, 0], pD: [-0.2, 0, -0.06], pE: [0.2, 0, 0.08] },
    correr: { g: [0], mE: [0.4, 0.14, 0.12], aE: [0.2, 0.3, 1], mD: [-0.36, 0.15, 0.08] }, corre: [0, 0],
    ataque: { golpe: 0.5, fim: 1.2, efeito: 'flecha', passos: [[0, { g: [0.2], mE: [0.15, 0.31, 0.4], mD: [-0.24, 0.32, -0.02], t: [-0.05, 0.7, 0], c: [0, -0.65, 0.06], q: [0, -0.05, 0] }], [0.5, { g: [0.2], mE: [0.17, 0.32, 0.38], mD: [-0.42, 0.34, -0.12], t: [-0.1, 0.85, 0], c: [0, -0.7, 0.04], q: [0, -0.03, -0.04] }]] },
    vitoria: { g: [0], mE: [0.5, 0.46, 0.12], aE: [0.3, 0.2, 1], mD: [-0.48, 0.48, 0.12] },
    montar(h) {
      const lo = '#ffc443', vd = '#3a9432', cl = '#9bdc3f'; h.cabeca(false); h.calota(lo, 1.05);
      h.mechas(lo, [[0.32, [[0.2, 1, 0.35], [-0.05, 0.86, 0.86], [-0.4, 0.52, 1], [-0.72, 0.12, 0.88]]], [0.28, [[0.25, 1, 0.35], [0.2, 0.84, 0.9], [0, 0.52, 1.06], [-0.26, 0.26, 1.06]]], [0.3, [[0.3, 1, 0.35], [0.55, 0.78, 0.8], [0.68, 0.45, 0.9], [0.62, 0.12, 0.94]]], [0.2, [[-0.65, 0.75, 0.45], [-0.92, 0.3, 0.6], [-0.95, -0.3, 0.6], [-0.72, -0.85, 0.72]]], [0.2, [[0.7, 0.72, 0.45], [0.94, 0.25, 0.58], [0.96, -0.3, 0.6], [0.74, -0.85, 0.72]]]]);
      h.capuz(vd, cl, 0.85); for (const [a, e] of [[0, 1], [0.75, 0.7], [-0.75, 0.7]]) h.p('cr', 'tecido', deformar(ext([[0, 0], [0.09, 0.12], [0.07, 0.25], [0, 0.38], [-0.07, 0.25], [-0.09, 0.12]], 0.02, 0.02, false), v => { v.z += v.y * v.y * 0.5; }), cl, [0, 1.2, 0.72], [-0.75, 0, a], e);
      h.capa(vd, cl, 0.62, 1.05); h.p('tronco', 'couro', aba(0, 0.8, 0.28, 0.05, 0.172, 0.145, 0.02, 0.86), '#276326'); h.p('tronco', 'couro', tubo([[0.17, 0.32, 0.05], [0.07, 0.25, 0.145], [-0.05, 0.13, 0.142], [-0.13, 0.06, 0.08]], 0.016), '#7a4a2a'); h.p('tronco', 'metal', ext([[0, 0.05], [0.035, 0], [0, -0.05], [-0.035, 0]], 0.015), ouro, [0, 0.33, 0.14], [-0.35, 0, 0]);
      h.cinto('#7a4a2a'); h.saia(vd, cl, [[0, 0.4, 0.04, -0.17, 0.138, 0.21, 0.06], [1.05, 0.5, 0.04, -0.14, 0.138, 0.22, 0.05], [-1.05, 0.5, 0.04, -0.14, 0.138, 0.22, 0.05], [PI, 1.3, 0.04, -0.13, 0.138, 0.21, 0.04]]); h.p('tronco', 'couro', caixa(0.065, 0.07, 0.05, 0.014), '#8d5a33', [-0.12, 0.0, 0.09], [0, -0.7, 0]);
      const al = [-0.24, 0.08, -0.2], ar = [0.25, 0, 0.45]; h.p('tronco', 'couro', cil(0.075, 0.058, 0.36, 18), '#7a4a2a', al, ar); h.p('tronco', 'metal', tor(0.076, 0.011, 20), ouro, [al[0] - 0.076, al[1] + 0.158, al[2] + 0.041], [PI / 2 + 0.25, -0.45, 0]);
      for (let i = 0; i < 4; i++) { const x = al[0] - 0.13 + (i % 2) * 0.055, y = al[1] + 0.24 + (i % 3) * 0.02, z = al[2] + 0.03 + (i >> 1) * 0.045; h.p('tronco', 'couro', cil(0.007, 0.007, 0.2, 6), '#c99a5a', [x, y - 0.04, z], ar); h.p('tronco', 'tecido', caixa(0.05, 0.085, 0.006, 0.002), i % 2 ? cl : '#fff3d0', [x - 0.02, y + 0.03, z], ar); }
      for (const k of 'DE') { h.ombreira(k, '#276326', cl, 0.095, 'couro'); h.bracelete(k, '#7a4a2a', ouro); h.p('perna' + k, 'couro', ext([[0, 0.055], [0.045, 0.01], [0, -0.05], [-0.045, 0.01]], 0.014), vd, [0, -0.03, 0.098]); }
      for (const s of [-1, 1]) { const y = v => [v[0], v[1] * s, v[2]]; h.p('armaE', 'metal', mecha([[0, 0, 0.02], [0, 0.2, 0.075], [0, 0.37, 0.0], [0, 0.5, -0.09], [0, 0.56, -0.05]].map(y), 0.044, { chato: 0.7, ini: 0.8, centro: [0, 0, -0.5] }), '#f0a53a'); h.p('armaE', 'tecido', mecha([[0, 0.14, 0.08], [0, 0.26, 0.13], [0, 0.36, 0.12]].map(y), 0.04, { centro: [0, 0, -0.5] }), cl); h.p('armaE', 'metal', mecha([[0, 0.36, 0.0], [0, 0.45, 0.02], [0, 0.52, 0.06]].map(y), 0.03, { centro: [0, 0, -0.5] }), ouro); }
      h.p('armaE', 'couro', cil(0.03, 0.03, 0.13, 12), '#5b3a24', [0, 0, 0.02]);
      const fl = new T.Group(); h.j.armaE.add(fl); h.j.flecha = fl; h.p('flecha', 'couro', deitar(cil(0.009, 0.009, 0.56, 8)), '#e8c68a', [0, 0, 0.28]); h.p('flecha', 'luz', new T.ConeGeometry(0.036, 0.13, 4).rotateX(PI / 2), '#e9a6ff', [0, 0, 0.6]); h.p('flecha', 'tecido', caixa(0.06, 0.006, 0.09, 0.002), cl, [0, 0, 0.05]); h.brilho('flecha', '#d56cff', 0.4, [0, 0, 0.6]);
      const lg = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(9, 3)), corda = new T.Line(lg, new T.LineBasicMaterial({ color: '#fff6dd' })); corda.frustumCulled = false; h.j.armaE.add(corda); const v = V();
      h.aoPosar = () => { h.raiz.updateMatrixWorld(true); const pr = h.acao === 'parado' || (h.acao === 'ataque' && !h.bateu); fl.visible = pr; v.set(0, -0.03, 0); if (pr) h.j.armaE.worldToLocal(h.j.maoD.localToWorld(v)); else v.set(0, 0, -0.09); fl.position.copy(v); if (pr) fl.lookAt(h.j.armaE.localToWorld(V(0, 0.02, 1.2))); const a = lg.attributes.position; a.setXYZ(0, 0, 0.55, -0.055); a.setXYZ(1, v.x, v.y, v.z); a.setXYZ(2, 0, -0.55, -0.055); a.needsUpdate = true; };
    }
  },
  bigorna: {
    nome: 'Bigorna', classe: 'Engenheiro', cor: '#ffab2e', golpe: 'Martelo sísmico', largo: 1.22,
    rosto: { olho: '#c97a1c', escuro: '#5e3210', claro: '#ffd884', sobr: '#a89c8e', grossa: 1.7, sorriso: 1, corado: 0.55, sardas: 1 },
    cores: { pele: '#ffcba4', calca: '#4f3a2c', bota: '#7a4426', cano: '#8d5230', camisa: '#ee8a24', luva: '#6b3f27' },
    parado: { mE: [0.5, 0.42, 0.14], aE: [0.12, 1, 0.05], mD: [-0.44, 0.2, 0.22], pD: [-0.17, 0, 0.02], pE: [0.17, 0, 0], t: [-0.03, 0.05, -0.05], c: [-0.03, 0, -0.07] },
    correr: { mE: [0.44, 0.3, 0.08], aE: [0.25, 0.8, -0.7], mD: [-0.4, 0.16, 0.1] },
    ataque: { golpe: 0.62, fim: 1.45, efeito: 'tremor', passos: [[0, { mE: [0.42, 0.56, -0.12], aE: [0.1, 0.8, -0.8], mD: [-0.38, 0.4, 0.1], t: [-0.25, 0.25, 0], c: [0.1, -0.2, 0], q: [0, 0.03, -0.05] }], [0.42, { mE: [0.44, 0.6, 0], aE: [0.05, 1, -0.3], mD: [-0.4, 0.45, 0.1], t: [-0.1, 0.2, 0], q: [0, 0.16, 0], pD: [-0.15, 0.16, -0.05], pE: [0.15, 0.16, -0.05] }], [0.55, { mE: [0.22, 0.06, 0.36], aE: [-0.08, 0.03, 1], mD: [-0.3, 0.08, 0.2], t: [0.4, -0.2, 0], c: [-0.35, 0.1, 0], q: [0, -0.13, 0.04], pD: [-0.2, 0, -0.06], pE: [0.2, 0, 0.12] }]] },
    vitoria: { mE: [0.52, 0.5, 0.1], aE: [0.1, 1, 0], mD: [-0.48, 0.48, 0.14] },
    montar(h) {
      const br = '#f1ede6'; h.cabeca(); h.calota(br, 1.08);
      const tf = []; for (let i = 0; i < 13; i++) { const a = -1.9 + i / 12 * 3.8, s = Math.sin(a), c = Math.cos(a), k = i % 2 ? 1 : 0.8; tf.push([0.25, [[s * 0.6, 0.85, c * 0.6], [s * 0.98, 0.95, c * 0.9], [s * (1.2 + 0.12 * k), 0.78, c * 1.05], [s * 1.38 * k + s * 0.15, 0.45 + 0.2 * k, c * 1.16]]]); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; tf.push([0.28, [[Math.sin(a) * 0.3, 0.95, Math.cos(a) * 0.3 - 0.15], [Math.sin(a) * 0.55, 1.25, Math.cos(a) * 0.5 - 0.15], [Math.sin(a) * 0.95, 1.35, Math.cos(a) * 0.8 - 0.15]]]); } for (const s of [-1, 1]) for (const [y, z] of [[0.2, -0.5], [-0.15, -0.6], [-0.4, -0.75], [0.1, 0.1]]) tf.push([0.24, [[s * 0.8, y + 0.2, z], [s * 1.1, y + 0.15, z], [s * 1.35, y - 0.12, z + 0.05]]]); for (let i = -1; i < 2; i++) tf.push([0.32, [[i * 0.4, 0, -0.9], [i * 0.5, -0.1, -1.2], [i * 0.6, -0.5, -1.35]]]); for (const [x, e] of [[-0.75, -1], [-0.3, -0.5], [0.12, 0.4], [0.5, 0.7], [0.85, 1]]) tf.push([0.24, [[x * 0.7, 0.95, 0.5], [x * 0.9, 1.05, 0.95], [x + e * 0.12, 1.12, 1.2]]]); h.mechas(br, tf);
      const fx = []; for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; fx.push([Math.cos(a) * 1.2, 0.5 + Math.sin(a) * 0.12, Math.sin(a) * 1.13]); } h.p('cr', 'couro', tubo(fx, 0.09, 80, true), '#5b3524');
      for (const s of [-1, 1]) { const p = [s * 0.4, 0.66, 1.1], r = [PI / 2 - 0.28, 0, -s * 0.3]; h.p('cr', 'couro', cil(0.34, 0.37, 0.24, 30), '#5b3524', [s * 0.4, 0.63, 1.02], r); h.p('cr', 'metal', tor(0.32, 0.06, 30), ouro, [p[0] + s * 0.03, p[1] + 0.03, p[2] + 0.06], [-0.28, s * 0.3, 0]); h.p('cr', 'luz', new T.SphereGeometry(0.3, 24, 10, 0, PI * 2, 0, PI / 2), '#8fe6ff', [p[0] + s * 0.02, p[1] + 0.02, p[2] + 0.03], r, [1, 0.35, 1]); h.p('cr', 'luz', esf(0.06, 10), '#ffffff', [p[0] - 0.08, p[1] + 0.16, p[2] + 0.14]); } h.p('cr', 'metal', caixa(0.2, 0.09, 0.1, 0.03), ouro, [0, 0.68, 1.17]);
      const co = '#6b4a34'; h.p('tronco', 'couro', aba(0, 1.0, 0.24, 0.02, 0.2, 0.182, 0, 0.83), co); for (const s of [-1, 1]) { h.p('tronco', 'couro', tubo([[s * 0.09, 0.23, 0.165], [s * 0.115, 0.33, 0.12], [s * 0.12, 0.37, 0], [s * 0.11, 0.3, -0.13], [s * 0.09, 0.1, -0.16]], 0.024), co); h.p('tronco', 'metal', cil(0.024, 0.024, 0.02, 14), ouro, [s * 0.09, 0.225, 0.182], [PI / 2, 0, 0]); }
      h.p('tronco', 'couro', caixa(0.11, 0.08, 0.03, 0.01), '#8d6444', [0, 0.16, 0.172]); h.p('tronco', 'metal', cil(0.01, 0.01, 0.09, 8), aco, [0.02, 0.21, 0.178], [0, 0, 0.15]); h.cinto('#7a4426', 0.035, 0.148); for (const [x, a] of [[-0.17, -0.8], [0.17, 0.8]]) h.p('tronco', 'couro', caixa(0.085, 0.09, 0.06, 0.016), '#a86a36', [x, -0.02, 0.11], [0, a, 0]);
      h.saia('#7a5236', null, [[1.2, 0.55, 0.02, -0.13, 0.175, 0.23], [-1.2, 0.55, 0.02, -0.13, 0.175, 0.23], [PI, 1.1, 0.02, -0.1, 0.175, 0.22]]); for (const k of 'DE') { h.bracelete(k, '#6b3f27', ouro); h.p('perna' + k, 'couro', caixa(0.1, 0.09, 0.04, 0.02), '#a86a36', [0, 0.0, 0.085]); }
      const o = [0, 0, 0.62], fe = '#7b7f8c'; h.p('armaE', 'couro', deitar(cil(0.028, 0.032, 0.78, 14)), '#7a4426', [0, 0, 0.2]); h.p('armaE', 'metal', deitar(cil(0.046, 0.046, 0.05, 16)), ouro, [0, 0, -0.18]); h.p('armaE', 'metal', deitar(cil(0.05, 0.05, 0.07, 16)), ouro, [0, 0, 0.44]);
      h.p('armaE', 'metal', caixa(0.4, 0.26, 0.26, 0.03), fe, o); for (const s of [-1, 1]) { h.p('armaE', 'metal', caixa(0.05, 0.3, 0.3, 0.015), ouro, [s * 0.17, 0, 0.62]); h.p('armaE', 'metal', caixa(0.1, 0.33, 0.33, 0.035), aco, [s * 0.25, 0, 0.62]); h.p('armaE', 'luz', caixa(0.012, 0.31, 0.31, 0.004), '#ffc65a', [s * 0.202, 0, 0.62]); }
      const en = []; for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, r = i % 4 < 2 ? 0.095 : 0.07; en.push([Math.cos(a) * r, Math.sin(a) * r]); } const eg = new T.Group(); eg.position.set(0, 0.14, 0.62); eg.rotation.x = -PI / 2; h.j.armaE.add(eg); h.j.engre = eg; h.p('engre', 'metal', ext(en, 0.02, 0.006), ouro); h.p('engre', 'metal', cil(0.03, 0.03, 0.05, 14), '#4a4d58', [0, 0, 0], [PI / 2, 0, 0]); h.p('armaE', 'metal', deitar(cil(0.045, 0.06, 0.08, 16)), ouro, [0, 0, 0.79]); h.aoPosar = t => { eg.rotation.z = calmo ? 0 : t * 1.2; };
    }
  }
};
return { criar: (id, lado = 2048) => new Heroi(id, DEF[id], lado), lista: Object.keys(DEF), DEF,
  kit: { Heroi, MAT, aro, std, V, esf, caps, cil, tor, lat, tubo, ext, caixa, deformar, mecha, aba, cranio, deitar, lamina, escudoF, curvar, ouro, aco, acoE, calmo, mix, suave, clamp } };
})();
