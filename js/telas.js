// Telas dos LOTES: ficha, bandeja, colocar no olho, lote novo / corrigir.
// Todas usam a mesma folha de baixo (#folha). O app passa um "ctx" com o que elas precisam.
//
// ctx = { mapa, chao, lotes(), salvar(), atualizarMapa(), toast(t), entrar(modo, texto) , sair() , folha }
import { onde, area } from './mapa/geometria.js';
import { abrirImagem, prepararQuadrada, novoIdFoto } from './fotos.js';
import { recortar } from './recorte.js';
import {
  SITUACAO, EMBALAGENS_COMUNS, aMedir, textoEmbalagem, textoAltura, contornoEm, centroDe,
  colsPadrao, proximoCodigo, proximoId, enfileirar, textoReais, valorReais, lerReais, ehPalmeira,
} from './lotes.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n, c = 1) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: c });
const paraNumero = (t) => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function ordemBandeja(a, b) {
  const lado = (l) => (l.lado === 'esquerda' ? 0 : l.lado === 'direita' ? 1 : 2);
  return lado(a) - lado(b) || String(a.codigo).localeCompare(String(b.codigo), 'pt-BR', { numeric: true });
}
const resumoLote = (l) => (aMedir(l) ? '<b class="vermelho">⚠ a medir</b>' : `${l.qtd} · ${textoEmbalagem(l)} · ${textoAltura(l)}`);

export function criarTelas(ctx) {
  const folha = ctx.folha;
  const lote = (id) => ctx.lotes().find((l) => l.id === id);
  const soLotes = () => ctx.lotes().filter((l) => !ehPalmeira(l)); // a lista tem palmeiras também
  const abrir = (html, alta = false) => {
    folha.className = 'folha on' + (alta ? ' alta' : '');
    folha.innerHTML = html;
    folha.scrollTop = 0;
    folha.onkeydown = null; // cada tela põe o seu
  };
  // "voltar": botão extra na ficha quando ela foi aberta por outra tela (ex.: lista de preços)
  let voltar = null; // { id, texto, acao }
  function fechar() {
    voltar = null;
    folha.className = 'folha';
    folha.onclick = null;
    folha.onkeydown = null;
    ctx.mapa.selecionar(null);
  }

  // ---------- FICHA ----------
  // opcoes.voltar = { texto, acao }: põe um botão pra voltar pra tela de onde veio
  function ficha(id, opcoes) {
    const l = lote(id);
    if (!l) return;
    if (opcoes?.voltar) voltar = { id, ...opcoes.voltar };
    ctx.mapa.selecionar({ tipo: 'lote', id });
    const medir = aMedir(l);
    const info = l.contorno ? ctx.mapa.info(id) : null;
    const [cx, cy] = l.contorno ? centroDe(l) : [0, 0];
    let alerta = '';
    if (l.conferir && l.conferir.length) alerta = `<div class="conf">⚠ <b>Conferir ${esc(l.conferir.join(', '))}</b>${l.obs ? ': ' + esc(l.obs) : ''}</div>`;
    else if (l.obs) alerta = `<div class="obs">📝 ${esc(l.obs)}</div>`;
    const espaco = !l.contorno ? '<div class="obs">📦 Ainda sem lugar no mapa</div>'
      : medir ? `<div class="aviso-medir">⚠ A medir · contorno de ${num(l.larg || 1)} × ${num(l.comp || 1)} m. Conte as mudas e complete em ✏️ Corrigir.</div>`
      : `<div class="f-espaco">Ocupa ${num(area(l.contorno))} m² · cabem ${info.vagas} · sobram ${Math.max(0, info.vagas - l.qtd)} lugares</div>`;
    abrir(`
      <div class="alca"></div>
      <div class="f-topo">
        <div class="f-tit"><span class="cod">${esc(l.codigo)}</span><h2 style="display:inline">${esc(l.especie)}</h2>
          <div class="f-precos" data-a="corrigir" role="button" aria-label="Mudar o preço">
            <div class="${l.varejo ? '' : 'vazio'}"><small>💲 Varejo (unidade)</small><b>${textoReais(l.varejo)}</b></div>
            <div class="${l.atacado ? '' : 'vazio'}"><small>📦 Atacado (unidade)</small><b>${textoReais(l.atacado)}</b></div>
          </div></div>
        <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button>
      </div>
      ${l.foto ? '<div class="f-foto" hidden><img alt="Foto da muda"></div>' : ''}
      ${l.contorno ? '<button class="btn verde grande-acao" data-a="mudar">📍 Mudar de lugar</button>' : '<button class="btn verde grande-acao" data-a="colocar">📍 Colocar no mapa</button>'}
      <div class="chips">${Object.entries(SITUACAO).map(([k, s]) => `<button class="chip${l.situacao === k ? ' on' : ''}" data-s="${k}">${s.ic} ${s.tx}</button>`).join('')}</div>
      <div class="f-grade">
        <div><small>Embalagem</small><b>${esc(textoEmbalagem(l))}</b></div>
        <div><small>Altura</small><b>${esc(textoAltura(l))}</b></div>
        <div><small>Quantidade</small><b>${l.qtd ?? '<span class="vermelho">⚠ ?</span>'}</b></div>
      </div>
      ${(l.situacao || 'venda') === 'venda' ? `<button class="vitrine-sw${l.vitrine === false ? '' : ' on'}" data-a="vitrine">🌐 Mostrar na vitrine <span class="tg"></span></button>` : ''}
      ${alerta}
      ${l.contorno ? `<div class="f-onde">📍 ${esc(onde(cx, cy, ctx.chao))}</div>` : ''}
      ${espaco}
      <div class="acoes">
        <button class="btn pri" data-a="corrigir">✏️ Corrigir</button>
        ${l.conferir && l.conferir.length ? '<button class="btn" data-a="conferido">✓ Conferido</button>' : ''}
        ${l.contorno ? '<button class="btn" data-a="tirar">📦 Tirar do mapa</button>' : ''}
        ${voltar && voltar.id === id ? `<button class="btn full" data-a="voltar">${esc(voltar.texto)}</button>` : ''}
      </div>`);
    if (l.foto) mostrarFoto(folha.querySelector('.f-foto'), l.foto);
    folha.onclick = (e) => {
      const s = e.target.closest('[data-s]');
      if (s) { l.situacao = s.dataset.s; ctx.salvar(); ctx.atualizarMapa(); ficha(id); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'fechar') fechar();
      if (a === 'voltar' && voltar) { const v = voltar.acao; voltar = null; ctx.mapa.selecionar(null); v(); return; }
      if (a === 'corrigir') formulario(id);
      if (a === 'vitrine') { if (l.vitrine === false) delete l.vitrine; else l.vitrine = false; ctx.salvar(); ficha(id); }
      if (a === 'conferido') { l.conferir = []; ctx.salvar(); ctx.toast(`✓ ${l.codigo} conferido`); ficha(id); }
      if (a === 'colocar' || a === 'mudar') colocar(id, { sozinho: true });
      if (a === 'tirar' && confirm(`Tirar ${l.codigo} ${l.especie} do mapa?\nEle volta pra bandeja 📦 (não apaga nada).`)) {
        l.contorno = null; ctx.salvar(); ctx.atualizarMapa(); fechar(); ctx.toast(`📦 ${l.codigo} voltou pra bandeja`);
      }
    };
  }

  // ---------- BANDEJA ----------
  let busca = '';
  function bandeja() {
    ctx.mapa.selecionar(null);
    const semLugar = soLotes().filter((l) => !l.contorno).sort(ordemBandeja);
    abrir(`
      <div class="f-topo"><div class="f-tit"><h2>📦 Sem lugar (${semLugar.length})</h2><div class="cientifico">Escolha o lote que está na sua frente</div></div>
        <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
      ${semLugar.length > 1 ? `<button class="btn amarelo full" data-a="todos" style="width:100%;margin:10px 0 2px">🧩 Pôr os ${semLugar.length} no mapa, alinhados</button>` : ''}
      ${semLugar.length ? `<input id="bBusca" placeholder="🔎 buscar: ipê, E14, 7 L…" value="${esc(busca)}" autocomplete="off">` : ''}
      <div id="bLista"></div>
      ${semLugar.length ? `<button class="btn perigo full" data-a="apagarTodos" style="width:100%;margin-top:14px">🗑 Apagar ${semLugar.length > 1 ? `os ${semLugar.length} lotes` : 'o lote'} da bandeja</button>` : ''}`, true);
    const desenhaLista = () => {
      const t = norm(busca).split(/\s+/).filter(Boolean);
      const achados = semLugar.filter((l) => {
        const alvo = norm(`${l.codigo} ${l.especie} ${l.cientifico} ${textoEmbalagem(l)} ${aMedir(l) ? 'a medir' : ''}`);
        return t.every((p) => alvo.includes(p));
      });
      let grupo = null, h = '';
      for (const l of achados) {
        const g = l.lado === 'esquerda' ? 'ESQUERDA' : l.lado === 'direita' ? 'DIREITA' : 'OUTROS';
        if (g !== grupo) { h += `<div class="grupo">${g}</div>`; grupo = g; }
        h += `<div class="linha"><div class="t"><span class="cod">${esc(l.codigo)}</span><b>${esc(l.especie)}</b>
          <small>${resumoLote(l)}${l.conferir && l.conferir.length ? ' · <span class="laranja">⚠ conferir</span>' : ''}</small></div>
          <button class="btn mini" data-c="${l.id}">📍 Colocar</button></div>`;
      }
      if (!semLugar.length) h = '<div class="vazio">🎉 Todos os lotes estão no mapa.<br>Para trazer mais, use ☰ → Importar planilha ou ＋ Lote.</div>';
      else if (!achados.length) h = '<div class="vazio">Nada encontrado.</div>';
      folha.querySelector('#bLista').innerHTML = h;
    };
    desenhaLista();
    const inp = folha.querySelector('#bBusca');
    if (inp) inp.oninput = (e) => { busca = e.target.value; desenhaLista(); };
    folha.onclick = (e) => {
      const c = e.target.closest('[data-c]');
      if (c) { colocar(+c.dataset.c); return; }
      if (e.target.closest('[data-a="fechar"]')) fechar();
      if (e.target.closest('[data-a="apagarTodos"]')) {
        const n = semLugar.length;
        const lista = semLugar.slice(0, 8).map((l) => `• ${l.codigo} ${l.especie}`).join('\n') + (n > 8 ? `\n… e mais ${n - 8}` : '');
        if (!confirm(`Apagar DE VEZ ${n > 1 ? `os ${n} lotes` : 'o lote'} da bandeja?\n\n${lista}\n\nIsso não tem volta (a não ser por um backup). Os lotes do mapa e as palmeiras não são tocados.`)) return;
        const todos = ctx.lotes();
        for (const l of semLugar) {
          if (l.foto) ctx.fotos.apagar(l.foto);
          const i = todos.indexOf(l);
          if (i >= 0) todos.splice(i, 1);
        }
        ctx.salvar(); ctx.atualizarMapa(); fechar();
        ctx.toast(`🗑 ${n} ${n > 1 ? 'lotes apagados' : 'lote apagado'} da bandeja`);
        return;
      }
      if (e.target.closest('[data-a="todos"]') && confirm(`Pôr os ${semLugar.length} lotes no mapa, em colunas (esquerda | direita)?
Depois arrume cada um: toque no lote → 📍 Mudar de lugar.`)) {
        const b = ctx.mapa.caixa();
        enfileirar(semLugar, b ? b.x + b.w + 3 : 0, b ? b.y : 0);
        ctx.salvar(); ctx.atualizarMapa(); fechar();
        ctx.mapa.enquadrar();
        ctx.toast(`🧩 ${semLugar.length} lotes no mapa. Toque num lote → 📍 Mudar de lugar`);
      }
    };
  }

  // ---------- COLOCAR NO OLHO ----------
  // sozinho: true = só este lote (não puxa o próximo da bandeja)
  function colocar(id, { sozinho = false } = {}) {
    const l = lote(id);
    if (!l) return;
    const medir = aMedir(l);
    if (!l.cols) l.cols = colsPadrao(l.qtd);
    l.ang = l.ang || 0;
    const faltam = soLotes().filter((x) => !x.contorno && x.id !== id).length;
    ctx.entrar('colocar', l.contorno ? `📍 Mudando ${l.codigo}` : `📍 Colocando ${l.codigo}`, l.contorno ? 'vai pra onde a cruz estiver' : `${faltam} ainda sem lugar`);
    ctx.mapa.selecionar(null);
    ctx.mapa.setPreviaLote((x, y) => ({ ...l, contorno: contornoEm(l, x, y) }));
    const valor = (k) => (k === 'ang' ? `${l.ang}°` : k === 'cols' ? `${Math.min(l.cols, l.qtd)}` : `${num(l[k] || 1)} m`);
    const passo = (rot, k) => `<div><label>${rot}</label><div class="passo"><button data-p="${k}" data-d="-1">−</button><b id="v_${k}">${valor(k)}</b><button data-p="${k}" data-d="1">＋</button></div></div>`;
    abrir(`
      <div class="f-topo"><div class="f-tit"><span class="cod">${esc(l.codigo)}</span><b class="grande">${esc(l.especie)}</b>
        <div class="cientifico">${medir ? '<b class="vermelho">⚠ a medir</b> · estique o contorno no olho' : `${l.qtd} mudas · ${esc(textoEmbalagem(l))}`}</div></div>
        <button class="f-fechar" data-a="sair" aria-label="Parar de colocar">✕</button></div>
      <div class="duas">${medir ? passo('Largura', 'larg') + passo('Comprimento', 'comp') : passo('Mudas por fileira', 'cols')}${passo('Girar', 'ang')}</div>
      <div class="acoes">${sozinho ? '<button class="btn" data-a="sair">Cancelar</button>' : '<button class="btn" data-a="pular">⏭ Pular</button>'}
        <button class="btn verde" data-a="ok">✓ Colocar aqui</button></div>`);
    ctx.mapa.cruz(folha.offsetHeight);
    // se já tinha lugar, a cruz começa em cima dele
    if (l.contorno) ctx.mapa.centrarNaCruz(...centroDe(l));

    folha.onclick = (e) => {
      const p = e.target.closest('[data-p]');
      if (p) {
        const k = p.dataset.p, d = +p.dataset.d;
        if (k === 'ang') l.ang = (((l.ang + d * 15) % 360) + 360) % 360;
        if (k === 'cols') l.cols = Math.max(1, Math.min(l.qtd, Math.min(l.cols, l.qtd) + d));
        if (k === 'larg' || k === 'comp') l[k] = Math.max(0.5, Math.min(30, (l[k] || 1) + d * 0.5));
        folha.querySelector('#v_' + k).textContent = valor(k);
        ctx.mapa.setPreviaLote((x, y) => ({ ...l, contorno: contornoEm(l, x, y) }));
        return;
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'ok') {
        const [x, y] = ctx.mapa.pontoCruz();
        l.contorno = contornoEm(l, x, y);
        ctx.salvar(); ctx.atualizarMapa();
        ctx.toast(`✓ ${l.codigo} ${l.especie} colocado`);
        proximo(id, sozinho);
      }
      if (a === 'pular') proximo(id, false, true);
      if (a === 'sair') { ctx.salvar(); terminar(); }
    };
  }
  function proximo(id, sozinho, pulou = false) {
    if (sozinho) { terminar(); return; }
    const fila = soLotes().filter((l) => !l.contorno || l.id === id).sort(ordemBandeja);
    const i = fila.findIndex((l) => l.id === id);
    const seguinte = fila.slice(i + 1).find((l) => !l.contorno) || fila.slice(0, i).find((l) => !l.contorno);
    if (seguinte) { colocar(seguinte.id); return; }
    terminar();
    const restam = soLotes().filter((l) => !l.contorno).length;
    ctx.toast(restam ? `📦 ${restam} ${restam > 1 ? 'lotes continuam' : 'lote continua'} na bandeja` : '🎉 Todos os lotes estão no mapa');
  }
  function terminar() {
    ctx.mapa.setPreviaLote(null);
    ctx.mapa.cruz(-1);
    fechar();
    ctx.sair();
  }

  // ---------- LOTE NOVO / CORRIGIR ----------
  function formulario(id = null) {
    const l = id ? lote(id) : null;
    const especies = [...new Set(soLotes().map((x) => x.especie))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const embs = [...new Set([...EMBALAGENS_COMUNS, ...soLotes().flatMap((x) => x.embalagens || [])])].sort((a, b) => a - b);
    const marcadas = new Set(l ? l.embalagens : []);
    let situacao = l ? l.situacao : 'venda';
    const codigo = l ? l.codigo : proximoCodigo(ctx.lotes());
    abrir(`
      <div class="f-topo"><div class="f-tit"><h2>${l ? '✏️ Corrigir' : '＋ Lote novo'} <span class="cod">${esc(codigo)}</span></h2></div>
        <button class="f-fechar" data-a="fechar" aria-label="Fechar">✕</button></div>
      <label>Espécie</label><input id="fEsp" list="fEspL" value="${esc(l ? l.especie : '')}" placeholder="ex.: Ipê amarelo" autocomplete="off">
      <datalist id="fEspL">${especies.map((e) => `<option value="${esc(e)}">`).join('')}</datalist>
      <div class="duas precos-form">
        <div><label>💲 Varejo (unidade)</label><input id="fVar" inputmode="decimal" value="${l ? valorReais(l.varejo) : ''}" placeholder="R$"></div>
        <div><label>📦 Atacado (unidade)</label><input id="fAta" inputmode="decimal" value="${l ? valorReais(l.atacado) : ''}" placeholder="R$"></div>
      </div>
      <div class="foto-bloco">
        <label>📷 Foto da muda <small>(aparece no site)</small></label>
        ${l ? `<button class="foto-caixa${l.foto ? ' tem' : ''}" data-a="foto" type="button">${l.foto ? '<img alt="Foto da muda">' : '📷 Tirar ou escolher foto'}</button>
        <div class="duas" id="fFotoBotoes"${l.foto ? '' : ' hidden'}><button class="btn" data-a="foto" type="button">📷 Trocar foto</button><button class="btn perigo" data-a="semFoto" type="button">🗑 Tirar foto</button></div>
        <div class="foto-st" id="fFotoSt"></div>
        <input type="file" id="fArq" accept="image/*" hidden>`
        : '<div class="obs">Salve o lote primeiro. Depois, em ✏️ Corrigir, dá pra pôr a foto.</div>'}
      </div>
      <label>Embalagem (L) · pode marcar mais de uma</label>
      <div class="chips" id="fEmb">${embs.map((e) => `<button class="chip${marcadas.has(e) ? ' on' : ''}" data-e="${e}">${num(e)}</button>`).join('')}
        <input id="fOutra" class="outra" inputmode="decimal" placeholder="outra"></div>
      <div class="duas">
        <div><label>Altura de (m)</label><input id="fAmin" inputmode="decimal" value="${l && l.altMin != null ? num(l.altMin) : ''}" placeholder="0,8"></div>
        <div><label>até (m)</label><input id="fAmax" inputmode="decimal" value="${l && l.altMax != null ? num(l.altMax) : ''}" placeholder="1,2"></div>
      </div>
      <label>Quantidade</label><input id="fQtd" inputmode="numeric" value="${l && l.qtd ? l.qtd : ''}" placeholder="vazio = ⚠ a medir">
      <label>Situação</label>
      <div class="chips" id="fSit">${Object.entries(SITUACAO).map(([k, s]) => `<button class="chip${situacao === k ? ' on' : ''}" data-s="${k}">${s.ic} ${s.tx}</button>`).join('')}</div>
      <label>Observação</label><input id="fObs" value="${esc(l ? l.obs : '')}" autocomplete="off">
      <div class="acoes">
        ${l ? '<button class="btn" data-a="fechar">Cancelar</button><button class="btn verde" data-a="salvar">✓ Salvar</button><button class="btn perigo full" data-a="apagar">🗑 Apagar lote de vez</button>'
        : '<button class="btn" data-a="bandeja">📦 Só guardar</button><button class="btn verde" data-a="colocar">📍 Colocar no mapa</button>'}
      </div>`, true);

    if (l && l.foto) mostrarFoto(folha.querySelector('.foto-caixa'), l.foto);
    if (l) folha.querySelector('#fArq').onchange = (e) => { const arq = e.target.files[0]; e.target.value = ''; if (arq) trocarFoto(l, arq); };
    // PC: Enter num campo salva (só no Corrigir; lote novo escolhe se guarda ou coloca no mapa)
    folha.onkeydown = (e) => {
      if (e.key === 'Enter' && l && e.target.tagName === 'INPUT' && e.target.id !== 'fOutra') { e.preventDefault(); folha.querySelector('[data-a="salvar"]').click(); }
    };
    folha.onclick = (e) => {
      const emb = e.target.closest('[data-e]');
      if (emb) { const v = +emb.dataset.e; marcadas.has(v) ? marcadas.delete(v) : marcadas.add(v); emb.classList.toggle('on'); return; }
      const s = e.target.closest('[data-s]');
      if (s) { situacao = s.dataset.s; folha.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b === s)); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'fechar') { l ? ficha(l.id) : fechar(); return; }
      if (a === 'foto') {
        if (!ctx.fotos.pode()) { ctx.toast('📷 Para pôr foto, ligue a nuvem: ☰ → Guardar na nuvem'); return; }
        folha.querySelector('#fArq').click(); return;
      }
      if (a === 'semFoto') {
        if (confirm(`Tirar a foto de ${l.codigo}?\nEla some do app e do site.`)) {
          ctx.fotos.apagar(l.foto); delete l.foto; ctx.salvar();
          const cx = folha.querySelector('.foto-caixa'); cx.className = 'foto-caixa'; cx.textContent = '📷 Tirar ou escolher foto';
          folha.querySelector('#fFotoBotoes').hidden = true; folha.querySelector('#fFotoSt').textContent = '🗑 Foto tirada';
        }
        return;
      }
      if (a === 'apagar') {
        if (confirm(`Apagar ${l.codigo} ${l.especie} de vez?\nIsso não tem volta (a não ser por um backup).`)) {
          ctx.lotes().splice(ctx.lotes().indexOf(l), 1); ctx.salvar(); ctx.atualizarMapa(); fechar(); ctx.toast(`🗑 ${l.codigo} apagado`);
        }
        return;
      }
      // salvar / colocar / bandeja: lê o formulário
      const v = (k) => folha.querySelector('#' + k).value.trim();
      const especie = v('fEsp');
      if (!especie) { ctx.toast('Escreva a espécie'); folha.querySelector('#fEsp').focus(); return; }
      const outra = paraNumero(v('fOutra'));
      if (outra && outra > 0) marcadas.add(outra);
      const qtd = parseInt(v('fQtd'), 10);
      const dados = {
        especie, varejo: lerReais(v('fVar')), atacado: lerReais(v('fAta')), embalagens: [...marcadas].sort((a2, b2) => a2 - b2),
        altMin: paraNumero(v('fAmin')), altMax: paraNumero(v('fAmax')),
        qtd: qtd > 0 ? qtd : null, situacao, obs: v('fObs'),
      };
      if (dados.altMin != null && dados.altMax == null) dados.altMax = dados.altMin;
      for (const k of ['varejo', 'atacado']) if (dados[k] == null) { delete dados[k]; if (l) delete l[k]; } // sem preço: o campo nem existe
      if (l) {
        const mudouTamanho = l.qtd !== dados.qtd || String(l.embalagens) !== String(dados.embalagens);
        Object.assign(l, dados);
        if (mudouTamanho) l.cols = colsPadrao(l.qtd);
        if (l.contorno && mudouTamanho) l.contorno = contornoEm(l, ...centroDe(l)); // refaz em fileiras no mesmo lugar
        ctx.salvar(); ctx.atualizarMapa(); ctx.toast(`✓ ${l.codigo} salvo`); ficha(l.id);
        return;
      }
      const novo = { id: proximoId(ctx.lotes()), codigo, lado: '', cientifico: '', conferir: [], origem: '', contorno: null, ang: 0, cols: colsPadrao(dados.qtd), larg: 1, comp: 1, ...dados };
      ctx.lotes().push(novo); ctx.salvar(); ctx.atualizarMapa();
      if (a === 'colocar') colocar(novo.id, { sozinho: true });
      else { fechar(); ctx.toast(`📦 ${codigo} guardado na bandeja`); }
    };
  }

  // ---------- FOTO ----------
  // Mostra a foto guardada na nuvem dentro de `caixa` (some se não der pra carregar)
  async function mostrarFoto(caixa, idFoto) {
    if (!caixa) return;
    const url = await ctx.fotos.ler(idFoto).catch(() => null);
    if (!url || !caixa.isConnected) return;
    caixa.hidden = false;
    let img = caixa.querySelector('img');
    if (!img) { caixa.innerHTML = '<img alt="Foto da muda">'; img = caixa.querySelector('img'); }
    img.src = url;
  }
  // Escolheu a foto: prepara, mostra, sobe. O lote guarda só o id da foto.
  async function trocarFoto(l, arq) {
    const st = (t) => { const el = folha.querySelector('#fFotoSt'); if (el) el.textContent = t; };
    st('⏳ Abrindo a foto…');
    let f;
    try {
      const corte = await recortar(await abrirImagem(arq)); // sempre quadrada: você escolhe o pedaço
      if (!corte) { st(''); return; }
      st('⏳ Preparando a foto…');
      f = prepararQuadrada(corte.fonte, corte);
    } catch (e) { st('⚠ ' + e.message); return; }
    const caixa = folha.querySelector('.foto-caixa');
    if (caixa) { caixa.className = 'foto-caixa tem'; caixa.innerHTML = '<img alt="Foto da muda">'; caixa.querySelector('img').src = f.grande; }
    const botoes = folha.querySelector('#fFotoBotoes'); if (botoes) botoes.hidden = false;
    const id = novoIdFoto(), antiga = l.foto;
    st('⏳ Enviando… (sem internet, sobe quando a rede voltar)');
    const envio = ctx.fotos.salvar(id, f);
    l.foto = id; ctx.salvar();
    if (antiga) ctx.fotos.apagar(antiga);
    envio.then(() => { st('✓ Foto salva'); ctx.toast(`📷 Foto de ${l.codigo} salva`); }, (e) => st('⚠ Não consegui salvar a foto: ' + (e?.message || e)));
  }

  return { ficha, bandeja, colocar, formulario, fechar, terminar };
}
