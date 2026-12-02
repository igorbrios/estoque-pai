// estoque-pai — Fase 2: desenhar o chão do viveiro (árvores, trilhas, construções, pontos).
import { criarMapa, TIPOS_REF, PONTOS } from './mapa/mapa.js';
import { criarEditorChao } from './mapa/chao.js';
import { area, onde } from './mapa/geometria.js';
import { diametroDaEmbalagem } from './embalagens.js';
import * as armazem from './armazem.js';

const SITUACAO = {
  venda: { ic: '✓', tx: 'À venda' },
  crescendo: { ic: '⟳', tx: 'Crescendo' },
  reservado: { ic: '●', tx: 'Reservado' },
};
const reais = (n) => 'R$ ' + n.toLocaleString('pt-BR');
const num = (n, c = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: c });
const curto = (t) => (t.length > 10 ? t.slice(0, 8) + '.' : t);
const $ = (id) => document.getElementById(id);

// ---------- dados guardados no celular ----------
const chao = (await armazem.ler('chao')) || [];
const lotes = (await armazem.ler('lotes')) || []; // os lotes de verdade entram na Fase 3
const vista = (await armazem.ler('vista')) || null;
function salvarChao(c) {
  resumo();
  return armazem.gravar('chao', c).catch(() => toast('⚠ Não consegui guardar. Tente de novo.'));
}

let modo = 'ver'; // 'ver' | 'chao'

const mapa = criarMapa($('mapa'), {
  chao,
  lotes,
  vista,
  margemTopo: 60,
  diametro: (l) => diametroDaEmbalagem(l.embalagem),
  classe: (l) => 'st-' + (l.situacao || 'venda'),
  etiqueta: (l, nivel) => nivel === 'longe'
    ? [`${curto(l.especie)} ${l.qtd}`]
    : [nivel === 'medio' ? curto(l.especie) : l.especie, `${(SITUACAO[l.situacao] || SITUACAO.venda).ic} ${l.qtd} · ${l.embalagem}L`],
  aoTocar,
  aoMudarVista: (v) => armazem.gravar('vista', v).catch(() => {}),
});

const editor = criarEditorChao({
  mapa,
  painel: $('painelChao'),
  chao,
  salvar: salvarChao,
  toast,
  aviso: (html) => { if (modo === 'chao') $('aviso').innerHTML = html; },
});

// ---------- toque no mapa ----------
function aoTocar(alvo) {
  if (modo === 'chao') { editor.tocar(alvo); return; }
  if (alvo && alvo.tipo === 'lote') { abrirFicha(alvo.id); return; }
  fecharFicha();
  if (alvo && alvo.tipo === 'ref') {
    const r = chao.find((x) => x.id === alvo.id);
    if (r) toast(`${r.tipo === 'ponto' ? PONTOS[r.icone][0] : TIPOS_REF[r.tipo][0]} ${r.nome} · para mudar, toque em 🗺 Chão`);
  }
}

// ---------- modos ----------
function setModo(m) {
  if (modo === 'chao' && m !== 'chao') editor.sair();
  modo = m;
  fecharFicha();
  document.body.classList.toggle('modo-chao', m === 'chao');
  mapa.modoChao(m === 'chao');
  $('titulo').textContent = m === 'chao' ? '🗺 Editando o chão' : '🌳 Viveiro do Pai';
  $('bChao').textContent = m === 'chao' ? 'Pronto ✓' : '🗺 Chão';
  resumo();
  const nav = $('nav');
  if (m === 'chao') {
    nav.className = 'modos ferramentas';
    nav.innerHTML = Object.entries(TIPOS_REF).map(([k, [ic, tx]]) => `<button data-t="${k}"><span>${ic}</span>＋ ${tx}</button>`).join('');
    nav.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => editor.novo(b.dataset.t)));
    editor.atualizaAviso();
  } else {
    nav.className = 'modos';
    nav.innerHTML = `<button class="on"><span>👁</span>Ver</button><button disabled><span>✋</span>Mover</button><button disabled><span>✏️</span>Formato</button><button disabled><span>🔍</span>Buscar</button>`;
    $('aviso').innerHTML = !chao.length && !lotes.length
      ? '<b>VER</b> · O mapa está vazio. Toque em <b>🗺 Chão</b> lá em cima para desenhar o viveiro.'
      : '<b>VER</b> · Toque num lote para ver detalhes. Arraste para andar. Dois dedos: zoom.';
  }
}
$('bChao').onclick = () => setModo(modo === 'chao' ? 'ver' : 'chao');
// ao digitar, o navegador às vezes rola a tela pra mostrar o campo: depois, volta tudo pro lugar
$('area').addEventListener('focusout', () => { $('area').scrollTop = 0; document.querySelector('.app').scrollTop = 0; });
$('bTudo').onclick = () => mapa.enquadrar();

// ---------- cabeçalho ----------
function resumo() {
  if (modo === 'chao') {
    const n = (t) => chao.filter((r) => r.tipo === t).length;
    $('resumo').textContent = `${n('arvore')} árvores · ${n('trilha')} trilhas · ${n('casa')} construções · ${n('ponto')} pontos`;
    return;
  }
  const mudas = lotes.reduce((s, l) => s + (l.qtd || 0), 0);
  $('resumo').textContent = lotes.length ? `${lotes.length} lotes · ${mudas.toLocaleString('pt-BR')} mudas` : `Chão: ${chao.length} referências · lotes na Fase 3`;
}

// ---------- ficha do lote (usada a partir da Fase 3) ----------
const ficha = $('ficha');
function abrirFicha(id) {
  const l = lotes.find((x) => x.id === id);
  if (!l) return;
  mapa.selecionar({ tipo: 'lote', id });
  const { centro, vagas } = mapa.info(id);
  const st = SITUACAO[l.situacao] || SITUACAO.venda;
  ficha.innerHTML = `
    <div class="alca"></div>
    <div class="f-topo">
      <div class="f-tit"><h2>${l.especie}</h2><span class="selo st-${l.situacao || 'venda'}">${st.ic} ${st.tx}</span></div>
      <button class="f-fechar" id="fFechar" aria-label="Fechar">✕</button>
    </div>
    <div class="f-grade">
      <div><small>Embalagem</small><b>${l.embalagem} L</b></div>
      <div><small>Altura</small><b>${l.altura || '—'}</b></div>
      <div><small>Quantidade</small><b>${l.qtd}</b></div>
      ${l.valor ? `<div><small>Valor un.</small><b>${reais(l.valor)}</b></div><div class="dupla"><small>Total do lote</small><b>${reais(l.qtd * l.valor)}</b></div>` : ''}
    </div>
    <div class="f-onde">📍 ${onde(centro[0], centro[1], chao)}</div>
    <div class="f-espaco">Ocupa ${num(area(l.contorno))} m² · cabem ${vagas} · sobram ${Math.max(0, vagas - l.qtd)} lugares</div>`;
  ficha.classList.add('on');
  $('fFechar').onclick = fecharFicha;
}
function fecharFicha() {
  if (!ficha.classList.contains('on')) return;
  ficha.classList.remove('on');
  mapa.selecionar(null);
}

// ---------- aviso rápido ----------
let tToast = 0;
function toast(t) {
  const el = $('toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(tToast);
  tToast = setTimeout(() => el.classList.remove('on'), 2800);
}

setModo('ver');

// ---------- funcionar sem internet ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
