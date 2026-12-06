// VITRINE: o que o cliente pode ver. Montada aqui, a partir dos lotes, e gravada na nuvem em vitrine/catalogo.
// SÓ entra: espécie, nome científico, embalagem, altura, preço de varejo e atacado, "últimas unidades"
// e o mínimo do atacado. NUNCA entra: código, quantidade exata, observações, conferir, origem, lugar no mapa.
//
// O preço é de cada LOTE (lote.varejo, lote.atacado, por muda).
// config = { atacadoMin: 50 }  (um número pra tudo; guardado na nuvem em config/precos)
import { textoEmbalagemCurto, textoReais, valorReais, lerReais } from './lotes.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const ULTIMAS = 10; // 10 mudas ou menos = "Últimas unidades"
const preco = (n) => (typeof n === 'number' && n > 0 ? n : null);

const embs = (l) => [...(l.embalagens || [])].sort((a, b) => a - b);
export const vaiNaVitrine = (l) => l.tipo !== 'palmeira' && (l.situacao || 'venda') === 'venda' && l.vitrine !== false && l.qtd !== 0 && !!norm(l.especie);

// Junta os lotes à venda de mesma espécie + embalagem + preços. Preço diferente = linha separada.
export function montarVitrine(lotes, config) {
  const grupos = new Map();
  for (const l of lotes) {
    if (!vaiNaVitrine(l)) continue;
    const k = [norm(l.especie), embs(l).join('|'), preco(l.varejo), preco(l.atacado)].join('#');
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(l);
  }
  const itens = [];
  for (const ls of grupos.values()) {
    const mins = ls.map((l) => l.altMin).filter((n) => n != null);
    const maxs = ls.map((l) => l.altMax ?? l.altMin).filter((n) => n != null);
    const contados = ls.every((l) => typeof l.qtd === 'number');
    const total = ls.reduce((s, l) => s + (l.qtd || 0), 0);
    const comFoto = ls.filter((l) => l.foto).sort((a, b) => (b.mod || 0) - (a.mod || 0))[0]; // a do lote mais recente
    itens.push({
      especie: ls[0].especie.trim(),
      cientifico: (ls.find((l) => l.cientifico) || {}).cientifico || '',
      embalagens: embs(ls[0]),
      altMin: mins.length ? Math.min(...mins) : null,
      altMax: ls.some((l) => l.altMin != null && l.altMax == null) ? null : maxs.length ? Math.max(...maxs) : null,
      preco: preco(ls[0].varejo),
      atacado: preco(ls[0].atacado),
      ultimas: contados && total <= ULTIMAS,
      foto: comFoto ? comFoto.foto : null,
    });
  }
  itens.sort((a, b) => a.especie.localeCompare(b.especie, 'pt-BR') || (a.embalagens[0] || 0) - (b.embalagens[0] || 0)
    || (a.altMin ?? 0) - (b.altMin ?? 0) || (a.preco ?? 0) - (b.preco ?? 0));
  const min = Number(config.atacadoMin);
  return { atacadoMin: Number.isInteger(min) && min > 0 ? min : null, itens };
}

// ordem da folha: E, D, depois os novos (N) e o resto; dentro, pelo número
const LETRA = { E: 0, D: 1, N: 2 };
const ordemCodigo = (a, b) => (LETRA[a.codigo?.[0]] ?? 3) - (LETRA[b.codigo?.[0]] ?? 3)
  || String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true });

// Tela ☰ → 💲 Preços: lista dos lotes pra preencher sentado.
// ctx = { folha, lotes(), config, salvarLotes(), salvarConfig(), estadoVitrine(), toast(t), fechar(), irAoLote(id) }
let filtro = 'sem', posicao = 0;
// voltando: abre no mesmo ponto da lista em que estava
export function telaPrecos(ctx, voltando = false) {
  const f = ctx.folha;
  const todos = ctx.lotes();
  const comPreco = todos.filter((l) => preco(l.varejo)).length;
  const lista = todos.filter((l) => filtro === 'todos' || !preco(l.varejo)).sort(ordemCodigo);
  const bloco = (l, k, rot) => `<label class="${preco(l[k]) ? '' : 'vazio'}"><small>${rot}</small>
    <input inputmode="decimal" placeholder="R$ —" data-id="${l.id}" data-k="${k}" value="${valorReais(l[k])}"></label>`;
  f.className = 'folha on alta';
  f.innerHTML = `
    <div class="f-topo"><div class="f-tit"><h2>💲 Preços</h2><div class="cientifico">${esc(ctx.estadoVitrine())}</div></div>
      <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
    <div class="obs">${todos.length} lotes · <b>${comPreco} com preço</b> · preço por muda<br>
      <span class="p-min">📦 Atacado a partir de <input id="pMin" inputmode="numeric" value="${ctx.config.atacadoMin || ''}" placeholder="?"> mudas</span></div>
    <div class="chips"><button class="chip${filtro === 'sem' ? ' on' : ''}" data-f="sem">Sem preço (${todos.length - comPreco})</button>
      <button class="chip${filtro === 'todos' ? ' on' : ''}" data-f="todos">Todos</button></div>
    ${lista.length ? '' : `<div class="vazio">${filtro === 'sem' ? '🎉 Todos os lotes têm preço.' : 'Nenhum lote ainda.'}</div>`}
    ${lista.map((l) => `<div class="p-lote" data-l="${l.id}">
      <div class="p-nome"><span><span class="cod">${esc(l.codigo)}</span><b>${esc(l.especie)}</b> <small>· ${esc(textoEmbalagemCurto(l))} · ${l.qtd ?? '?'} mudas</small></span>
        ${l.contorno ? `<button class="p-ir" data-ir="${l.id}" type="button">📍 ver no mapa</button>` : '<small class="p-sem">📦 sem lugar</small>'}</div>
      <div class="f-precos edit">${bloco(l, 'varejo', '💲 Varejo')}${bloco(l, 'atacado', '📦 Atacado')}</div></div>`).join('')}`;
  f.scrollTop = voltando ? posicao : 0;
  f.onclick = (e) => {
    if (e.target.closest('[data-a="fechar"]')) { ctx.fechar(); return; }
    const ir = e.target.closest('[data-ir]');
    if (ir) { posicao = f.scrollTop; ctx.irAoLote(+ir.dataset.ir); return; }
    const b = e.target.closest('[data-f]');
    if (b) { filtro = b.dataset.f; telaPrecos(ctx); }
  };
  f.querySelector('#pMin').onchange = (e) => {
    const n = parseInt(e.target.value, 10);
    if (n > 0) ctx.config.atacadoMin = n; else delete ctx.config.atacadoMin;
    e.target.value = ctx.config.atacadoMin || '';
    ctx.salvarConfig();
    ctx.toast(n > 0 ? `📦 Atacado a partir de ${n} mudas` : '📦 Sem mínimo de atacado');
  };
  f.querySelectorAll('input[data-k]').forEach((inp) => {
    inp.onchange = () => {
      const l = todos.find((x) => x.id === +inp.dataset.id);
      if (!l) return;
      const v = lerReais(inp.value);
      if (v == null) delete l[inp.dataset.k]; else l[inp.dataset.k] = v;
      inp.value = valorReais(v);
      inp.parentElement.classList.toggle('vazio', v == null);
      ctx.salvarLotes();
      ctx.toast(`💲 ${l.codigo} · varejo ${textoReais(l.varejo)} · atacado ${textoReais(l.atacado)}`);
    };
  });
  // "Sem preço": o lote sai da lista quando você termina ele (varejo preenchido e foi pra outro lote)
  // PC: Enter grava e pula pro próximo campo (Tab também pula)
  f.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const campos = [...f.querySelectorAll('input')];
    const prox = campos[campos.indexOf(e.target) + 1];
    if (prox) prox.focus(); else e.target.blur();
  };
  f.onfocusout = (e) => {
    const linha = e.target.closest?.('[data-l]');
    if (!linha || filtro !== 'sem' || linha.contains(e.relatedTarget)) return;
    const l = todos.find((x) => x.id === +linha.dataset.l);
    if (l && preco(l.varejo)) linha.remove();
  };
}
