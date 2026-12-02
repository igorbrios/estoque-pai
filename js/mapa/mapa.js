// Peça do MAPA — reaproveitável (estoque-pai agora, Energisa depois).
// Ela só desenha e entende os dedos. O app diz quais são os lotes, as cores e o texto.
//
// const mapa = criarMapa(elemento, {
//   mundo: { w, h },             // tamanho do viveiro em metros
//   marcos: [...], trilhas: [[[x,y],...]],
//   lotes: [{ id, contorno: [[x,y]...], ang, qtd }],
//   diametro: (lote) => metros,   // tamanho da muda vista de cima
//   classe: (lote) => 'st-venda', // cor/estilo (CSS)
//   etiqueta: (lote, nivel) => ['linha 1', 'linha 2'],  // nivel: 'longe' | 'medio' | 'perto'
//   aoTocar: (id | null) => {},
//   margemTopo: 0,                // px livres em cima (faixa de aviso)
// });

import { preencher, centroide } from './geometria.js';

const NS = 'http://www.w3.org/2000/svg';
const pts = (arr) => arr.map((p) => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ');

export function criarMapa(host, cfg) {
  host.classList.add('mapa');
  host.innerHTML = `
    <svg class="mapa-svg"><g class="m-mundo"><g class="m-chao"></g><g class="m-lotes"></g></g><g class="m-ui"></g></svg>
    <div class="m-escala"></div>`;
  const svg = host.querySelector('svg');
  const mundoG = host.querySelector('.m-mundo');
  const chaoG = host.querySelector('.m-chao');
  const lotesG = host.querySelector('.m-lotes');
  const uiG = host.querySelector('.m-ui');
  const escalaEl = host.querySelector('.m-escala');

  let lotes = cfg.lotes || [];
  let sel = null;
  const V = { s: 20, tx: 0, ty: 0 }; // s = pixels por metro
  const cache = new Map(); // id -> { chave, potes, vagas }

  // ---------- conversões ----------
  const W = () => svg.clientWidth, H = () => svg.clientHeight;
  const tela = (x, y) => [V.tx + x * V.s, V.ty + y * V.s];
  const noMundo = (X, Y) => [(X - V.tx) / V.s, (Y - V.ty) / V.s];
  const posDedo = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function geo(l) {
    const d = cfg.diametro(l);
    const chave = JSON.stringify([l.contorno, l.ang, l.qtd, d]);
    let c = cache.get(l.id);
    if (!c || c.chave !== chave) {
      c = { chave, ...preencher(l.contorno, l.ang || 0, d, l.qtd), d, centro: centroide(l.contorno) };
      cache.set(l.id, c);
    }
    return c;
  }

  // ---------- chão ----------
  function desenhaChao() {
    const { w, h } = cfg.mundo;
    let s = `<rect class="m-terreno" x="0" y="0" width="${w}" height="${h}" vector-effect="non-scaling-stroke"/>`;
    for (let x = 0; x <= w; x++) s += `<line class="${x % 5 ? 'm-g1' : 'm-g5'}" x1="${x}" y1="0" x2="${x}" y2="${h}" vector-effect="non-scaling-stroke"/>`;
    for (let y = 0; y <= h; y++) s += `<line class="${y % 5 ? 'm-g1' : 'm-g5'}" x1="0" y1="${y}" x2="${w}" y2="${y}" vector-effect="non-scaling-stroke"/>`;
    for (const t of cfg.trilhas || []) s += `<polyline class="m-trilha" points="${pts(t)}" stroke-width="1.2"/>`;
    for (const m of cfg.marcos || []) {
      if (m.tipo === 'arvore') s += `<circle class="m-copa" cx="${m.x}" cy="${m.y}" r="${m.r}" vector-effect="non-scaling-stroke"/><circle class="m-tronco" cx="${m.x}" cy="${m.y}" r=".35"/>`;
      if (m.tipo === 'casa') s += `<rect class="m-casa" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" vector-effect="non-scaling-stroke"/>`;
      if (m.tipo === 'ponto') s += `<circle class="m-ponto" cx="${m.x}" cy="${m.y}" r=".25" vector-effect="non-scaling-stroke"/>`;
    }
    chaoG.innerHTML = s;
  }

  // ---------- lotes ----------
  function desenhaLote(l) {
    let g = lotesG.querySelector(`[data-id="${l.id}"]`);
    if (!g) { g = document.createElementNS(NS, 'g'); g.dataset.id = l.id; lotesG.appendChild(g); }
    g.setAttribute('class', `m-lote ${cfg.classe(l)}${sel === l.id ? ' sel' : ''}`);
    const G = geo(l), r = (G.d * 0.42).toFixed(3);
    let s = `<polygon class="m-borda" points="${pts(l.contorno)}" vector-effect="non-scaling-stroke"/>`;
    s += `<polygon class="m-contorno" points="${pts(l.contorno)}" vector-effect="non-scaling-stroke"/>`;
    for (const p of G.potes) s += `<circle class="m-muda" cx="${p[0].toFixed(3)}" cy="${p[1].toFixed(3)}" r="${r}"/>`;
    g.innerHTML = s;
  }
  function desenhaLotes() {
    lotesG.innerHTML = '';
    const ids = new Set(lotes.map((l) => l.id));
    for (const k of cache.keys()) if (!ids.has(k)) cache.delete(k);
    lotes.forEach(desenhaLote);
  }

  // ---------- etiquetas e escala (em pixels, não crescem com o zoom) ----------
  let raf = 0;
  function aplica() {
    mundoG.setAttribute('transform', `translate(${V.tx},${V.ty}) scale(${V.s})`);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; desenhaUI(); });
  }
  function desenhaUI() {
    let s = '';
    if (V.s >= 10) {
      for (const m of cfg.marcos || []) {
        const [X, Y] = m.tipo === 'casa' ? tela(m.x + m.w / 2, m.y + m.h / 2) : tela(m.x, m.y - (m.r || 0) * 0.55);
        s += `<text class="m-nome-marco" x="${X}" y="${Y}" text-anchor="middle">${m.nome}</text>`;
      }
    }
    const caixas = [];
    const ordem = [...lotes].sort((a, b) => (b.id === sel) - (a.id === sel) || geo(b).vagas * geo(b).d ** 2 - geo(a).vagas * geo(a).d ** 2);
    const nivel = V.s < 16 ? 'longe' : V.s < 40 ? 'medio' : 'perto';
    for (const l of ordem) {
      const [X, Y] = tela(...geo(l).centro);
      const linhas = cfg.etiqueta(l, nivel);
      const w = Math.max(...linhas.map((t) => t.length)) * 8 + 16, h = linhas.length * 17 + 9;
      const b = { x: X - w / 2, y: Y - h / 2, w, h };
      if (b.x > W() || b.y > H() || b.x + w < 0 || b.y + h < 0) continue;
      if (l.id !== sel && caixas.some((c) => b.x < c.x + c.w + 2 && c.x < b.x + b.w + 2 && b.y < c.y + c.h + 2 && c.y < b.y + b.h + 2)) continue;
      caixas.push(b);
      s += `<g class="m-etiqueta${l.id === sel ? ' sel' : ''}" data-id="${l.id}" transform="translate(${b.x},${b.y})"><rect width="${w}" height="${h}" rx="6"/>` +
        linhas.map((t, i) => `<text x="8" y="${18 + i * 17}">${esc(t)}</text>`).join('') + '</g>';
    }
    uiG.innerHTML = s;
    const alvo = 90 / V.s, metros = [0.5, 1, 2, 5, 10, 20, 50].find((n) => n >= alvo * 0.6) || 50;
    escalaEl.innerHTML = `${metros.toLocaleString('pt-BR')} m<i style="width:${metros * V.s}px"></i>`;
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- zoom ----------
  function zoomEm(X, Y, f) {
    const ns = Math.max(4, Math.min(600, V.s * f));
    f = ns / V.s; V.tx = X - (X - V.tx) * f; V.ty = Y - (Y - V.ty) * f; V.s = ns; aplica();
  }
  function enquadrar(b) {
    b = b || { x: 0, y: 0, w: cfg.mundo.w, h: cfg.mundo.h };
    const topo = cfg.margemTopo || 0;
    V.s = Math.min(W() / b.w, (H() - topo - 20) / b.h) * 0.95;
    V.tx = (W() - b.w * V.s) / 2 - b.x * V.s;
    V.ty = topo + (H() - topo - b.h * V.s) / 2 - b.y * V.s;
    aplica();
  }
  function voarPara(id) {
    const l = lotes.find((x) => x.id === id); if (!l) return;
    const [cx, cy] = geo(l).centro, alvo = Math.max(V.s, 90);
    const t0 = performance.now(), s0 = V.s, x0 = V.tx, y0 = V.ty;
    const xA = W() / 2 - cx * alvo, yA = H() * 0.3 - cy * alvo;
    (function passo(t) {
      const k = Math.min(1, (t - t0) / 350), e = k * (2 - k);
      V.s = s0 + (alvo - s0) * e; V.tx = x0 + (xA - x0) * e; V.ty = y0 + (yA - y0) * e; aplica();
      if (k < 1) requestAnimationFrame(passo);
    })(t0);
  }

  // ---------- dedos ----------
  // 1 dedo: anda pelo mapa (ou toca num lote). 2 dedos: anda + zoom. Nunca mexe em lote no modo Ver.
  const dedos = new Map();
  let gesto = null;

  function loteNoPonto(e) {
    const alvo = document.elementFromPoint(e.clientX, e.clientY);
    const g = alvo && alvo.closest && alvo.closest('[data-id]');
    if (g && host.contains(g)) return +g.dataset.id;
    // toque "gordo": pega o lote mais perto até 28 px
    const [X, Y] = posDedo(e);
    let melhor = null, dist = 28;
    for (const l of lotes) {
      const [a, b] = tela(...geo(l).centro), d = Math.hypot(a - X, b - Y);
      if (d < dist) { dist = d; melhor = l.id; }
    }
    return melhor;
  }

  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, posDedo(e));
    if (dedos.size === 2) {
      const [a, b] = [...dedos.values()];
      gesto = { tipo: 'pinca', d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    if (dedos.size > 2) return;
    const [X, Y] = posDedo(e);
    gesto = { tipo: 'toque', X, Y, tx: V.tx, ty: V.ty, id: loteNoPonto(e), andou: false };
  });

  svg.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId)) return;
    dedos.set(e.pointerId, posDedo(e));
    if (!gesto) return;
    if (gesto.tipo === 'pinca' && dedos.size >= 2) {
      const [a, b] = [...dedos.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      V.tx += m[0] - gesto.m[0]; V.ty += m[1] - gesto.m[1];
      zoomEm(m[0], m[1], d / gesto.d);
      gesto.d = d; gesto.m = m;
      return;
    }
    if (gesto.tipo === 'toque') {
      const [X, Y] = posDedo(e);
      if (!gesto.andou && Math.hypot(X - gesto.X, Y - gesto.Y) > 8) gesto.andou = true;
      if (gesto.andou) { V.tx = gesto.tx + X - gesto.X; V.ty = gesto.ty + Y - gesto.Y; aplica(); }
    }
  });

  function soltou(e) {
    if (!dedos.has(e.pointerId)) return;
    dedos.delete(e.pointerId);
    if (!gesto) return;
    if (gesto.tipo === 'pinca') { if (dedos.size === 0) gesto = null; return; }
    if (gesto.tipo === 'toque' && !gesto.andou) cfg.aoTocar && cfg.aoTocar(gesto.id);
    gesto = null;
  }
  svg.addEventListener('pointerup', soltou);
  svg.addEventListener('pointercancel', soltou);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const [X, Y] = posDedo(e); zoomEm(X, Y, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  window.addEventListener('resize', aplica);

  desenhaChao();
  desenhaLotes();

  // ---------- o que o app pode pedir ----------
  return {
    enquadrar,
    voarPara,
    setLotes(novos) { lotes = novos; desenhaLotes(); aplica(); },
    selecionar(id) {
      const ant = sel; sel = id;
      for (const k of [ant, id]) { const l = lotes.find((x) => x.id === k); if (l) desenhaLote(l); }
      aplica();
    },
    info(id) { const l = lotes.find((x) => x.id === id); if (!l) return null; const G = geo(l); return { centro: G.centro, vagas: G.vagas }; },
  };
}
