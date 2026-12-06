// O LOTE do estoque-pai: o que ele guarda, como aparece em texto e como vem da planilha.
//
// lote = {
//   id, codigo ('E01', 'D12', 'N01'), especie, cientifico,
//   embalagens: [5, 8]   (litros; mais de um = mista),
//   altMin, altMax       (metros; altMax vazio = "ou mais"),
//   qtd                  (número; null = ainda não contado → "a medir"),
//   situacao: 'venda' | 'crescendo' | 'reservado',
//   conferir: ['espécie', 'altura', ...], obs, origem,
//   contorno: [[x,y]...] | null  (null = sem lugar, fica na bandeja),
//   ang, cols            (giro e mudas por fileira, quando nasce em fileiras),
//   larg, comp           (tamanho do contorno de um lote "a medir")
// }
import { contornoInicial, girar } from './mapa/geometria.js';
import { lerCsv } from './csv.js';

export const SITUACAO = {
  venda: { ic: '✓', tx: 'À venda' },
  crescendo: { ic: '⟳', tx: 'Crescendo' },
  reservado: { ic: '●', tx: 'Reservado' },
};
// Palmeira: uma unidade solta no chão (não é lote). Fica na mesma lista dos lotes, com tipo 'palmeira'.
export const ehPalmeira = (l) => l.tipo === 'palmeira';
export const TAMANHOS_PALMEIRA = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
export const EMBALAGENS_COMUNS = [1, 2, 5, 7, 8, 11, 20];

const num = (n, c = 1) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: c });
const paraNumero = (t) => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

// ---------- jeito de mostrar ----------
export const aMedir = (l) => !l.qtd || !l.embalagens || !l.embalagens.length;
export function textoEmbalagem(l) {
  if (!l.embalagens || !l.embalagens.length) return '—';
  const e = l.embalagens.map((x) => num(x));
  return (e.length > 1 ? e.slice(0, -1).join(', ') + ' e ' + e[e.length - 1] : e[0]) + ' L';
}
export function textoEmbalagemCurto(l) {
  if (!l.embalagens || !l.embalagens.length) return '?';
  return l.embalagens.map((x) => num(x)).join('–') + ' L';
}
export function textoAltura(l) {
  if (l.altMin == null && l.altMax == null) return '—';
  if (l.altMax == null) return `${num(l.altMin)} m ou mais`;
  if (l.altMin == null || l.altMin === l.altMax) return `${num(l.altMax)} m`;
  return `${num(l.altMin)}–${num(l.altMax)} m`;
}

// ---------- preço (por muda, em reais) ----------
// lote.varejo e lote.atacado: número em reais, ou ausente = sem preço ("Consulte" na vitrine)
export const textoReais = (n) => (typeof n === 'number' && n > 0 ? 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'R$ —');
export const valorReais = (n) => (typeof n === 'number' && n > 0 ? n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
// aceita "16", "16,5", "R$ 1.250,00", "16.50"
export function lerReais(t) {
  const s = String(t || '').replace(/[^\d,.]/g, '');
  if (!s) return null;
  const n = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

// ---------- tamanho no mapa ----------
// Diâmetro da embalagem vista de cima (m): 1 L ≈ 11 cm, 5 L ≈ 20 cm, 20 L ≈ 35 cm.
export const diametroLitros = (litros) => 0.11 * Math.pow(Math.max(0.3, litros || 1), 0.38);
// Mista: usa o pote maior, pra não faltar lugar.
export const diametro = (l) => diametroLitros(Math.max(...(l.embalagens && l.embalagens.length ? l.embalagens : [1])));

export const colsPadrao = (qtd) => Math.max(1, Math.round(Math.sqrt((qtd || 1) * 1.4)));

// Contorno do lote com o centro em (x, y): em fileiras, ou retângulo tracejado se for "a medir".
export function contornoEm(l, x, y) {
  if (aMedir(l)) {
    const w = l.larg || 1, h = l.comp || 1;
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => {
      const [p, q] = girar(a, b, l.ang || 0);
      return [x + p, y + q];
    });
  }
  return contornoInicial(x, y, l.ang || 0, Math.min(l.cols || colsPadrao(l.qtd), l.qtd), l.qtd, diametro(l));
}

// ---------- códigos ----------
export function proximoCodigo(lotes, letra = 'N') {
  const n = lotes.map((l) => (l.codigo || '').match(new RegExp('^' + letra + '(\\d+)$'))).filter(Boolean).map((m) => +m[1]);
  return letra + String((n.length ? Math.max(...n) : 0) + 1).padStart(2, '0');
}
export const proximoId = (lotes) => lotes.reduce((m, l) => Math.max(m, l.id || 0), 0) + 1;

// ---------- planilha ----------
const NOMES_CONFERIR = { lote: 'lote', altura: 'altura', quantidade: 'quantidade', embalagem: 'embalagem', especie: 'espécie' };

// Lê o texto do .csv e devolve { lotes, erros }. Não mexe em nada guardado.
export function lerPlanilha(texto) {
  const linhas = lerCsv(texto);
  if (!linhas.length) return { lotes: [], erro: 'A planilha está vazia.' };
  if (!('especie' in linhas[0])) return { lotes: [], erro: 'Não achei a coluna "especie". Confira se é a planilha certa.' };
  const lotes = linhas.filter((r) => r.especie).map((r, i) => {
    const conferir = (r.conferir || '').split('|').map((s) => s.trim()).filter(Boolean).map((s) => NOMES_CONFERIR[s] || s);
    if ((r.nome_cientifico_status || '').toLowerCase() === 'conferir' && !conferir.includes('espécie')) conferir.unshift('espécie');
    const qtd = paraNumero(r.quantidade);
    return {
      codigo: r.lote || `P${String(i + 1).padStart(2, '0')}`,
      lado: r.coluna_folha || '',
      especie: r.especie,
      cientifico: r.nome_cientifico || '',
      embalagens: (r.embalagem_l || '').split('|').map(paraNumero).filter((n) => n != null && n > 0),
      altMin: paraNumero(r.altura_min_m),
      altMax: paraNumero(r.altura_max_m),
      qtd: qtd && qtd > 0 ? Math.round(qtd) : null,
      conferir,
      obs: r.obs || '',
      origem: r.origem_semente || '',
    };
  });
  return { lotes, erro: null };
}

// Junta a planilha com o que já existe: mesmo código = atualiza (mantém lugar e situação), novo = vai pra bandeja.
export function juntarPlanilha(existentes, daPlanilha) {
  const porCodigo = new Map(existentes.map((l) => [l.codigo, l]));
  let novos = 0, atualizados = 0, id = proximoId(existentes);
  const resultado = [...existentes];
  for (const p of daPlanilha) {
    const atual = porCodigo.get(p.codigo);
    if (atual) {
      Object.assign(atual, p);
      if (atual.contorno) atual.contorno = contornoEm(atual, ...centroDe(atual));
      atualizados++;
    } else {
      resultado.push({ id: id++, situacao: 'venda', contorno: null, ang: 0, cols: colsPadrao(p.qtd), larg: 1, comp: 1, ...p });
      novos++;
    }
  }
  return { lotes: resultado, novos, atualizados };
}

export function centroDe(l) {
  const c = l.contorno, n = c.length;
  return [c.reduce((s, p) => s + p[0], 0) / n, c.reduce((s, p) => s + p[1], 0) / n];
}

// Põe vários lotes no mapa de uma vez, em blocos como na folha: ESQUERDA | corredor | DIREITA | outros.
// Cada bloco tem até LARGURA metros; o lote seguinte desce pra próxima fileira. Depois a pessoa arruma no olho.
export function enfileirar(lista, x0, y0, LARGURA = 10, folga = 0.8, corredor = 4) {
  const blocos = [[], [], []];
  for (const l of lista) blocos[l.lado === 'esquerda' ? 0 : l.lado === 'direita' ? 1 : 2].push(l);
  let xb = x0;
  for (const bloco of blocos) {
    if (!bloco.length) continue;
    let x = xb, y = y0, alturaFileira = 0, maisLargo = 0;
    for (const l of bloco) {
      const c = contornoEm(l, 0, 0);
      const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      if (x > xb && x + w > xb + LARGURA) { x = xb; y += alturaFileira + folga; alturaFileira = 0; }
      l.contorno = contornoEm(l, x - Math.min(...xs), y - Math.min(...ys)); // canto de cima-esquerda em (x, y)
      x += w + folga;
      alturaFileira = Math.max(alturaFileira, h);
      maisLargo = Math.max(maisLargo, x - xb);
    }
    xb += maisLargo + corredor;
  }
}
