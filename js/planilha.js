// PLANILHA DO ESTOQUE (.xlsx): abre no Excel, no Google Planilhas e no celular. Feita aqui mesmo, sem internet.
// Abas: Relação por embalagem · Por embalagem · Por espécie · Todos os lotes · Palmeiras · Palmeiras (uma por linha)
// Valor = quantidade × preço por muda. Lote sem preço conta nas mudas, mas não no valor.
import { SITUACAO, ehPalmeira, textoEmbalagem, textoAltura, centroDe } from './lotes.js';

// ---------- dados ----------
const preco = (n) => (typeof n === 'number' && n > 0 ? n : null);
const situacao = (l) => (SITUACAO[l.situacao] || SITUACAO.venda).tx;
const porNome = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true });
const ordemEmb = (l) => (l.embalagens && l.embalagens.length ? Math.min(...l.embalagens) : Infinity);

function areaMaisPerto(x, y, chao) {
  let melhor = null, dist = Infinity;
  for (const r of chao) {
    if (r.tipo !== 'ponto' || r.icone !== 'area') continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < dist) { dist = d; melhor = r; }
  }
  return melhor ? melhor.nome || '' : '';
}

// soma um grupo de lotes
function somar(ls) {
  const t = { lotes: ls.length, mudas: 0, comPreco: 0, varejo: 0, atacado: 0, semPreco: 0, aMedir: 0 };
  for (const l of ls) {
    const q = l.qtd || 0;
    if (!l.qtd) t.aMedir++;
    t.mudas += q;
    if (preco(l.varejo)) { t.comPreco += q; t.varejo += q * l.varejo; } else t.semPreco += q;
    if (preco(l.atacado)) t.atacado += q * l.atacado;
  }
  return t;
}
function agrupar(lista, chave) {
  const g = new Map();
  for (const l of lista) { const k = chave(l); if (!g.has(k)) g.set(k, []); g.get(k).push(l); }
  return g;
}

export function montarPlanilha(todos, chao) {
  const lotes = todos.filter((l) => !ehPalmeira(l));
  const palmas = todos.filter(ehPalmeira);
  const R = 'rs', I = 'int', T = 'txt', D = 'dec';
  const abas = [];

  // 1. por embalagem
  const colsResumo = [['Lotes', 7, I], ['Mudas', 9, I], ['Mudas com preço', 15, I], ['Valor no varejo', 16, R], ['Valor no atacado', 16, R], ['Mudas sem preço', 15, I], ['Lotes a medir', 13, I]];
  const linhaResumo = (t) => [t.lotes, t.mudas, t.comPreco, t.varejo, t.atacado, t.semPreco, t.aMedir];
  const porEmb = [...agrupar(lotes, (l) => textoEmbalagem(l)).entries()].sort((a, b) => ordemEmb(a[1][0]) - ordemEmb(b[1][0]) || (a[1][0].embalagens || []).length - (b[1][0].embalagens || []).length || porNome(a[0], b[0]));
  abas.push({
    nome: 'Por embalagem',
    colunas: [['Embalagem', 14, T], ...colsResumo],
    linhas: porEmb.map(([emb, ls]) => [emb === '—' ? 'sem embalagem' : emb, ...linhaResumo(somar(ls))]),
    total: ['TOTAL', ...linhaResumo(somar(lotes))],
  });

  // 0. relação completa por embalagem: título de cada tamanho, os lotes dele, subtotal; total geral no fim (vai na frente)
  const ordemCod = (a, b) => porNome(a.codigo, b.codigo);
  const obsDe = (l) => [!l.qtd ? 'a medir' : '', l.conferir && l.conferir.length ? 'conferir ' + l.conferir.join(', ') : '', l.obs || ''].filter(Boolean).join(' · ');
  const relacao = [];
  for (const [emb, ls] of porEmb) {
    const nomeEmb = emb === '—' ? 'sem embalagem' : emb, t = somar(ls);
    relacao.push({ tipo: 'grupo', v: `📦 ${nomeEmb}  ·  ${t.lotes} ${t.lotes > 1 ? 'lotes' : 'lote'}  ·  ${t.mudas.toLocaleString('pt-BR')} mudas` });
    for (const l of [...ls].sort((a, b) => porNome(a.especie, b.especie) || ordemCod(a, b))) {
      const q = l.qtd || 0, v = preco(l.varejo), a = preco(l.atacado);
      relacao.push([l.especie, l.codigo, textoAltura(l), l.qtd || null, situacao(l), v ?? 'sem preço', a, v ? q * v : null, a ? q * a : null,
        l.contorno ? areaMaisPerto(...centroDe(l), chao) : 'sem lugar', obsDe(l)]);
    }
    relacao.push({ tipo: 'sub', v: [`Subtotal ${nomeEmb}`, `${t.lotes} ${t.lotes > 1 ? 'lotes' : 'lote'}`, '', t.mudas, '', null, null, t.varejo, t.atacado, '',
      t.semPreco ? `${t.semPreco.toLocaleString('pt-BR')} mudas sem preço` : t.mudas ? 'todas com preço' : ''] });
    relacao.push({ tipo: 'vazio' });
  }
  const tg = somar(lotes);
  abas.unshift({
    nome: 'Relação por embalagem',
    colunas: [['Espécie', 28, T], ['Código', 9, T], ['Altura', 12, T], ['Quantidade', 11, I], ['Situação', 11, T], ['Varejo (muda)', 13, R], ['Atacado (muda)', 14, R],
      ['Valor varejo', 14, R], ['Valor atacado', 14, R], ['Área', 9, T], ['Obs.', 40, T]],
    linhas: relacao,
    total: ['TOTAL GERAL', `${tg.lotes} lotes`, '', tg.mudas, '', null, null, tg.varejo, tg.atacado, '', tg.semPreco ? `${tg.semPreco.toLocaleString('pt-BR')} mudas sem preço` : ''],
  });

  // 2. por espécie (e embalagem)
  const porEsp = [...agrupar(lotes, (l) => (l.especie || '').trim().toLowerCase() + '#' + textoEmbalagem(l)).values()]
    .sort((a, b) => porNome(a[0].especie, b[0].especie) || ordemEmb(a[0]) - ordemEmb(b[0]));
  abas.push({
    nome: 'Por espécie',
    colunas: [['Espécie', 28, T], ['Embalagem', 12, T], ...colsResumo],
    linhas: porEsp.map((ls) => [ls[0].especie, textoEmbalagem(ls[0]), ...linhaResumo(somar(ls))]),
    total: ['TOTAL', '', ...linhaResumo(somar(lotes))],
  });

  // 3. todos os lotes
  abas.push({
    nome: 'Todos os lotes',
    colunas: [['Código', 8, T], ['Espécie', 28, T], ['Embalagem', 12, T], ['Altura', 12, T], ['Quantidade', 11, I], ['Situação', 11, T],
      ['Varejo (muda)', 13, R], ['Atacado (muda)', 14, R], ['Valor varejo', 14, R], ['Valor atacado', 14, R], ['Área', 7, T], ['Na vitrine', 10, T], ['Obs.', 40, T]],
    linhas: [...lotes].sort(ordemCod).map((l) => {
      const q = l.qtd || 0, v = preco(l.varejo), a = preco(l.atacado);
      const area = l.contorno ? areaMaisPerto(...centroDe(l), chao) : 'sem lugar';
      const obs = obsDe(l);
      return [l.codigo, l.especie, textoEmbalagem(l), textoAltura(l), l.qtd || null, situacao(l),
        v ?? 'sem preço', a, v ? q * v : null, a ? q * a : null, area, l.vitrine === false ? 'não' : 'sim', obs];
    }),
    total: ['TOTAL', '', '', '', somar(lotes).mudas, '', null, null, somar(lotes).varejo, somar(lotes).atacado, '', '', ''],
  });

  // 4. palmeiras por espécie e tamanho
  const pv = (p) => preco(p.varejo);
  const grupoP = [...agrupar(palmas, (p) => (p.especie || '').trim().toLowerCase() + '#' + p.altura).values()]
    .sort((a, b) => porNome(a[0].especie, b[0].especie) || (a[0].altura || 0) - (b[0].altura || 0));
  const somaP = (ps) => ({ n: ps.length, venda: ps.filter((p) => (p.situacao || 'venda') === 'venda').length, valor: ps.reduce((s, p) => s + (pv(p) || 0), 0), sem: ps.filter((p) => !pv(p)).length });
  abas.push({
    nome: 'Palmeiras',
    colunas: [['Espécie', 26, T], ['Tamanho (m)', 12, D], ['Unidades', 10, I], ['À venda', 9, I], ['Valor no varejo', 16, R], ['Sem preço', 10, I]],
    linhas: grupoP.map((ps) => { const s = somaP(ps); return [ps[0].especie, ps[0].altura, s.n, s.venda, s.valor || null, s.sem]; }),
    total: (() => { const s = somaP(palmas); return ['TOTAL', null, s.n, s.venda, s.valor || null, s.sem]; })(),
  });

  // 5. palmeiras, uma por linha
  const loteMaisPerto = (p) => {
    let m = null, d = Infinity;
    for (const l of lotes) { if (!l.contorno) continue; const [x, y] = centroDe(l), k = Math.hypot(x - p.x, y - p.y); if (k < d) { d = k; m = l; } }
    return m ? m.codigo : '';
  };
  abas.push({
    nome: 'Palmeiras (uma por linha)',
    colunas: [['Código', 8, T], ['Espécie', 26, T], ['Tamanho (m)', 12, D], ['Situação', 11, T], ['Varejo', 12, R], ['Perto do lote', 13, T], ['Área', 7, T], ['Obs.', 40, T]],
    linhas: [...palmas].sort(ordemCod).map((p) => [p.codigo, p.especie, p.altura, situacao(p), pv(p) ?? 'sem preço', loteMaisPerto(p), areaMaisPerto(p.x, p.y, chao), p.obs || '']),
    total: null,
  });
  return abas;
}

// ---------- arquivo .xlsx (um .zip com XMLs dentro) ----------
const xml = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const letra = (i) => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
// estilos (posição em cellXfs): 0 normal, 1 cabeçalho, 2 R$, 3 inteiro, 4 total texto, 5 total R$, 6 total inteiro, 7 decimal, 8 total decimal, 9 título de grupo
const ESTILO = { txt: [0, 4], rs: [2, 5], int: [3, 6], dec: [7, 8] };

function folhaXml(aba) {
  const cel = (ref, v, s) => {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${s}"><v>${Math.round(v * 100) / 100}</v></c>`;
    return `<c r="${ref}" t="inlineStr" s="${s === 2 || s === 3 || s === 7 ? 0 : s === 5 || s === 6 || s === 8 ? 4 : s}"><is><t>${xml(v)}</t></is></c>`;
  };
  const linhas = [];
  linhas.push(`<row r="1">${aba.colunas.map((c, i) => cel(letra(i) + 1, c[0], 1)).join('')}</row>`);
  // linha comum = lista de valores; ou { tipo: 'grupo', v: 'título' } · { tipo: 'sub', v: [...] } (negrito) · { tipo: 'vazio' }
  aba.linhas.forEach((ln, j) => {
    const r = j + 2;
    if (Array.isArray(ln)) { linhas.push(`<row r="${r}">${ln.map((v, i) => cel(letra(i) + r, v, ESTILO[aba.colunas[i][2]][0])).join('')}</row>`); return; }
    if (ln.tipo === 'grupo') { linhas.push(`<row r="${r}" ht="22" customHeight="1">${aba.colunas.map((c, i) => (i ? `<c r="${letra(i) + r}" s="9"/>` : cel(letra(i) + r, ln.v, 9))).join('')}</row>`); return; }
    if (ln.tipo === 'sub') { linhas.push(`<row r="${r}">${ln.v.map((v, i) => cel(letra(i) + r, v, ESTILO[aba.colunas[i][2]][1]) || `<c r="${letra(i) + r}" s="4"/>`).join('')}</row>`); return; }
    linhas.push(`<row r="${r}"/>`);
  });
  if (aba.total) { const r = aba.linhas.length + 2; linhas.push(`<row r="${r}">${aba.total.map((v, i) => cel(letra(i) + r, v, ESTILO[aba.colunas[i][2]][1]) || `<c r="${letra(i) + r}" s="4"/>`).join('')}</row>`); }
  if (!aba.linhas.length) linhas.push('<row r="2"><c r="A2" t="inlineStr"><is><t>(nada ainda)</t></is></c></row>');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    + `<cols>${aba.colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${linhas.join('')}</sheetData></worksheet>`;
}

const ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts>'
  + '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
  + '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFE8F0E6"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FF2F5D3A"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="10">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="164" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="3" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="165" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function arquivosXlsx(abas) {
  const n = abas.length;
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const f = {
    '[Content_Types].xml': cab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + '</Types>',
    '_rels/.rels': cab + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': cab + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>`
      + abas.map((a, i) => `<sheet name="${xml(a.nome.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels': cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${n + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': ESTILOS,
  };
  abas.forEach((a, i) => { f[`xl/worksheets/sheet${i + 1}.xml`] = folhaXml(a); });
  return f;
}

// zip sem compressão (o Excel aceita; o arquivo fica pequeno de qualquer jeito)
const TAB_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TAB_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(arquivos) {
  const enc = new TextEncoder(), partes = [], centro = [];
  let pos = 0;
  const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const [nome, texto] of Object.entries(arquivos)) {
    const n = enc.encode(nome), dados = enc.encode(texto), crc = crc32(dados);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, hora, true); h.setUint16(12, dia, true); h.setUint32(14, crc, true);
    h.setUint32(18, dados.length, true); h.setUint32(22, dados.length, true); h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
    partes.push(new Uint8Array(h.buffer), n, dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, hora, true); c.setUint16(14, dia, true); c.setUint32(16, crc, true); c.setUint32(20, dados.length, true); c.setUint32(24, dados.length, true);
    c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    centro.push(new Uint8Array(c.buffer), n);
    pos += 30 + n.length + dados.length;
  }
  const tamCentro = centro.reduce((s, b) => s + b.length, 0), qtd = Object.keys(arquivos).length;
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, qtd, true); fim.setUint16(10, qtd, true); fim.setUint32(12, tamCentro, true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...centro, new Uint8Array(fim.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export const gerarXlsx = (todos, chao) => zip(arquivosXlsx(montarPlanilha(todos, chao)));

// Gera e entrega: no celular abre o "compartilhar" (WhatsApp, Drive…); no PC baixa.
export async function exportarPlanilha(todos, chao) {
  const d = new Date(), d2 = (n) => String(n).padStart(2, '0');
  const nome = `estoque-${d.getFullYear()}-${d2(d.getMonth() + 1)}-${d2(d.getDate())}-${d2(d.getHours())}${d2(d.getMinutes())}.xlsx`;
  const arquivo = new File([gerarXlsx(todos, chao)], nome, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: 'Estoque do viveiro' }); return { nome, como: 'compartilhada' }; }
    catch (e) { if (e.name === 'AbortError') return null; }
  }
  const url = URL.createObjectURL(arquivo);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { nome, como: 'baixada' };
}
