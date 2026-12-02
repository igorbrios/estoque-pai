// Peça do MAPA — contas de geometria. Não sabe nada de estoque nem de Energisa.
// Unidade: metros. x cresce para a direita (leste), y para baixo (sul).

export const rad = (graus) => (graus * Math.PI) / 180;

export function girar(x, y, graus) {
  const c = Math.cos(rad(graus)), s = Math.sin(rad(graus));
  return [x * c - y * s, x * s + y * c];
}

export function centroide(contorno) {
  const n = contorno.length;
  return [
    contorno.reduce((s, p) => s + p[0], 0) / n,
    contorno.reduce((s, p) => s + p[1], 0) / n,
  ];
}

export function area(contorno) {
  let s = 0;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    s += (contorno[j][0] + contorno[i][0]) * (contorno[j][1] - contorno[i][1]);
  }
  return Math.abs(s / 2);
}

export function dentro(p, contorno) {
  let d = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const [xi, yi] = contorno[i], [xj, yj] = contorno[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

// Enche o contorno com mudas de diâmetro `d`, em linhas no ângulo `ang`.
// Devolve as posições das mudas (até `qtd`) e quantas vagas cabem no total.
export function preencher(contorno, ang, d, qtd) {
  const [cx, cy] = centroide(contorno);
  const local = contorno.map(([x, y]) => girar(x - cx, y - cy, -ang));
  const xs = local.map((p) => p[0]), ys = local.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const r = d * 0.42;
  const vagas = [];
  for (let y = y0 + d / 2; y < y1; y += d) {
    for (let x = x0 + d / 2; x < x1; x += d) {
      // a muda inteira precisa caber: centro + 4 bordas
      if (dentro([x, y], local) && dentro([x + r, y], local) && dentro([x - r, y], local) &&
          dentro([x, y + r], local) && dentro([x, y - r], local)) vagas.push([x, y]);
    }
  }
  const potes = vagas.slice(0, qtd).map(([x, y]) => {
    const [px, py] = girar(x, y, ang);
    return [cx + px, cy + py];
  });
  return { potes, vagas: vagas.length };
}

// Lote novo "nasce em fileiras": um retângulo que cabe `qtd` mudas com `porFileira` por fileira.
// forma: '' (retângulo), 'trapezio' ou 'arco' (topo arredondado).
export function contornoInicial(cx, cy, ang, porFileira, qtd, d, forma = '') {
  const fileiras = Math.ceil(qtd / porFileira);
  const w = porFileira * d * 1.08 + d * 0.3;
  const h = fileiras * d * 1.1 + d * 0.3;
  let local;
  if (forma === 'trapezio') local = [[-w * 0.38, -h / 2], [w * 0.42, -h / 2], [w * 0.56, h / 2], [-w * 0.56, h / 2]];
  else if (forma === 'arco') local = [[-w / 2, -h * 0.15], [-w * 0.35, -h / 2], [w * 0.35, -h / 2], [w / 2, -h * 0.15], [w / 2, h / 2], [-w / 2, h / 2]];
  else local = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  let contorno = local.map(([a, b]) => {
    const [px, py] = girar(a, b, ang);
    return [cx + px, cy + py];
  });
  // garante que cabe: cresce aos poucos até caber todas as mudas
  for (let k = 0; k < 15 && preencher(contorno, ang, d, qtd).vagas < qtd; k++) {
    contorno = contorno.map(([x, y]) => [cx + (x - cx) * 1.05, cy + (y - cy) * 1.05]);
  }
  return contorno;
}

// "2,4 m a leste do Jatobá velho"
export function onde(px, py, marcos) {
  if (!marcos.length) return '';
  let melhor = null;
  for (const m of marcos) {
    const [mx, my, r] = m.tipo === 'casa'
      ? [m.x + m.w / 2, m.y + m.h / 2, Math.max(m.w, m.h) / 2]
      : [m.x, m.y, m.r || 0];
    const dist = Math.hypot(px - mx, py - my) - r;
    if (!melhor || dist < melhor.dist) melhor = { m, dist, mx, my };
  }
  const { m, dist, mx, my } = melhor;
  if (dist < 0.4) return (m.tipo === 'arvore' ? 'embaixo do ' : 'junto ao ') + m.nome;
  const dirs = ['a leste', 'a nordeste', 'ao norte', 'a noroeste', 'a oeste', 'a sudoeste', 'ao sul', 'a sudeste'];
  const a = Math.atan2(-(py - my), px - mx);
  const dir = dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
  return `${dist.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m ${dir} do ${m.nome}`;
}
