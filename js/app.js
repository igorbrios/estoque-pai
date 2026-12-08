// estoque-pai — Fase 3: sua planilha no mapa, cadastrar lotes, backup.
import { criarMapa, TIPOS_REF, PONTOS } from './mapa/mapa.js';
import { criarEditorChao } from './mapa/chao.js';
import { SITUACAO, aMedir, diametro, textoEmbalagemCurto, lerPlanilha, juntarPlanilha, textoEmbalagem, enfileirar, proximoId, ehPalmeira } from './lotes.js';
import { criarPalmeiras } from './palmeiras.js';
import { PLANILHA_INICIAL } from './planilha-inicial.js';
import { CHAO_BASE, VERSAO_BASE } from './chao-base.js';
import { criarTelas } from './telas.js';
import { montarVitrine, telaPrecos } from './vitrine.js';
import { salvarBackup, lerBackup } from './backup.js';
import { exportarPlanilha } from './planilha.js';
import * as armazem from './armazem.js';

const VERSAO_APP = 'v22'; // igual à VERSAO do sw.js
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const curto = (t) => (t.length > 11 ? t.slice(0, 9) + '.' : t);

// ---------- dados guardados no celular ----------
const chao = (await armazem.ler('chao')) || [];
let lotes = (await armazem.ler('lotes')) || [];
const vista = (await armazem.ler('vista')) || null;
let ultimoBackup = (await armazem.ler('ultimoBackup')) || null;
const precos = (await armazem.ler('precos')) || {}; // ajustes da vitrine: { atacadoMin } (o preço fica em cada lote)

const erroGuardar = () => toast('⚠ Não consegui guardar. Tente de novo.');
// salva no celular; se a nuvem estiver ligada, ela marca a hora da mudança e sobe quando tiver rede
let nuvem = null, estadoNuvem = null;
function salvarChao(c) { nuvem?.salvouChao(); resumo(); return armazem.gravar('chao', c).catch(erroGuardar); }
function salvarLotes() { nuvem?.salvouLotes(); resumo(); return armazem.gravar('lotes', lotes).catch(erroGuardar); }
function salvarPrecos() { nuvem?.salvouPrecos(); return armazem.gravar('precos', precos).catch(erroGuardar); }

let modo = 'ver'; // 'ver' | 'chao' | 'colocar' | 'palmas'
const soLotes = () => lotes.filter((l) => !ehPalmeira(l)); // `lotes` guarda as palmeiras também (nuvem e backup iguais)

const mapa = criarMapa($('mapa'), {
  chao,
  lotes: lotes.filter((l) => l.contorno && !ehPalmeira(l)),
  vista,
  margemTopo: 60,
  diametro,
  // à venda: azul = já tem preço de varejo, verde = ainda sem preço
  classe: (l) => (aMedir(l) ? 'medir' : 'st-' + (l.situacao || 'venda') + ((l.situacao || 'venda') === 'venda' && l.varejo > 0 ? ' com-preco' : '')),
  soEtiquetaSelecionada: true, // o nome só aparece no lote tocado
  etiqueta: (l, nivel) => {
    const nome = nivel === 'perto' ? l.especie : curto(l.especie);
    if (nivel === 'longe') return [`${l.codigo} ${aMedir(l) ? '⚠' : l.qtd}`];
    const conf = l.conferir && l.conferir.length ? ' ⚠' : '';
    return [nome + conf, aMedir(l) ? '⚠ a medir' : `${(SITUACAO[l.situacao] || SITUACAO.venda).ic} ${l.qtd} · ${textoEmbalagemCurto(l)}`];
  },
  aoTocar,
  aoMudarVista: (v) => armazem.gravar('vista', v).catch(() => {}),
});
const atualizarMapa = () => { mapa.setLotes(lotes.filter((l) => l.contorno && !ehPalmeira(l))); mapa.setPalmas(lotes.filter(ehPalmeira)); resumo(); };
mapa.setPalmas(lotes.filter(ehPalmeira));

const editor = criarEditorChao({
  mapa,
  painel: $('painelChao'),
  chao,
  salvar: salvarChao,
  toast,
  aviso: (html) => { if (modo === 'chao') $('aviso').innerHTML = html; },
});

const telas = criarTelas({
  mapa,
  chao,
  folha: $('folha'),
  lotes: () => lotes,
  salvar: salvarLotes,
  atualizarMapa,
  toast,
  entrar: (m, titulo, sub) => setModo(m, titulo, sub),
  fotos: {
    pode: () => !!nuvem?.podeFoto(),
    salvar: (id, f) => (nuvem ? nuvem.salvarFoto(id, f) : Promise.reject(new Error('sem nuvem'))),
    apagar: (id) => nuvem?.apagarFoto(id),
    ler: (id) => (nuvem ? nuvem.lerFoto(id) : Promise.resolve(null)),
  },
  sair: () => setModo('ver'),
});

const palmeiras = criarPalmeiras({
  mapa,
  chao,
  folha: $('folha'),
  todos: () => lotes,
  salvar: salvarLotes,
  atualizar: atualizarMapa,
  toast,
  aviso: (html) => { if (modo === 'palmas') $('aviso').innerHTML = html; },
});

// ---------- toque no mapa ----------
function aoTocar(alvo) {
  fecharMenu();
  if (modo === 'chao') { editor.tocar(alvo); return; }
  if (modo === 'palmas') { palmeiras.tocar(alvo); return; }
  if (modo === 'colocar') return; // colocando: o toque não escolhe nada
  if (alvo && alvo.tipo === 'lote') { telas.ficha(alvo.id); return; }
  telas.fechar();
  if (alvo && alvo.tipo === 'ref') {
    const r = chao.find((x) => x.id === alvo.id);
    if (r) toast(`${r.tipo === 'ponto' ? PONTOS[r.icone][0] : TIPOS_REF[r.tipo][0]} ${r.nome} · para mudar, toque em 🗺 Chão`);
  }
}

// ---------- modos ----------
function setModo(m, titulo, sub) {
  if (modo === 'chao' && m !== 'chao') editor.sair();
  if (modo === 'colocar' && m !== 'colocar') { mapa.setPreviaLote(null); mapa.cruz(-1); }
  if (modo === 'palmas' && m !== 'palmas') palmeiras.sair();
  modo = m;
  fecharMenu();
  if (m !== 'colocar') telas.fechar();
  document.body.classList.toggle('modo-chao', m === 'chao');
  document.body.classList.toggle('modo-colocar', m === 'colocar');
  document.body.classList.toggle('modo-palmas', m === 'palmas');
  mapa.modoChao(m === 'chao');
  mapa.modoPalmas(m === 'palmas');
  $('bPalmas').classList.toggle('on', m === 'palmas');
  $('titulo').textContent = titulo || (m === 'chao' ? '🗺 Editando o chão' : m === 'palmas' ? '🌴 Palmeiras' : '🌳 Viveiro do Pai');
  $('bChao').textContent = m === 'chao' ? 'Pronto ✓' : '🗺 Chão';
  $('resumo').dataset.fixo = sub || '';
  resumo();
  const nav = $('nav');
  if (m === 'chao') {
    nav.style.display = '';
    nav.className = 'modos ferramentas';
    nav.innerHTML = Object.entries(TIPOS_REF).map(([k, [ic, tx]]) => `<button data-t="${k}"><span>${ic}</span>＋ ${tx}</button>`).join('');
    nav.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => editor.novo(b.dataset.t)));
    editor.atualizaAviso();
  } else {
    nav.style.display = 'none'; // sem rodapé: mais mapa na tela
    nav.innerHTML = '';
    if (m === 'palmas') palmeiras.entrar();
    else if (m === 'colocar') $('aviso').innerHTML = '<b>NO OLHO</b> · Arraste o <b>mapa</b> até a cruz ficar no meio do lote. Depois toque <b>✓ Colocar aqui</b>.';
    else avisoVer();
  }
  botoesFlutuantes();
}
function avisoVer() {
  const sem = soLotes().filter((l) => !l.contorno).length;
  $('aviso').innerHTML = !chao.length && !lotes.length
    ? '<b>VER</b> · O mapa está vazio. Toque em <b>🗺 Chão</b> para desenhar o viveiro, ou em <b>☰</b> para importar a planilha.'
    : sem ? `<b>📦</b> ${sem} ${sem > 1 ? 'lotes esperando' : 'lote esperando'} lugar. Toque na <b>bandeja</b> embaixo.`
    : '<b>VER</b> · Toque num lote para ver detalhes. Arraste para andar. Dois dedos: zoom.';
}
function botoesFlutuantes() {
  const sem = soLotes().filter((l) => !l.contorno).length;
  const ver = modo === 'ver', palmas = modo === 'palmas';
  $('bBandeja').style.display = ver && sem ? '' : 'none';
  $('bBandeja').textContent = `📦 ${sem} sem lugar`;
  $('bNovo').style.display = ver || palmas ? '' : 'none';
  $('bNovo').textContent = palmas ? '＋ Palmeira' : '＋ Lote';
  $('area').classList.toggle('com-botoes', ver || palmas);
}
$('bChao').onclick = () => setModo(modo === 'chao' ? 'ver' : 'chao');
$('bPalmas').onclick = () => setModo(modo === 'palmas' ? 'ver' : 'palmas');
$('bTudo').onclick = () => mapa.enquadrar();
$('bBandeja').onclick = () => telas.bandeja();
$('bNovo').onclick = () => (modo === 'palmas' ? palmeiras.nova() : telas.formulario());
// ao digitar, o navegador às vezes rola a tela pra mostrar o campo: depois, volta tudo pro lugar
const voltarTela = () => { $('area').scrollTop = 0; $('area').scrollLeft = 0; document.querySelector('.app').scrollTop = 0; };
$('area').addEventListener('focusout', voltarTela);
$('area').addEventListener('scroll', voltarTela); // a tela nunca rola: só o mapa anda

// ---------- cabeçalho ----------
function resumo() {
  const fixo = $('resumo').dataset.fixo;
  if (fixo) { $('resumo').textContent = fixo; return; }
  if (modo === 'chao') {
    const n = (t) => chao.filter((r) => r.tipo === t).length;
    $('resumo').textContent = `${n('arvore')} árvores · ${n('trilha')} trilhas · ${n('casa')} construções · ${n('ponto')} pontos`;
    return;
  }
  if (modo === 'palmas') { $('resumo').textContent = palmeiras.resumo(); return; }
  const ls = soLotes();
  const noMapa = ls.filter((l) => l.contorno).length;
  const mudas = ls.reduce((s, l) => s + (l.qtd || 0), 0);
  $('resumo').textContent = ls.length
    ? `${ls.length} lotes · ${noMapa} no mapa · ${mudas.toLocaleString('pt-BR')} mudas`
    : `${chao.length} referências · sem lotes ainda`;
  if (estadoNuvem?.usuario) $('resumo').textContent += estadoNuvem.erro ? ' · ☁️⚠' : estadoNuvem.pendentes || !estadoNuvem.pronto ? ' · ☁️⏳' : ' · ☁️✓';
  if (modo === 'ver') { avisoVer(); botoesFlutuantes(); }
}

// ---------- menu ☰ ----------
function fecharMenu() { $('menu').classList.remove('on'); $('bMenu').classList.remove('on'); }
function abrirMenu() {
  const quando = ultimoBackup ? new Date(ultimoBackup).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'nunca';
  const n = estadoNuvem;
  const nuvemBtn = !nuvem ? '<button disabled>☁️ Nuvem<small>Precisa de internet na primeira vez</small></button>'
    : !n?.usuario ? '<button data-a="entrar">☁️ Guardar na nuvem<small>Entrar com a conta Google</small></button>'
    : `<button data-a="sair">☁️ Nuvem ligada<small>${esc(n.usuario)} · ${n.erro ? '⚠ ' + esc(n.erro) : n.pendentes || !n.pronto ? '⏳ esperando internet' : '✓ tudo salvo'}</small></button>`;
  $('menu').innerHTML = `${nuvemBtn}
    <button data-a="precos">💲 Preços<small>Varejo e atacado de cada lote</small></button>
    <button data-a="exportar">📊 Exportar planilha<small>Estoque completo: mudas e valores (.xlsx)</small></button>
    <button data-a="importar">📥 Importar planilha<small>Arquivo .csv do celular (Downloads, Drive)</small></button>
    <button data-a="backup">💾 Salvar backup<small>Último backup: ${quando}</small></button>
    <button data-a="restaurar">♻️ Restaurar backup<small>Volta tudo como estava no arquivo</small></button>
    <div class="versao">versão ${VERSAO_APP}</div>`;
  $('menu').classList.add('on'); $('bMenu').classList.add('on');
}
$('bMenu').onclick = () => ($('menu').classList.contains('on') ? fecharMenu() : abrirMenu());
$('menu').onclick = async (e) => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  fecharMenu();
  if (modo !== 'ver') setModo('ver');
  if (a === 'importar') $('arqCsv').click();
  if (a === 'precos') abrirPrecos();
  if (a === 'entrar') nuvem.entrar();
  if (a === 'sair' && confirm('Desligar a nuvem neste celular?\nOs dados continuam aqui, mas param de subir.')) nuvem.sair();
  if (a === 'restaurar') $('arqBackup').click();
  if (a === 'exportar') {
    try {
      const r = await exportarPlanilha(lotes, chao);
      if (r) toast(`📊 Planilha ${r.como}: ${r.nome}`);
    } catch (err) { toast('⚠ Não consegui fazer a planilha: ' + err.message); }
  }
  if (a === 'backup') {
    const r = await salvarBackup({ chao, lotes, precos }).catch(() => null);
    if (!r) return;
    ultimoBackup = new Date().toISOString();
    armazem.gravar('ultimoBackup', ultimoBackup).catch(() => {});
    const np = lotes.length - soLotes().length;
    toast(`💾 Backup ${r.como}: ${r.nome} (${soLotes().length} lotes${np ? `, ${np} palmeiras` : ''}, ${chao.length} referências)`);
  }
};

// ---------- importar planilha ----------
$('arqCsv').onchange = async (e) => {
  const arq = e.target.files[0];
  e.target.value = '';
  if (!arq) return;
  const { lotes: daPlanilha, erro } = lerPlanilha(await arq.text());
  if (erro || !daPlanilha.length) { toast('⚠ ' + (erro || 'Não achei nenhum lote na planilha.')); return; }
  const codigos = new Set(lotes.map((l) => l.codigo));
  const jaTem = daPlanilha.filter((p) => codigos.has(p.codigo)).length;
  const contados = daPlanilha.filter((p) => !aMedir(p)).length;
  const conferir = daPlanilha.filter((p) => p.conferir.length).length;
  const esq = daPlanilha.filter((p) => p.lado === 'esquerda').length, dir = daPlanilha.filter((p) => p.lado === 'direita').length;
  const f = $('folha');
  f.className = 'folha on alta';
  f.innerHTML = `
    <div class="f-topo"><div class="f-tit"><h2>📥 Encontrei ${daPlanilha.length} lotes</h2><div class="cientifico">${esc(arq.name)}</div></div>
      <button class="f-fechar" data-a="cancelar" aria-label="Cancelar">✕</button></div>
    <div class="resumo-imp">
      <div class="verde-claro"><b>${contados}</b>contados</div>
      <div class="vermelho-claro"><b>${daPlanilha.length - contados}</b>⚠ sem quantidade</div>
      <div class="laranja-claro"><b>${conferir}</b>com ⚠ conferir</div>
      <div class="cinza"><b>${esq} + ${dir}</b>esquerda + direita</div>
    </div>
    ${jaTem ? `<div class="obs">♻️ ${jaTem} já existem no app (mesmo código): vou <b>atualizar</b> os dados deles e manter o lugar no mapa e a situação.</div>` : ''}
    ${daPlanilha.slice(0, 4).map((p) => `<div class="linha"><div class="t"><span class="cod">${esc(p.codigo)}</span><b>${esc(p.especie)}</b>
      <small>${aMedir(p) ? '<b class="vermelho">⚠ a medir</b>' : `${p.qtd} mudas · ${esc(textoEmbalagem(p))}`}${p.conferir.length ? ' · <span class="laranja">⚠ conferir ' + esc(p.conferir.join(', ')) + '</span>' : ''}</small></div></div>`).join('')}
    ${daPlanilha.length > 4 ? `<div class="vazio" style="padding:8px">… e mais ${daPlanilha.length - 4}</div>` : ''}
    <div class="acoes"><button class="btn" data-a="cancelar">Cancelar</button><button class="btn verde" data-a="importar">📥 Importar ${daPlanilha.length}</button></div>`;
  f.onclick = (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'cancelar') telas.fechar();
    if (a === 'importar') {
      const r = juntarPlanilha(lotes, daPlanilha);
      lotes = r.lotes;
      salvarLotes(); atualizarMapa();
      toast(`📥 ${r.novos} novos na bandeja${r.atualizados ? ` · ${r.atualizados} atualizados` : ''}`);
      telas.bandeja();
    }
  };
};

// ---------- restaurar backup ----------
$('arqBackup').onchange = async (e) => {
  const arq = e.target.files[0];
  e.target.value = '';
  if (!arq) return;
  try {
    const b = await lerBackup(arq);
    const quando = b.criado ? new Date(b.criado).toLocaleString('pt-BR') : 'data desconhecida';
    if (!confirm(`Restaurar o backup de ${quando}?\n${b.lotes.length} lotes e ${b.chao.length} referências.\n\nO que está no app agora será SUBSTITUÍDO.`)) return;
    const agora = Date.now(); // o backup vale como a versão mais nova (inclusive na nuvem)
    b.lotes.forEach((l) => { l.mod = agora; });
    await armazem.gravar('chao', b.chao);
    await armazem.gravar('chaoMod', agora);
    if (b.precos) { await armazem.gravar('precos', b.precos); await armazem.gravar('precosMod', agora); }
    await armazem.gravar('lotes', b.lotes);
    location.reload();
  } catch (err) {
    toast('⚠ ' + err.message);
  }
};

// ---------- preços da vitrine ----------
function estadoVitrine() {
  const n = estadoNuvem, v = nuvem?.vitrine();
  if (!n?.usuario) return '⚠ A vitrine só atualiza com a nuvem ligada (☰ → Guardar na nuvem)';
  if (!n.pronto) return '⏳ Esperando a nuvem para atualizar a vitrine';
  return v?.quando ? `🌐 Vitrine atualizada ${new Date(v.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : '🌐 Vitrine: atualizando…';
}
function abrirPrecos(voltando = false) {
  telaPrecos({ folha: $('folha'), lotes: soLotes, config: precos, salvarLotes: () => { salvarLotes(); atualizarMapa(); }, salvarConfig: salvarPrecos, estadoVitrine, toast, fechar: () => telas.fechar(), irAoLote }, voltando);
}
// Da lista de preços: leva o mapa até o lote. PC: a lista fica aberta ao lado. Celular: abre a ficha, com botão pra voltar.
const telaLarga = () => matchMedia('(min-width: 900px)').matches;
function irAoLote(id) {
  const l = lotes.find((x) => x.id === id);
  if (!l || !l.contorno) return;
  const r = $('mapa').getBoundingClientRect();
  if (telaLarga()) {
    mapa.selecionar({ tipo: 'lote', id });
    mapa.voarPara(id, [Math.max(120, (r.width - 400) / 2), r.height / 2]);
    return;
  }
  telas.ficha(id, { voltar: { texto: '💲 Voltar à lista de preços', acao: () => abrirPrecos(true) } });
  mapa.voarPara(id, [r.width / 2, r.height * 0.2]);
}

// ---------- aviso rápido ----------
let tToast = 0;
function toast(t) {
  const el = $('toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(tToast);
  tToast = setTimeout(() => el.classList.remove('on'), t.length > 80 ? 9000 : 3200);
}

// ---------- primeira vez neste aparelho: a planilha entra sozinha, já alinhada no mapa ----------
// (se já tinha algum lote, ele fica; só entram os que faltam)
if (!(await armazem.ler('semeado'))) {
  const { lotes: daPlanilha } = lerPlanilha(PLANILHA_INICIAL);
  const jaTinha = new Set(lotes.map((l) => l.codigo));
  lotes = juntarPlanilha(lotes.map((l) => l), daPlanilha.filter((p) => !jaTinha.has(p.codigo))).lotes;
  const b = mapa.caixa();
  enfileirar(soLotes().filter((l) => !l.contorno), b ? b.x + b.w + 3 : 0, b ? b.y : 0);
  await armazem.gravar('lotes', lotes).catch(erroGuardar);
  await armazem.gravar('semeado', true).catch(() => {});
  mapa.setLotes(lotes.filter((l) => l.contorno));
  mapa.enquadrar();
  setTimeout(() => toast(`🌱 ${lotes.length} lotes da planilha no mapa. Toque num lote → 📍 Mudar de lugar`), 300);
}

// ---------- chão base (desenho + satélite): entra uma vez, SOMANDO ao que já existe ----------
// Logado: só depois de juntar com a nuvem (pra não passar por cima de nada). Se a nuvem já tem o chão base, não faz nada.
let baseFeita = (await armazem.ler('chaoBase')) === VERSAO_BASE;
function aplicarChaoBase() {
  if (baseFeita) return;
  baseFeita = true;
  armazem.gravar('chaoBase', VERSAO_BASE).catch(() => {});
  const ids = new Set(chao.map((r) => r.id));
  if (CHAO_BASE.some((r) => ids.has(r.id))) return; // já veio (de outro aparelho)
  chao.push(...CHAO_BASE.map((r) => JSON.parse(JSON.stringify(r))));
  salvarChao(chao);
  mapa.setChao(chao);
  mapa.enquadrar();
  toast('🗺 Chão do viveiro colocado: construções, caminhos e áreas A1–A21');
}

setModo('ver');

// ---------- nuvem (Firebase) ----------
// Carrega em segundo plano: se não tiver internet na primeira vez, o app funciona igual, só sem nuvem.
import('./nuvem.js')
  .then((m) => m.criarNuvem({
    lotes: () => lotes,
    chao,
    precos,
    vitrine: () => montarVitrine(soLotes(), precos),
    proximoId: () => proximoId(lotes),
    aoMudar: () => { // chegou mudança da nuvem
      armazem.gravar('lotes', lotes).catch(() => {});
      armazem.gravar('chao', chao).catch(() => {});
      armazem.gravar('precos', precos).catch(() => {});
      atualizarMapa(); // primeiro os lotes (algum pode ter saído do mapa), depois o chão
      mapa.setChao(chao);
    },
    aoEstado: (e) => {
      if (e.usuario && e.pronto) aplicarChaoBase(); // já juntou com a nuvem
      const antes = estadoNuvem;
      estadoNuvem = e;
      resumo();
      if (e.erro && e.erro !== antes?.erro) toast('☁️ ' + e.erro);
      if (e.usuario && e.pronto && !antes?.pronto) toast('☁️ Nuvem ligada: ' + e.usuario);
    },
  }))
  .then((n) => {
    nuvem = n;
    // sem conta ligada neste aparelho: põe o chão base direto
    setTimeout(() => { if (!nuvem.estado().usuario) aplicarChaoBase(); }, 3000);
  })
  .catch(() => aplicarChaoBase()); // sem internet na primeira vez

// ---------- funcionar sem internet + atualizar sozinho ----------
if ('serviceWorker' in navigator) {
  // Procura versão nova ao abrir, ao voltar pro app, quando a internet volta e a cada 30 min.
  // Chegou versão nova: recarrega uma vez, mas NUNCA no meio de uma edição (ficha, formulário, menu ou colocando lote).
  const tinha = !!navigator.serviceWorker.controller;
  let recarregar = false, recarregou = false;
  const ocupado = () => modo !== 'ver' || $('folha').classList.contains('on') || $('menu').classList.contains('on')
    || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  function talvezRecarregar() {
    if (!recarregar || recarregou || ocupado()) return;
    recarregou = true; location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha) return; // primeira instalação: não precisa recarregar
    recarregar = true;
    talvezRecarregar();
    if (!recarregou) toast('🔄 Versão nova do app baixada. Ela entra quando você fechar esta tela.');
  });
  setInterval(talvezRecarregar, 2000);
  let reg = null;
  const procurar = () => { if (reg && navigator.onLine !== false) reg.update().catch(() => {}); };
  const registrar = () => navigator.serviceWorker.register('./sw.js').then((r) => { reg = r; procurar(); }).catch(() => {});
  if (document.readyState === 'complete') registrar(); else window.addEventListener('load', registrar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') procurar(); });
  window.addEventListener('online', procurar);
  setInterval(procurar, 30 * 60 * 1000);
}
