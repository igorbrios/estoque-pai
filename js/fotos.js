// FOTO DA MUDA: prepara a foto do celular pra guardar na nuvem (vitrine/foto-{id}, que o site do cliente lê).
// grande: até 2000 pontos no lado maior, qualidade alta (igual à original em qualquer tela).
// mini:   320 pontos, pra lista do site carregar rápido.
// Cada documento da nuvem aguenta até 1 MB: se a foto passar, baixa a qualidade um pouco (e só então o tamanho).

const LIMITE_GRANDE = 880 * 1024; // caracteres do texto da foto (sobra espaço pra mini no mesmo documento)
const LIMITE_MINI = 60 * 1024;

async function abrirImagem(arquivo) {
  // from-image: respeita a foto "em pé" do celular (EXIF)
  try { return await createImageBitmap(arquivo, { imageOrientation: 'from-image' }); } catch { /* navegador antigo */ }
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

function emJpeg(img, maior, limite) {
  const W = img.width, H = img.height;
  let escala = Math.min(1, maior / Math.max(W, H));
  for (let volta = 0; volta < 6; volta++) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * escala); c.height = Math.round(H * escala);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.9, 0.86, 0.82, 0.76, 0.7]) {
      const url = c.toDataURL('image/jpeg', q);
      if (url.length <= limite) return { url, w: c.width, h: c.height };
    }
    escala *= 0.85; // ainda grande demais: diminui um pouco e tenta de novo
  }
  throw new Error('Foto grande demais.');
}

export async function prepararFoto(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type || 'image/')) throw new Error('Esse arquivo não é uma foto.');
  const img = await abrirImagem(arquivo);
  const grande = emJpeg(img, 2000, LIMITE_GRANDE);
  const mini = emJpeg(img, 320, LIMITE_MINI);
  img.close?.();
  return { grande: grande.url, mini: mini.url, w: grande.w, h: grande.h };
}

// id da foto: aleatório, sem nada do lote (vai pro site público)
export const novoIdFoto = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
