// VITRINE: o que o cliente pode ver. Montada aqui, a partir dos lotes, e gravada na nuvem em vitrine/catalogo.
// SÓ entra: espécie, nome científico, embalagem, altura, preço e "últimas unidades".
// NUNCA entra: código, quantidade exata, observações, conferir, origem, lugar no mapa.
//
// precos = { 'ipe roxo|1.7': 15, 'cerejeira amburana|5|8': 45 }  (espécie + embalagem → reais)
import { textoEmbalagemCurto, textoAltura } from './lotes.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const ULTIMAS = 10; // 10 mudas ou menos = "Últimas unidades"

const embs = (l) => [...(l.embalagens || [])].sort((a, b) => a - b);
export const chavePreco = (l) => [norm(l.especie), ...embs(l)].join('|');
export const vaiNaVitrine = (l) => (l.situacao || 'venda') === 'venda' && l.vitrine !== false && l.qtd !== 0 && !!norm(l.especie);

// Junta os lotes à venda por espécie + embalagem. Devolve só os campos públicos.
export function montarVitrine(lotes, precos) {
  const grupos = new Map();
  for (const l of lotes) {
    if (!vaiNaVitrine(l)) continue;
    const k = chavePreco(l);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(l);
  }
  const itens = [];
  for (const [k, ls] of grupos) {
    const mins = ls.map((l) => l.altMin).filter((n) => n != null);
    const maxs = ls.map((l) => l.altMax ?? l.altMin).filter((n) => n != null);
    const contados = ls.every((l) => typeof l.qtd === 'number');
    const total = ls.reduce((s, l) => s + (l.qtd || 0), 0);
    const p = precos[k];
    itens.push({
      especie: ls[0].especie.trim(),
      cientifico: (ls.find((l) => l.cientifico) || {}).cientifico || '',
      embalagens: embs(ls[0]),
      altMin: mins.length ? Math.min(...mins) : null,
      altMax: ls.some((l) => l.altMin != null && l.altMax == null) ? null : maxs.length ? Math.max(...maxs) : null,
      preco: typeof p === 'number' && p > 0 ? p : null,
      ultimas: contados && total <= ULTIMAS,
    });
  }
  return itens.sort((a, b) => a.especie.localeCompare(b.especie, 'pt-BR') || (a.embalagens[0] || 0) - (b.embalagens[0] || 0));
}

const reais = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerReais = (t) => {
  const s = String(t || '').replace(/[^\d,.]/g, '');
  const n = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

// Tela ☰ → 💲 Preços. ctx = { folha, lotes(), precos, salvarPrecos(), estadoVitrine(), fechar() }
export function telaPrecos(ctx) {
  const f = ctx.folha;
  const grupos = new Map(); // espécie → Map(chave → {emb, lotes, mudas})
  for (const l of ctx.lotes()) {
    if (!vaiNaVitrine(l)) continue;
    const e = norm(l.especie);
    if (!grupos.has(e)) grupos.set(e, { nome: l.especie.trim(), tam: new Map() });
    const g = grupos.get(e).tam, k = chavePreco(l);
    if (!g.has(k)) g.set(k, { l, lotes: 0, mudas: 0, medir: false });
    const t = g.get(k);
    t.lotes++; t.mudas += l.qtd || 0; if (l.qtd == null) t.medir = true;
  }
  const esps = [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const semPreco = esps.reduce((s, g) => s + [...g.tam.keys()].filter((k) => !ctx.precos[k]).length, 0);
  f.className = 'folha on alta';
  f.innerHTML = `
    <div class="f-topo"><div class="f-tit"><h2>💲 Preços</h2><div class="cientifico">${esc(ctx.estadoVitrine())}</div></div>
      <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
    <div class="obs">Um preço para cada <b>espécie + embalagem</b> à venda. Em branco = <b>"Consulte"</b> na vitrine.${semPreco ? ` Faltam <b>${semPreco}</b>.` : ''}</div>
    ${esps.length ? '' : '<div class="vazio">Nenhum lote ✓ À venda ainda.</div>'}
    ${esps.map((g) => `<div class="p-esp"><h4>${esc(g.nome)}</h4>
      ${[...g.tam].map(([k, t]) => `<div class="p-linha"><b>${esc(textoEmbalagemCurto(t.l))}</b>
        <small>${t.medir ? '? mudas' : t.mudas + ' mudas'}${t.lotes > 1 ? ` · ${t.lotes} lotes` : ''}<br>${esc(textoAltura(t.l))}</small>
        <input inputmode="decimal" placeholder="R$" data-k="${esc(k)}" value="${ctx.precos[k] ? reais(ctx.precos[k]) : ''}" class="${ctx.precos[k] ? '' : 'vazio'}"></div>`).join('')}
    </div>`).join('')}`;
  f.scrollTop = 0;
  f.onclick = (e) => { if (e.target.closest('[data-a="fechar"]')) ctx.fechar(); };
  f.querySelectorAll('input[data-k]').forEach((inp) => {
    inp.onchange = () => {
      const k = inp.dataset.k, v = lerReais(inp.value);
      if (v == null) delete ctx.precos[k]; else ctx.precos[k] = v;
      inp.value = v == null ? '' : reais(v);
      inp.classList.toggle('vazio', v == null);
      ctx.salvarPrecos();
    };
  });
}
