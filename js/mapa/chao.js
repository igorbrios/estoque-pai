// Peça do MAPA — editor do CHÃO (árvores, trilhas, construções, pontos).
// Posicionar "no olho": a cruz vermelha fica parada e você arrasta o MAPA por baixo dela.
//
// const editor = criarEditorChao({ mapa, painel, chao, salvar(chao), toast(texto), aviso(html) });
// editor.novo('arvore' | 'trilha' | 'casa' | 'ponto'), editor.tocar(alvo), editor.sair()

import { TIPOS_REF, PONTOS } from './mapa.js';

const fmt = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const EXEMPLO = { arvore: 'ex.: Jatobá velho', trilha: 'ex.: Trilha do meio', casa: 'ex.: Barracão', ponto: 'ex.: Torneira 1' };

export function criarEditorChao({ mapa, painel, chao, salvar, toast, aviso }) {
  let fixando = null;   // referência seguindo a cruz (nova ou mudando de lugar)
  let antes = null;     // como era antes de mudar de lugar (pra Cancelar)
  let aberta = null;    // referência aberta no painel (sem estar mudando de lugar)

  const proxId = () => chao.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const nomePadrao = (tipo, icone) => {
    const base = tipo === 'ponto' ? PONTOS[icone][1] : TIPOS_REF[tipo][1];
    const n = chao.filter((r) => r.tipo === tipo).length + 1;
    return `${base} ${n}`;
  };

  function atualizaAviso() {
    if (fixando && fixando.tipo === 'trilha') aviso('<b>TRILHA</b> · Arraste o <b>mapa</b> até a cruz ficar no caminho e toque <b>＋ Ponto aqui</b>. Repita até o fim.');
    else if (fixando) aviso('<b>NO OLHO</b> · Arraste o <b>mapa</b> até a cruz vermelha ficar no lugar certo. Depois toque <b>✓ Colocar aqui</b>.');
    else if (!chao.length) aviso('<b>CHÃO</b> · Comece pela referência mais conhecida (ex.: a árvore grande). Escolha embaixo.');
    else aviso('<b>CHÃO</b> · Toque numa referência para mudar. Ou escolha embaixo o que adicionar.');
  }
  function fechaPainel() {
    painel.classList.remove('on');
    aberta = null;
    mapa.selecionar(null);
    mapa.cruz(-1);
  }
  // a cruz fica no meio da parte do mapa que sobra acima do painel
  function ligaCruz() { if (fixando) mapa.cruz(painel.offsetHeight); } // offsetHeight já mede o painel novo

  function passo(rotulo, valor, k) {
    return `<label>${rotulo}</label><div class="passo"><button data-p="${k}" data-d="-1" aria-label="menos">−</button><b id="v_${k}">${valor}</b><button data-p="${k}" data-d="1" aria-label="mais">＋</button></div>`;
  }
  function valorTexto(r, k) { return k === 'ang' ? (r.ang || 0) + '°' : fmt(r[k]) + ' m'; }

  function mostraPainel(r, posicionando) {
    let corpo = `<label>Nome</label><input id="cNome" placeholder="${EXEMPLO[r.tipo]}" value="${esc(r.nome || '')}" autocomplete="off">`;
    if (r.tipo === 'arvore') corpo += passo('Tamanho da copa (raio)', valorTexto(r, 'r'), 'r');
    if (r.tipo === 'casa') corpo += `<div class="duas"><div>${passo('Largura', valorTexto(r, 'w'), 'w')}</div><div>${passo('Comprimento', valorTexto(r, 'h'), 'h')}</div></div>` + passo('Girar', valorTexto(r, 'ang'), 'ang');
    if (r.tipo === 'ponto') corpo += `<label>O que é</label><div class="icones">${Object.entries(PONTOS).map(([k, [ic, tx]]) => `<button data-i="${k}" class="${r.icone === k ? 'on' : ''}">${ic}<small>${tx}</small></button>`).join('')}</div>`;
    if (r.tipo === 'trilha') corpo += passo('Largura', valorTexto(r, 'larg'), 'larg');

    let botoes;
    if (posicionando && r.tipo === 'trilha') {
      botoes = `<button class="btn" data-a="tirarPonto">↶ Tirar ponto</button><button class="btn amarelo" data-a="ponto">＋ Ponto aqui</button>` +
        `<button class="btn verde full" data-a="ok">✓ Terminar trilha (<span id="nPts">${r.pts.length}</span> pontos)</button>`;
    } else if (posicionando) {
      botoes = `<button class="btn" data-a="cancelar">Cancelar</button><button class="btn verde" data-a="ok">✓ Colocar aqui</button>`;
    } else {
      botoes = `<button class="btn" data-a="mover">${r.tipo === 'trilha' ? '✏️ Refazer pontos' : '✋ Mudar de lugar'}</button><button class="btn perigo" data-a="apagar">🗑 Apagar</button>` +
        `<button class="btn verde full" data-a="fechar">✓ Pronto</button>`;
    }
    const titulo = posicionando && !r.id ? 'Nova ' + TIPOS_REF[r.tipo][1].toLowerCase() : esc(r.nome || TIPOS_REF[r.tipo][1]);
    painel.innerHTML = `<div class="alca"></div><div class="f-topo"><div class="f-tit"><h2>${TIPOS_REF[r.tipo][0]} ${titulo}</h2></div>` +
      `<button class="f-fechar" data-a="${posicionando ? 'cancelar' : 'fechar'}" aria-label="Fechar">✕</button></div>${corpo}<div class="acoes">${botoes}</div>`;
    painel.classList.add('on');

    painel.querySelector('#cNome').oninput = (e) => {
      r.nome = e.target.value;
      if (!posicionando) salvar(chao);
      mapa.redesenhar();
    };
    painel.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.p, d = +b.dataset.d;
      if (k === 'r') r.r = Math.max(0.5, Math.min(15, r.r + d * 0.5));
      if (k === 'w') r.w = Math.max(1, Math.min(60, r.w + d * 0.5));
      if (k === 'h') r.h = Math.max(1, Math.min(60, r.h + d * 0.5));
      if (k === 'ang') r.ang = ((r.ang || 0) + d * 15 + 360) % 360;
      if (k === 'larg') r.larg = Math.max(0.4, Math.min(5, Math.round((r.larg + d * 0.2) * 10) / 10));
      painel.querySelector('#v_' + k).textContent = valorTexto(r, k);
      if (!posicionando) salvar(chao);
      mapa.redesenhar();
    }));
    painel.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => {
      r.icone = b.dataset.i;
      painel.querySelectorAll('[data-i]').forEach((x) => x.classList.toggle('on', x === b));
      if (!posicionando) salvar(chao);
      mapa.redesenhar();
    }));
    if (posicionando) ligaCruz();
  }

  painel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;

    if (a === 'ponto') {
      fixando.pts.push(mapa.pontoCruz());
      painel.querySelector('#nPts').textContent = fixando.pts.length;
      mapa.redesenhar();
    }
    if (a === 'tirarPonto') {
      fixando.pts.pop();
      painel.querySelector('#nPts').textContent = fixando.pts.length;
      mapa.redesenhar();
    }
    if (a === 'ok') {
      if (fixando.tipo === 'trilha' && fixando.pts.length < 2) { toast('A trilha precisa de pelo menos 2 pontos'); return; }
      if (fixando.tipo !== 'trilha') { const [x, y] = mapa.pontoCruz(); fixando.x = x; fixando.y = y; }
      if (!fixando.nome || !fixando.nome.trim()) fixando.nome = nomePadrao(fixando.tipo, fixando.icone);
      const nova = !fixando.id;
      if (nova) { fixando.id = proxId(); chao.push(fixando); }
      const nome = fixando.nome;
      fixando = null; antes = null;
      mapa.setPrevia(null); mapa.setChao(chao);
      salvar(chao);
      fechaPainel(); atualizaAviso();
      toast(nova ? `✓ ${nome} colocado no mapa` : `✓ ${nome} atualizado`);
    }
    if (a === 'cancelar') sair();
    if (a === 'fechar') { fechaPainel(); atualizaAviso(); }
    if (a === 'apagar') {
      const r = aberta;
      if (r && confirm(`Apagar "${r.nome}" do mapa?`)) {
        chao.splice(chao.indexOf(r), 1);
        mapa.setChao(chao); salvar(chao);
        fechaPainel(); atualizaAviso();
        toast(`🗑 ${r.nome} apagado`);
      }
    }
    if (a === 'mover') {
      const r = aberta;
      aberta = null;
      mapa.selecionar(null);
      if (r.tipo === 'trilha') { antes = { pts: r.pts }; r.pts = []; }
      else antes = { x: r.x, y: r.y };
      fixando = r;
      mapa.setPrevia(r);
      mostraPainel(r, true);
      atualizaAviso();
      // começa com a cruz em cima de onde ela está hoje
      if (r.tipo !== 'trilha') mapa.centrarNaCruz(antes.x, antes.y);
    }
  });

  // ---------- o que o app pode pedir ----------
  function novo(tipo) {
    sair();
    fixando = tipo === 'arvore' ? { tipo, nome: '', r: 3 }
      : tipo === 'casa' ? { tipo, nome: '', w: 4, h: 3, ang: 0 }
      : tipo === 'ponto' ? { tipo, nome: '', icone: 'torneira' }
      : { tipo, nome: '', pts: [], larg: 1.2 };
    mapa.setPrevia(fixando);
    mostraPainel(fixando, true);
    atualizaAviso();
  }
  function tocar(alvo) {
    if (fixando) return; // posicionando: toque não escolhe nada
    const r = alvo && alvo.tipo === 'ref' ? chao.find((x) => x.id === alvo.id) : null;
    if (!r) { fechaPainel(); atualizaAviso(); return; }
    aberta = r;
    mapa.selecionar({ tipo: 'ref', id: r.id });
    mostraPainel(r, false);
  }
  // sai sem salvar o que estava posicionando
  function sair() {
    if (fixando && fixando.id && antes) Object.assign(fixando, antes);
    fixando = null; antes = null;
    mapa.setPrevia(null);
    mapa.setChao(chao);
    fechaPainel();
    atualizaAviso();
  }

  return { novo, tocar, sair, atualizaAviso, ocupado: () => !!fixando };
}
