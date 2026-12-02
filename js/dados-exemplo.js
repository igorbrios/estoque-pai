// Dados de EXEMPLO da Fase 1. Na Fase 2 você desenha o chão de verdade e na Fase 3 cadastra os lotes.
// O grupo de cima copia o rascunho à mão do viveiro.
import { contornoInicial } from './mapa/geometria.js';

// Diâmetro aproximado da embalagem vista de cima (metros)
export const EMBALAGENS = { '1L': 0.11, '3L': 0.16, '5L': 0.20, '7L': 0.23, '8L': 0.25, '20L': 0.35 };

export const MUNDO = { w: 22, h: 21 };

export const MARCOS = [
  { nome: 'Jatobá velho', tipo: 'arvore', x: 11.5, y: 6.2, r: 2.2 },
  { nome: 'Mangueira', tipo: 'arvore', x: 10.5, y: 13.5, r: 2.4 },
  { nome: 'Pequizeiro', tipo: 'arvore', x: 18.5, y: 16, r: 1.9 },
  { nome: 'Barracão', tipo: 'casa', x: 0.6, y: 0.6, w: 3, h: 2.4 },
  { nome: 'Torneira', tipo: 'ponto', x: 9.6, y: 9.8, r: 0.15 },
];

export const TRILHAS = [[[0, 11.2], [5, 11.6], [9, 10.6], [13, 10.9], [17, 12], [22, 12.4]]];

// Onde o app abre: o grupo do rascunho
export const VISTA_INICIAL = { x: 3.4, y: 3.6, w: 6.6, h: 7.2 };

// [espécie, embalagem, altura, qtd, valor, situação, x, y, ângulo, mudas por fileira, forma]
const BRUTO = [
  ['Baru', '5L', '80 cm', 11, 40, 'venda', 5.6, 5.0, 0, 4, 'arco'],
  ['Jenipapo', '5L', '90 cm', 12, 35, 'venda', 5.5, 5.75, 0, 4, 'arco'],
  ['Ipê-roxo', '3L', '70 cm', 74, 25, 'crescendo', 6.6, 5.1, 8, 6, 'trapezio'],
  ['Jatobá', '8L', '1,5 m', 4, 80, 'venda', 5.4, 6.5, 5, 2],
  ['Copaíba', '7L', '1 m', 6, 55, 'crescendo', 6.15, 6.5, -5, 3],
  ['Ipê-amarelo', '1L', '40 cm', 165, 12, 'venda', 8.6, 5.9, 2, 17],
  ['Aroeira', '1L', '50 cm', 180, 10, 'venda', 7.9, 7.6, 4, 11],
  ['Cagaita', '3L', '50 cm', 52, 22, 'crescendo', 6.2, 7.5, -30, 8],
  ['Angico', '1L', '50 cm', 104, 10, 'venda', 4.7, 8.2, -25, 10],
  ['Ipê-amarelo', '5L', '1,2 m', 50, 45, 'venda', 6.0, 9.3, -28, 13, 'trapezio'],
  ['Jatobá', '8L', '1,6 m', 20, 85, 'venda', 14.6, 3.6, 12, 5],
  ['Pequi', '7L', '80 cm', 18, 60, 'venda', 17, 4.6, -8, 6],
  ['Buriti', '20L', '1,8 m', 8, 150, 'reservado', 19, 7.2, 20, 4],
  ['Ingá', '3L', '70 cm', 70, 20, 'venda', 15, 7.8, -15, 10],
  ['Jenipapo', '5L', '1 m', 35, 38, 'venda', 17.6, 9.6, 5, 7],
  ['Guariroba', '5L', '60 cm', 30, 30, 'venda', 3.6, 14.2, 18, 6],
  ['Ipê-branco', '1L', '35 cm', 120, 12, 'venda', 6.2, 15.6, -12, 10],
  ['Mangaba', '1L', '30 cm', 75, 14, 'crescendo', 13.8, 16.4, 25, 8],
  ['Pau-brasil', '8L', '1,3 m', 15, 90, 'venda', 4.4, 18, -5, 5],
  ['Jacarandá-do-cerrado', '3L', '70 cm', 55, 25, 'crescendo', 7.8, 18.6, 8, 11],
  ['Aroeira', '5L', '1,1 m', 40, 35, 'reservado', 15.4, 19, -20, 8],
  ['Araticum', '3L', '50 cm', 40, 22, 'crescendo', 16.4, 14.3, 30, 8],
];

export const LOTES = BRUTO.map((b, i) => ({
  id: i + 1,
  especie: b[0], embalagem: b[1], altura: b[2], qtd: b[3], valor: b[4], situacao: b[5],
  ang: b[8],
  contorno: contornoInicial(b[6], b[7], b[8], b[9], b[3], EMBALAGENS[b[1]], b[10] || ''),
}));
