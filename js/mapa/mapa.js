// Peça do MAPA — reaproveitável (estoque-pai agora, Energisa depois).
// Ela desenha o chão e os lotes e entende os dedos. O app diz o que fazer quando você toca.
//
// const mapa = criarMapa(elemento, {
//   chao: [...],                  // referências: árvore, trilha, casa, ponto (ver TIPOS_REF)
//   lotes: [{ id, contorno: [[x,y]...], ang, qtd }],
//   diametro: (lote) => metros,   // tamanho da muda vista de cima
//   classe: (lote) => 'st-venda', // cor/estilo do lote (CSS)
//   etiqueta: (lote, nivel) => ['linha 1', 'linha 2'],  // nivel: 'longe' | 'medio' | 'perto'
//   soEtiquetaSelecionada: true,  // nome só no lote tocado (em cima dele, sem tapar)
//   aoTocar: ({ tipo: 'lote' | 'ref', id } | null) => {},
//   aoMudarVista: (vista) => {},  // pra lembrar onde você parou
//   vista: { s, tx, ty } | null,
//   margemTopo: 0,                // px livres em cima (faixa de aviso)
// });
// Unidade: metros. x = leste, y = sul. O mapa não tem borda: cresce com o que você desenha.

import { preencher, centroide, girar } from './geometria.js';

export const TIPOS_REF = { arvore: ['🌳', 'Árvore'], trilha: ['〰', 'Trilha'], casa: ['🏠', 'Construção'], ponto: ['💧', 'Ponto'] };
export const PONTOS = { torneira: ['🚰', 'Torneira'], caixa: ['🛢', "Caixa d'água"], registro: ['🔧', 'Registro'], poste: ['💡', 'Poste'], area: ['🏷', 'Área'] };

const NS = 'http://www.w3.org/2000/svg';
const pts = (arr) => arr.map((p) => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cantosCasa(r) {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const [p, q] = girar((a * r.w) / 2, (b * r.h) / 2, r.ang || 0);
    return [r.x + p, r.y + q];
  });
}

export function criarMapa(host, cfg) {
  host.classList.add('mapa');
  host.innerHTML = `
    <svg class="mapa-svg"><g class="m-mundo"><g class="m-grade"></g><g class="m-chao"></g><g class="m-lotes"></g><g class="m-previa"></g></g><g class="m-ui"></g></svg>
    <div class="m-cruz"></div>
    <div class="m-escala"></div>`;
  const svg = host.querySelector('svg');
  const $ = (s) => host.querySelector(s);
  const mundoG = $('.m-mundo'), gradeG = $('.m-grade'), chaoG = $('.m-chao'), lotesG = $('.m-lotes'), previaG = $('.m-previa'), uiG = $('.m-ui');
  const cruzEl = $('.m-cruz'), escalaEl = $('.m-escala');

  let lotes = cfg.lotes || [];
  let chao = cfg.chao || [];
  let sel = null;          // { tipo, id }
  let previa = null;       // referência sendo posicionada (segue a cruz)
  let previaLote = null;   // (x, y) => lote com contorno: lote sendo colocado (segue a cruz)
  let cruzBaixo = -1;      // -1 = cruz desligada; senão px escondidos embaixo (painel)
  let modoChao = false;
  // PALMEIRAS: unidades soltas (um ponto cada). Só aparecem (e só respondem ao toque) no modo palmeiras.
  let palmas = [];         // [{ id, codigo, x, y }]
  let modoPalmas = false;
  let previaPalma = false; // palmeira "fantasma" na cruz (colocando)
  const V = cfg.vista ? { ...cfg.vista } : { s: 22, tx: 0, ty: 0 }; // s = pixels por metro
  const cache = new Map();

  // ---------- conversões ----------
  const W = () => svg.clientWidth, H = () => svg.clientHeight;
  const tela = (x, y) => [V.tx + x * V.s, V.ty + y * V.s];
  const noMundo = (X, Y) => [(X - V.tx) / V.s, (Y - V.ty) / V.s];
  const posDedo = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cruzTela = () => [W() / 2, Math.round(((cfg.margemTopo || 0) + H() - Math.max(0, cruzBaixo)) / 2)];

  function geo(l) {
    const d = cfg.diametro(l);
    const chave = JSON.stringify([l.contorno, l.ang, l.qtd, d]);
    let c = cache.get(l.id);
    if (!c || c.chave !== chave) {
      c = { chave, ...preencher(l.contorno, l.ang || 0, d, l.qtd || 0), d, centro: centroide(l.contorno) };
      cache.set(l.id, c);
    }
    return c;
  }

  // caixa de tudo que existe (o "tamanho" do viveiro)
  function caixa() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y, r = 0) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const r of chao) {
      if (r.tipo === 'trilha') r.pts.forEach((p) => add(p[0], p[1], r.larg / 2));
      else if (r.tipo === 'casa') cantosCasa(r).forEach((p) => add(...p));
      else add(r.x, r.y, r.r || 0.5);
    }
    for (const l of lotes) if (l.contorno) l.contorno.forEach((p) => add(...p));
    if (x0 === Infinity) return null;
    return { x: x0, y: y0, w: Math.max(4, x1 - x0), h: Math.max(4, y1 - y0) };
  }

  // ---------- chão ----------
  function svgRef(r) {
    if (r.tipo === 'arvore') return `<circle class="m-copa" cx="${r.x}" cy="${r.y}" r="${r.r}" vector-effect="non-scaling-stroke"/><circle class="m-tronco" cx="${r.x}" cy="${r.y}" r=".35"/>`;
    if (r.tipo === 'casa') return `<polygon class="m-casa" points="${pts(cantosCasa(r))}" vector-effect="non-scaling-stroke"/>`;
    if (r.tipo === 'trilha' && r.pts.length) {
      return `<polyline class="m-trilha-toque" points="${pts(r.pts)}" stroke-width="${r.larg + 0.8}"/>` +
        `<polyline class="m-trilha" points="${pts(r.pts)}" stroke-width="${r.larg}"/>` +
        r.pts.map((p) => `<circle class="m-trilha-pt" cx="${p[0]}" cy="${p[1]}" r=".15"/>`).join('');
    }
    return ''; // ponto: desenhado na camada da tela (ícone sempre do mesmo tamanho)
  }
  function desenhaGrade() {
    const b = caixa() || { x: -10, y: -10, w: 20, h: 20 };
    // grade com folga de 40 m em volta: dá pra andar pra fora e colocar coisa nova
    const x0 = Math.floor(b.x - 40), y0 = Math.floor(b.y - 40), x1 = Math.ceil(b.x + b.w + 40), y1 = Math.ceil(b.y + b.h + 40);
    let s = '';
    for (let x = x0; x <= x1; x++) s += `<line class="${x % 5 ? 'm-g1' : 'm-g5'}" x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" vector-effect="non-scaling-stroke"/>`;
    for (let y = y0; y <= y1; y++) s += `<line class="${y % 5 ? 'm-g1' : 'm-g5'}" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" vector-effect="non-scaling-stroke"/>`;
    gradeG.innerHTML = s;
  }
  function desenhaChao() {
    // trilhas embaixo, árvores em cima: o toque pega primeiro a coisa menor
    const ordem = { trilha: 0, casa: 1, arvore: 2, ponto: 3 };
    chaoG.innerHTML = chao
      .filter((r) => r !== previa)
      .sort((a, b) => ordem[a.tipo] - ordem[b.tipo])
      .map((r) => `<g data-ref="${r.id}" class="m-ref${sel && sel.tipo === 'ref' && sel.id === r.id ? ' sel' : ''}">${svgRef(r)}</g>`)
      .join('');
    desenhaGrade();
  }
  function desenhaPrevia() {
    if (previaLote) {
      const c = noMundo(...cruzTela()), l = previaLote(c[0], c[1]);
      const d = cfg.diametro(l), r = (d * 0.42).toFixed(3);
      const { potes } = preencher(l.contorno, l.ang || 0, d, l.qtd || 0);
      previaG.innerHTML = `<g class="m-lote ${cfg.classe(l)}"><polygon class="m-contorno m-contorno-previa" points="${pts(l.contorno)}" vector-effect="non-scaling-stroke"/>` +
        potes.map((p) => `<circle class="m-muda" cx="${p[0].toFixed(3)}" cy="${p[1].toFixed(3)}" r="${r}"/>`).join('') + '</g>';
      return;
    }
    if (!previa) { previaG.innerHTML = ''; return; }
    const c = noMundo(...cruzTela());
    if (previa.tipo !== 'trilha') { previa.x = c[0]; previa.y = c[1]; }
    let s = svgRef(previa);
    if (previa.tipo === 'trilha' && previa.pts.length) {
      const u = previa.pts[previa.pts.length - 1];
      s += `<line class="m-guia" x1="${u[0]}" y1="${u[1]}" x2="${c[0]}" y2="${c[1]}" vector-effect="non-scaling-stroke"/>`;
    }
    previaG.innerHTML = s;
  }

  // ---------- lotes ----------
  function desenhaLote(l) {
    let g = lotesG.querySelector(`[data-id="${l.id}"]`);
    if (!g) { g = document.createElementNS(NS, 'g'); g.dataset.id = l.id; lotesG.appendChild(g); }
    g.setAttribute('class', `m-lote ${cfg.classe(l)}${sel && sel.tipo === 'lote' && sel.id === l.id ? ' sel' : ''}`);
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
    lotes.filter((l) => l.contorno).forEach(desenhaLote);
    desenhaGrade();
  }

  // ---------- camada da tela: nomes, ícones, etiquetas, escala ----------
  let raf = 0, avisaVista = 0;
  function aplica() {
    const [cx, cy] = cruzTela();
    cruzEl.style.display = cruzBaixo >= 0 ? 'block' : 'none';
    cruzEl.style.left = cx + 'px'; cruzEl.style.top = cy + 'px';
    mundoG.setAttribute('transform', `translate(${V.tx},${V.ty}) scale(${V.s})`);
    desenhaPrevia();
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; desenhaUI(); });
    clearTimeout(avisaVista);
    avisaVista = setTimeout(() => cfg.aoMudarVista && cfg.aoMudarVista({ ...V }), 600);
  }
  function desenhaUI() {
    let s = '';
    const refs = previa && !chao.includes(previa) ? [...chao, previa] : chao;
    for (const r of refs) {
      const eh = r === previa;
      const marcado = sel && sel.tipo === 'ref' && sel.id === r.id;
      if (r.tipo === 'ponto' && r.icone === 'area') { // área: só o nome, grande e vazado (não tapa os lotes)
        const [X, Y] = eh ? cruzTela() : tela(r.x, r.y);
        s += `<g data-ref="${r.id || ''}" class="m-area${marcado ? ' sel' : ''}"><text x="${X}" y="${Y}">${esc(r.nome || 'Área')}</text></g>`;
        continue;
      }
      if (r.tipo === 'ponto') {
        const [X, Y] = eh ? cruzTela() : tela(r.x, r.y);
        s += `<g data-ref="${r.id || ''}" class="m-ponto${marcado ? ' sel' : ''}"><circle cx="${X}" cy="${Y}" r="17"/><text class="m-icone" x="${X}" y="${Y}">${(PONTOS[r.icone] || PONTOS.torneira)[0]}</text>` +
          (r.nome && V.s >= 8 ? `<text class="m-nome-ref" x="${X}" y="${Y + 32}">${esc(r.nome)}</text>` : '') + '</g>';
        continue;
      }
      if (!r.nome || V.s < 8) continue;
      let X, Y;
      if (r.tipo === 'trilha') { if (!r.pts.length) continue; const m = r.pts[Math.floor((r.pts.length - 1) / 2)], n = r.pts[Math.min(r.pts.length - 1, Math.floor((r.pts.length - 1) / 2) + 1)]; [X, Y] = tela((m[0] + n[0]) / 2, (m[1] + n[1]) / 2); Y -= 4; }
      else if (r.tipo === 'arvore') [X, Y] = tela(r.x, r.y - r.r * 0.55);
      else { [X, Y] = tela(r.x, r.y); Y += 5; }
      s += `<text class="m-nome-ref" x="${X}" y="${Y}">${esc(r.nome)}</text>`;
    }
    if (!modoChao && !modoPalmas) s += etiquetasLotes();
    if (modoPalmas) s += desenhaPalmas();
    uiG.innerHTML = s;
    const alvo = 90 / V.s, metros = [0.5, 1, 2, 5, 10, 20, 50, 100].find((n) => n >= alvo * 0.6) || 100;
    escalaEl.innerHTML = `${metros.toLocaleString('pt-BR')} m<i style="width:${metros * V.s}px"></i>`;
  }
  function etiquetasLotes() {
    let s = '';
    const caixas = [];
    const ehSel = (l) => sel && sel.tipo === 'lote' && sel.id === l.id;
    const ordem = lotes.filter((l) => l.contorno).sort((a, b) => ehSel(b) - ehSel(a) || geo(b).vagas * geo(b).d ** 2 - geo(a).vagas * geo(a).d ** 2);
    const nivel = V.s < 16 ? 'longe' : V.s < 40 ? 'medio' : 'perto';
    for (const l of ordem) {
      if (cfg.soEtiquetaSelecionada && !ehSel(l)) continue;
      let [X, Y] = tela(...geo(l).centro);
      const linhas = cfg.etiqueta(l, cfg.soEtiquetaSelecionada ? 'perto' : nivel);
      const w = Math.max(...linhas.map((t) => t.length)) * 8 + 16, h = linhas.length * 17 + 9;
      if (cfg.soEtiquetaSelecionada) Y = Math.max(h / 2 + 4, tela(0, Math.min(...l.contorno.map((p) => p[1])))[1] - h / 2 - 8); // em cima do lote
      const b = { x: X - w / 2, y: Y - h / 2, w, h };
      if (b.x > W() || b.y > H() || b.x + w < 0 || b.y + h < 0) continue;
      if (!ehSel(l) && caixas.some((c) => b.x < c.x + c.w + 2 && c.x < b.x + b.w + 2 && b.y < c.y + c.h + 2 && c.y < b.y + b.h + 2)) continue;
      caixas.push(b);
      s += `<g class="m-etiqueta ${cfg.classe(l)}${ehSel(l) ? ' sel' : ''}" data-id="${l.id}" transform="translate(${b.x},${b.y})"><rect width="${w}" height="${h}" rx="6"/>` +
        linhas.map((t, i) => `<text x="8" y="${18 + i * 17}">${esc(t)}</text>`).join('') + '</g>';
    }
    return s;
  }

  function desenhaPalmas() {
    let s = '';
    const nomes = V.s >= 9;
    for (const p of palmas) {
      if (p.x == null) continue;
      const [X, Y] = tela(p.x, p.y);
      if (X < -40 || Y < -40 || X > W() + 40 || Y > H() + 40) continue;
      const marcada = sel && sel.tipo === 'palma' && sel.id === p.id;
      s += `<g class="m-palma${marcada ? ' sel' : ''}"><circle cx="${X}" cy="${Y}" r="15"/><text class="m-icone" x="${X}" y="${Y}">🌴</text>` +
        (nomes || marcada ? `<text class="m-cod-palma" x="${X}" y="${Y + 28}">${esc(p.codigo || '')}</text>` : '') + '</g>';
    }
    if (previaPalma) { const [X, Y] = cruzTela(); s += `<g class="m-palma fant"><circle cx="${X}" cy="${Y}" r="15"/><text class="m-icone" x="${X}" y="${Y}">🌴</text></g>`; }
    return s;
  }

  // ---------- zoom ----------
  function zoomEm(X, Y, f) {
    const ns = Math.max(3, Math.min(600, V.s * f));
    f = ns / V.s; V.tx = X - (X - V.tx) * f; V.ty = Y - (Y - V.ty) * f; V.s = ns; aplica();
  }
  function enquadrar(b) {
    b = b || caixa();
    if (!b) { V.s = 22; V.tx = W() / 2; V.ty = H() / 2; aplica(); return; }
    const topo = cfg.margemTopo || 0;
    V.s = Math.max(3, Math.min(120, Math.min(W() / b.w, (H() - topo - 20) / b.h) * 0.9));
    V.tx = (W() - b.w * V.s) / 2 - b.x * V.s;
    V.ty = topo + (H() - topo - b.h * V.s) / 2 - b.y * V.s;
    aplica();
  }
  function centrarNaCruz(x, y) { const [cx, cy] = cruzTela(); V.tx = cx - x * V.s; V.ty = cy - y * V.s; aplica(); }
  // Anda e dá zoom até o lote. ponto = onde na tela ele deve parar (px); padrão: meio, um pouco pra cima.
  // O lote pisca em amarelo por uns segundos, pra achar no olho.
  function voarPara(id, ponto) {
    const l = lotes.find((x) => x.id === id); if (!l || !l.contorno) return;
    const [cx, cy] = geo(l).centro, alvo = Math.max(V.s, 90);
    const t0 = performance.now(), s0 = V.s, x0 = V.tx, y0 = V.ty;
    const [pX, pY] = ponto || [W() / 2, H() * 0.3];
    const xA = pX - cx * alvo, yA = pY - cy * alvo;
    const g = lotesG.querySelector(`[data-id="${id}"]`);
    if (g) { g.classList.remove('piscar'); void g.getBBox(); g.classList.add('piscar'); setTimeout(() => g.classList.remove('piscar'), 3200); }
    (function passo(t) {
      const k = Math.min(1, (t - t0) / 350), e = k * (2 - k);
      V.s = s0 + (alvo - s0) * e; V.tx = x0 + (xA - x0) * e; V.ty = y0 + (yA - y0) * e; aplica();
      if (k < 1) requestAnimationFrame(passo);
    })(t0);
  }

  // ---------- dedos ----------
  // 1 dedo: anda pelo mapa (ou toca). 2 dedos: anda + zoom. Arrastar nunca mexe em lote nem referência.
  const dedos = new Map();
  let gesto = null;

  function oQueTocou(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const ref = el && el.closest && el.closest('[data-ref]');
    const lote = el && el.closest && el.closest('[data-id]');
    if (modoPalmas) { // só palmeiras: lotes e chão são só referência
      const [X, Y] = posDedo(e);
      let melhor = null, dist = 30;
      for (const p of palmas) {
        if (p.x == null) continue;
        const [a, b] = tela(p.x, p.y), d = Math.hypot(a - X, b - Y);
        if (d < dist) { dist = d; melhor = p.id; }
      }
      return melhor ? { tipo: 'palma', id: melhor } : null;
    }
    if (modoChao) {
      if (ref && host.contains(ref) && ref.dataset.ref) return { tipo: 'ref', id: +ref.dataset.ref };
      // toque "gordo" em árvore / ponto / casa: o mais perto até 28 px
      const [X, Y] = posDedo(e);
      let melhor = null, dist = 28;
      for (const r of chao) {
        if (r.tipo === 'trilha') continue;
        const [a, b] = tela(r.x, r.y), d = Math.hypot(a - X, b - Y);
        if (d < dist) { dist = d; melhor = r.id; }
      }
      return melhor ? { tipo: 'ref', id: melhor } : null;
    }
    if (lote && host.contains(lote)) return { tipo: 'lote', id: +lote.dataset.id };
    const [X, Y] = posDedo(e);
    let melhor = null, dist = 28;
    for (const l of lotes) {
      if (!l.contorno) continue;
      const [a, b] = tela(...geo(l).centro), d = Math.hypot(a - X, b - Y);
      if (d < dist) { dist = d; melhor = l.id; }
    }
    if (melhor) return { tipo: 'lote', id: melhor };
    if (ref && host.contains(ref) && ref.dataset.ref) return { tipo: 'ref', id: +ref.dataset.ref };
    return null;
  }

  svg.addEventListener('pointerdown', (e) => {
    try { svg.setPointerCapture(e.pointerId); } catch { /* dedo já saiu */ }
    dedos.set(e.pointerId, posDedo(e));
    if (dedos.size === 2) {
      const [a, b] = [...dedos.values()];
      gesto = { tipo: 'pinca', d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    if (dedos.size > 2) return;
    const [X, Y] = posDedo(e);
    gesto = { tipo: 'toque', X, Y, tx: V.tx, ty: V.ty, alvo: oQueTocou(e), andou: false };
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
    if (gesto.tipo === 'toque' && !gesto.andou && cfg.aoTocar) cfg.aoTocar(gesto.alvo);
    gesto = null;
  }
  svg.addEventListener('pointerup', soltou);
  svg.addEventListener('pointercancel', soltou);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const [X, Y] = posDedo(e); zoomEm(X, Y, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  window.addEventListener('resize', aplica);

  // ---------- começo ----------
  desenhaChao();
  desenhaLotes();
  // sem vista guardada: enquadra tudo depois que a tela tiver tamanho
  requestAnimationFrame(() => (cfg.vista ? aplica() : enquadrar()));

  // ---------- o que o app pode pedir ----------
  return {
    enquadrar,
    voarPara,
    centrarNaCruz,
    setLotes(novos) { lotes = novos; desenhaLotes(); aplica(); },
    setChao(novo) { chao = novo; desenhaChao(); aplica(); },
    selecionar(s) {
      sel = s;
      desenhaChao(); lotes.filter((l) => l.contorno).forEach(desenhaLote); aplica();
    },
    modoChao(on) { modoChao = on; host.classList.toggle('m-modo-chao', on); aplica(); },
    setPalmas(lista) { palmas = lista; aplica(); },
    modoPalmas(on) { modoPalmas = on; host.classList.toggle('m-modo-palmas', on); aplica(); },
    previaPalma(on) { previaPalma = on; aplica(); },
    // previa: referência que segue a cruz. cruz(px): liga a cruz com `px` escondidos embaixo; cruz(-1) desliga.
    setPrevia(r) { previa = r; desenhaChao(); aplica(); },
    setPreviaLote(fn) { previaLote = fn; aplica(); },
    redesenhar() { desenhaChao(); aplica(); },
    cruz(baixo) { cruzBaixo = baixo; aplica(); },
    pontoCruz() { return noMundo(...cruzTela()); },
    info(id) { const l = lotes.find((x) => x.id === id); if (!l || !l.contorno) return null; const G = geo(l); return { centro: G.centro, vagas: G.vagas }; },
    temAlgo() { return !!caixa(); },
    caixa() { return caixa(); },
  };
}
