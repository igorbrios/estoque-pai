// FOTO DA MUDA: prepara a foto do celular pra guardar na nuvem (vitrine/foto-{id}, que o site do cliente lê).
// Sempre QUADRADA (o recorte é escolhido na tela de recorte: js/recorte.js).
// grande: até 2000 × 2000 pontos, qualidade alta.
// mini:   320 × 320, pra lista do site carregar rápido.
// Cada documento da nuvem aguenta até 1 MB: se a foto passar, baixa a qualidade um pouco (e só então o tamanho).

const LIMITE_GRANDE = 880 * 1024; // caracteres do texto da foto (sobra espaço pra mini no mesmo documento)
const LIMITE_MINI = 60 * 1024;
const MAIOR_FONTE = 4000; // fotos enormes (48 MP) são reduzidas antes: o celular não aguenta tela desse tamanho

export async function abrirImagem(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type || 'image/')) throw new Error('Esse arquivo não é uma foto.');
  let img;
  // from-image: respeita a foto "em pé" do celular (EXIF)
  try { img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }); } catch { /* navegador antigo */ }
  if (!img) {
    const url = URL.createObjectURL(arquivo);
    try { img = new Image(); img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
  }
  // copia pra uma tela de no máximo 4000 pontos no lado maior
  const W = img.width, H = img.height, k = Math.min(1, MAIOR_FONTE / Math.max(W, H));
  const c = document.createElement('canvas');
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close?.();
  return c;
}

// gira 90° no sentido do relógio
export function girar90(fonte) {
  const c = document.createElement('canvas');
  c.width = fonte.height; c.height = fonte.width;
  const g = c.getContext('2d');
  g.translate(c.width, 0); g.rotate(Math.PI / 2);
  g.drawImage(fonte, 0, 0);
  return c;
}

// corte = { x, y, lado } em pontos da fonte
function emJpeg(fonte, corte, maior, limite) {
  let lado = Math.max(1, Math.round(Math.min(maior, corte.lado)));
  for (let volta = 0; volta < 6; volta++) {
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(fonte, corte.x, corte.y, corte.lado, corte.lado, 0, 0, lado, lado);
    for (const q of [0.9, 0.86, 0.82, 0.76, 0.7]) {
      const url = c.toDataURL('image/jpeg', q);
      if (url.length <= limite) return { url, lado };
    }
    lado = Math.round(lado * 0.85); // ainda grande demais: diminui um pouco e tenta de novo
  }
  throw new Error('Foto grande demais.');
}

export function prepararQuadrada(fonte, corte) {
  const grande = emJpeg(fonte, corte, 2000, LIMITE_GRANDE);
  const mini = emJpeg(fonte, corte, 320, LIMITE_MINI);
  return { grande: grande.url, mini: mini.url, w: grande.lado, h: grande.lado };
}

// id da foto: aleatório, sem nada do lote (vai pro site público)
export const novoIdFoto = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
