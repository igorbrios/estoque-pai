// estoque-pai — Fase 1: ver o mapa e tocar no lote.
import { criarMapa } from './mapa/mapa.js';
import { area, onde } from './mapa/geometria.js';
import { EMBALAGENS, MUNDO, MARCOS, TRILHAS, LOTES, VISTA_INICIAL } from './dados-exemplo.js';

const SITUACAO = {
  venda: { ic: '✓', tx: 'À venda' },
  crescendo: { ic: '⟳', tx: 'Crescendo' },
  reservado: { ic: '●', tx: 'Reservado' },
};
const reais = (n) => 'R$ ' + n.toLocaleString('pt-BR');
const num = (n, c = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: c });
const curto = (t) => (t.length > 10 ? t.slice(0, 8) + '.' : t);
const $ = (id) => document.getElementById(id);

const lotes = LOTES;

const mapa = criarMapa($('mapa'), {
  mundo: MUNDO,
  marcos: MARCOS,
  trilhas: TRILHAS,
  lotes,
  margemTopo: 60,
  diametro: (l) => EMBALAGENS[l.embalagem],
  classe: (l) => 'st-' + l.situacao,
  // de longe: 1 linha curta. Mais perto: nome + situação, quantidade e embalagem.
  etiqueta: (l, nivel) => nivel === 'longe'
    ? [`${curto(l.especie)} ${l.qtd}`]
    : [nivel === 'medio' ? curto(l.especie) : l.especie, `${SITUACAO[l.situacao].ic} ${l.qtd} · ${l.embalagem}`],
  aoTocar: (id) => (id ? abrirFicha(id) : fecharFicha()),
});

// ---------- cabeçalho ----------
function resumo() {
  const mudas = lotes.reduce((s, l) => s + l.qtd, 0);
  const venda = lotes.filter((l) => l.situacao === 'venda').reduce((s, l) => s + l.qtd * l.valor, 0);
  $('resumo').textContent = `${lotes.length} lotes · ${mudas.toLocaleString('pt-BR')} mudas · ${reais(venda)} à venda`;
}

// ---------- ficha do lote ----------
const ficha = $('ficha');
function abrirFicha(id) {
  const l = lotes.find((x) => x.id === id);
  if (!l) return;
  mapa.selecionar(id);
  const { centro, vagas } = mapa.info(id);
  const st = SITUACAO[l.situacao];
  ficha.innerHTML = `
    <div class="alca"></div>
    <div class="f-topo">
      <div class="f-tit"><h2>${l.especie}</h2><span class="selo st-${l.situacao}">${st.ic} ${st.tx}</span></div>
      <button class="f-fechar" id="fFechar" aria-label="Fechar">✕</button>
    </div>
    <div class="f-grade">
      <div><small>Embalagem</small><b>${l.embalagem}</b></div>
      <div><small>Altura</small><b>${l.altura}</b></div>
      <div><small>Quantidade</small><b>${l.qtd}</b></div>
      <div><small>Valor un.</small><b>${reais(l.valor)}</b></div>
      <div class="dupla"><small>Total do lote</small><b>${reais(l.qtd * l.valor)}</b></div>
    </div>
    <div class="f-onde">📍 ${onde(centro[0], centro[1], MARCOS)}</div>
    <div class="f-espaco">Ocupa ${num(area(l.contorno))} m² · cabem ${vagas} · sobram ${Math.max(0, vagas - l.qtd)} lugares</div>`;
  ficha.classList.add('on');
  $('fFechar').onclick = fecharFicha;
}
function fecharFicha() {
  ficha.classList.remove('on');
  mapa.selecionar(null);
}

// ---------- botões ----------
$('bTudo').onclick = () => mapa.enquadrar();

resumo();
requestAnimationFrame(() => mapa.enquadrar(VISTA_INICIAL));

// ---------- funcionar sem internet ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
