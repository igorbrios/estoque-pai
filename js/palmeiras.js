// PALMEIRAS: unidades enterradas no chão, espalhadas entre os lotes. Cada uma é 1 muda, num ponto do mapa.
// Ficam na mesma lista dos lotes (sobem pra nuvem e vão no backup junto), com:
//   { id, codigo: 'P01', tipo: 'palmeira', especie, altura (m, de 0,5 em 0,5), situacao, obs, x, y, mod }
// Têm aba própria no mapa: lá os lotes ficam apagados e não respondem ao toque.
//
// ctx = { mapa, chao, folha, todos() (lista viva de lotes + palmeiras), salvar(), atualizar(), toast(t), aviso(html) }
import { onde } from './mapa/geometria.js';
import { SITUACAO, TAMANHOS_PALMEIRA, ehPalmeira, proximoCodigo, proximoId, centroDe } from './lotes.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
export const textoTamanho = (p) => (p.altura ? `${num(p.altura)} m` : '—');

export function criarPalmeiras(ctx) {
  const folha = ctx.folha;
  const palmas = () => ctx.todos().filter(ehPalmeira);
  const achar = (id) => palmas().find((p) => p.id === id);
  let colocando = null; // { p, tipo: 'nova' | 'copia' | 'mudar' }

  const abrir = (html, alta = false) => {
    folha.className = 'folha on' + (alta ? ' alta' : '');
    folha.innerHTML = html;
    folha.scrollTop = 0;
    folha.onkeydown = null;
  };
  function fechar() {
    folha.className = 'folha';
    folha.onclick = null;
    folha.onkeydown = null;
    ctx.mapa.selecionar(null);
  }
  function pararDeColocar() {
    colocando = null;
    ctx.mapa.previaPalma(false);
    ctx.mapa.cruz(-1);
  }
  const avisoPadrao = () => ctx.aviso('<b>🌴 PALMEIRAS</b> · Toque numa palmeira para ver. Os lotes ficam só de referência.');

  // lote mais perto (pra achar a palmeira andando)
  function loteMaisPerto(p) {
    let melhor = null, dist = Infinity;
    for (const l of ctx.todos()) {
      if (ehPalmeira(l) || !l.contorno) continue;
      const [x, y] = centroDe(l), d = Math.hypot(x - p.x, y - p.y);
      if (d < dist) { dist = d; melhor = l; }
    }
    return melhor ? { l: melhor, d: dist } : null;
  }

  // ---------- FICHA ----------
  function ficha(id) {
    const p = achar(id);
    if (!p) return;
    pararDeColocar();
    ctx.mapa.selecionar({ tipo: 'palma', id });
    const perto = loteMaisPerto(p);
    const s = SITUACAO[p.situacao] || SITUACAO.venda;
    abrir(`
      <div class="alca"></div>
      <div class="f-topo"><div class="f-tit"><span class="cod palma">${esc(p.codigo)}</span><h2 style="display:inline">${esc(p.especie)}</h2></div>
        <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
      <div class="f-grade p-grade">
        <div><small>Tamanho</small><b>${textoTamanho(p)}</b></div>
        <div><small>Situação</small><b>${s.ic} ${s.tx}</b></div>
        <div><small>Preço</small><b class="laranja">ainda sem</b></div>
        <div><small>Perto de</small><b>${perto ? esc(perto.l.codigo) + ` <small>(${num(Math.round(perto.d))} m)</small>` : '—'}</b></div>
      </div>
      ${p.obs ? `<div class="obs">📝 ${esc(p.obs)}</div>` : ''}
      <div class="f-onde">📍 ${esc(onde(p.x, p.y, ctx.chao))}</div>
      <button class="btn amarelo grande-acao" data-a="duplicar">📑 Duplicar</button>
      <button class="btn verde-agua grande-acao" data-a="mudar">📍 Mudar de lugar</button>
      <div class="acoes"><button class="btn pri" data-a="corrigir">✏️ Corrigir</button><button class="btn perigo" data-a="apagar">🗑 Apagar</button></div>`);
    folha.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'fechar') fechar();
      if (a === 'duplicar') duplicar(p);
      if (a === 'mudar') colocar(p, 'mudar');
      if (a === 'corrigir') formulario(p);
      if (a === 'apagar' && confirm(`Apagar ${p.codigo} ${p.especie} ${textoTamanho(p)}?\n(vendida, morreu…) Isso não tem volta, a não ser por um backup.`)) {
        ctx.todos().splice(ctx.todos().indexOf(p), 1);
        ctx.salvar(); ctx.atualizar(); fechar();
        ctx.toast(`🗑 ${p.codigo} apagada`);
      }
    };
  }

  // ---------- COLOCAR (nova, cópia ou mudar de lugar) ----------
  function colocar(p, tipo) {
    colocando = { p, tipo };
    ctx.mapa.selecionar(null);
    const titulo = tipo === 'nova' ? '🌴 Palmeira nova' : tipo === 'copia' ? `📑 Cópia de ${esc(p.de)}` : `📍 Mudando ${esc(p.codigo)}`;
    const sub = tipo === 'nova' ? 'Depois você escolhe espécie e tamanho' : `${esc(p.especie)} · ${textoTamanho(p)}`;
    ctx.aviso(tipo === 'copia'
      ? `<b>📑 CÓPIA</b> · Mova o mapa até a cruz ficar onde está a outra ${esc(p.especie)}. Depois toque <b>📍 Colocar aqui</b>.`
      : '<b>NO OLHO</b> · Mova o mapa até a cruz ficar onde a palmeira está. Depois toque <b>📍 Colocar aqui</b>.');
    abrir(`
      <div class="f-topo"><div class="f-tit"><b class="grande">${titulo}</b><div class="cientifico">${sub}</div></div>
        <button class="f-fechar" data-a="cancelar" aria-label="Cancelar">✕</button></div>
      <div class="acoes"><button class="btn" data-a="cancelar">Cancelar</button><button class="btn verde-agua" data-a="ok">📍 Colocar aqui</button></div>`);
    ctx.mapa.cruz(folha.offsetHeight);
    if (tipo === 'mudar') ctx.mapa.centrarNaCruz(p.x, p.y);
    ctx.mapa.previaPalma(true);
    if (tipo === 'mudar') ctx.mapa.setPalmas(palmas().filter((x) => x !== p)); // a de verdade some enquanto a fantasma anda
    folha.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancelar') {
        pararDeColocar(); ctx.atualizar(); avisoPadrao();
        if (tipo === 'mudar') ficha(p.id); else fechar();
      }
      if (a !== 'ok') return;
      const [x, y] = ctx.mapa.pontoCruz();
      const arred = (n) => Math.round(n * 100) / 100; // centímetro basta
      pararDeColocar(); avisoPadrao();
      if (tipo === 'mudar') {
        p.x = arred(x); p.y = arred(y);
        ctx.salvar(); ctx.atualizar(); ctx.toast(`✓ ${p.codigo} mudou de lugar`); ficha(p.id);
        return;
      }
      if (tipo === 'nova') { formulario({ ...p, x: arred(x), y: arred(y) }, true); return; }
      // cópia: já entra
      const nova = { id: proximoId(ctx.todos()), codigo: proximoCodigo(ctx.todos(), 'P'), tipo: 'palmeira',
        especie: p.especie, altura: p.altura, situacao: p.situacao || 'venda', obs: '', x: arred(x), y: arred(y) };
      ctx.todos().push(nova); ctx.salvar(); ctx.atualizar();
      depoisDaCopia(nova);
    };
  }
  function depoisDaCopia(p) {
    ctx.mapa.selecionar({ tipo: 'palma', id: p.id });
    abrir(`
      <div class="f-topo"><div class="f-tit"><b class="grande">✓ ${esc(p.codigo)} colocada</b><div class="cientifico">${esc(p.especie)} · ${textoTamanho(p)}</div></div>
        <button class="f-fechar" data-a="pronto" aria-label="Pronto">✕</button></div>
      <div class="acoes"><button class="btn" data-a="pronto">Pronto</button><button class="btn amarelo" data-a="mais">📑 Mais uma</button></div>`);
    folha.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'pronto') fechar();
      if (a === 'mais') duplicar(p);
    };
  }
  function duplicar(p) {
    colocar({ de: p.codigo, especie: p.especie, altura: p.altura, situacao: p.situacao }, 'copia');
  }

  // ---------- NOVA / CORRIGIR ----------
  function formulario(p, nova = false) {
    if (nova) { ctx.mapa.setPalmas([...palmas(), p]); }
    ctx.mapa.selecionar({ tipo: 'palma', id: p.id });
    const especies = [...new Set(palmas().map((x) => x.especie).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    let altura = p.altura ?? null, situacao = p.situacao || 'venda';
    const codigo = nova ? proximoCodigo(ctx.todos(), 'P') : p.codigo;
    abrir(`
      <div class="f-topo"><div class="f-tit"><h2>${nova ? '🌴 Palmeira nova' : '✏️ Corrigir'} <span class="cod palma">${esc(codigo)}</span></h2></div>
        <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
      <label>Espécie</label><input id="pEsp" list="pEspL" value="${esc(p.especie || '')}" placeholder="ex.: Juçara" autocomplete="off">
      <datalist id="pEspL">${especies.map((e) => `<option value="${esc(e)}">`).join('')}</datalist>
      ${especies.length ? `<div class="chips sug">${especies.slice(0, 12).map((e) => `<button class="chip mini-chip" data-esp="${esc(e)}">${esc(e)}</button>`).join('')}</div>` : ''}
      <label>Tamanho (altura)</label>
      <div class="chips" id="pTam">${TAMANHOS_PALMEIRA.map((t) => `<button class="chip${altura === t ? ' on' : ''}" data-t="${t}">${num(t)}${t === 5 ? ' m' : ''}</button>`).join('')}</div>
      <label>Situação</label>
      <div class="chips">${Object.entries(SITUACAO).map(([k, s]) => `<button class="chip${situacao === k ? ' on' : ''}" data-s="${k}">${s.ic} ${s.tx}</button>`).join('')}</div>
      <label>Observação</label><input id="pObs" value="${esc(p.obs || '')}" placeholder="opcional" autocomplete="off">
      <div class="acoes"><button class="btn" data-a="fechar">Cancelar</button><button class="btn verde-agua" data-a="salvar">✓ Salvar</button></div>`, true);
    folha.onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); folha.querySelector('[data-a="salvar"]').click(); } };
    folha.onclick = (e) => {
      const esp = e.target.closest('[data-esp]');
      if (esp) { folha.querySelector('#pEsp').value = esp.dataset.esp; return; }
      const t = e.target.closest('[data-t]');
      if (t) { altura = +t.dataset.t; folha.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b === t)); return; }
      const s = e.target.closest('[data-s]');
      if (s) { situacao = s.dataset.s; folha.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b === s)); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'fechar') { if (nova) { ctx.atualizar(); fechar(); } else ficha(p.id); return; }
      if (a !== 'salvar') return;
      const especie = folha.querySelector('#pEsp').value.trim().replace(/\s+/g, ' ');
      if (!especie) { ctx.toast('Escreva a espécie'); folha.querySelector('#pEsp').focus(); return; }
      if (!altura) { ctx.toast('Escolha o tamanho'); return; }
      const dados = { especie, altura, situacao, obs: folha.querySelector('#pObs').value.trim() };
      if (nova) {
        const n = { id: proximoId(ctx.todos()), codigo: proximoCodigo(ctx.todos(), 'P'), tipo: 'palmeira', ...dados, x: p.x, y: p.y };
        ctx.todos().push(n); ctx.salvar(); ctx.atualizar();
        ctx.toast(`🌴 ${n.codigo} ${especie} ${textoTamanho(n)} salva`);
        ficha(n.id);
        return;
      }
      Object.assign(p, dados);
      ctx.salvar(); ctx.atualizar(); ctx.toast(`✓ ${p.codigo} salva`); ficha(p.id);
    };
  }

  return {
    entrar() { avisoPadrao(); },
    sair() { pararDeColocar(); fechar(); },
    tocar(alvo) {
      if (colocando) return; // colocando: o toque não escolhe nada
      if (alvo && alvo.tipo === 'palma') ficha(alvo.id); else fechar();
    },
    nova() { colocar({ especie: '', altura: null, situacao: 'venda' }, 'nova'); },
    resumo() {
      const ps = palmas();
      const esp = new Set(ps.map((p) => (p.especie || '').toLowerCase())).size;
      return ps.length ? `${ps.length} ${ps.length === 1 ? 'unidade' : 'unidades'} · ${esp} ${esp === 1 ? 'espécie' : 'espécies'}` : 'nenhuma ainda · toque ＋ Palmeira';
    },
  };
}
