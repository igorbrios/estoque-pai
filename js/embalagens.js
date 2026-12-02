// Diâmetro aproximado da embalagem vista de cima (metros), a partir dos litros.
// 1 L ≈ 11 cm, 5 L ≈ 20 cm, 20 L ≈ 35 cm.
export function diametroDaEmbalagem(litros) {
  const l = parseFloat(String(litros).replace(',', '.')) || 1;
  return 0.11 * Math.pow(l, 0.38);
}
