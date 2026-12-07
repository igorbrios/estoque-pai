// RECORTE QUADRADO: tela cheia por cima do app. Você arrasta a foto pra encaixar a muda no quadrado e dá zoom.
// const r = await recortar(fonte)  ->  { fonte, x, y, lado } (em pontos da fonte)  ou  null (cancelou)
import { girar90 } from './fotos.js';

const MAX_ZOOM = 4;

export function recortar(fonteInicial) {
  return new Promise((resolver) => {
    let fonte = fonteInicial;
    let previa = reduzir(fonte);
    const el = document.createElement('div');
    el.className = 'recorte';
    el.innerHTML = `
      <div class="rc-topo"><b>✂️ Encaixe a muda no quadrado</b><small>Arraste a foto · Dois dedos ou a barra: zoom</small></div>
      <div class="rc-palco"><canvas></canvas></div>
      <div class="rc-zoom"><span aria-hidden="true">🔍</span><input type="range" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="Zoom"><span aria-hidden="true">➕</span></div>
      <div class="rc-bts"><button data-a="cancelar">Cancelar</button><button data-a="girar">↻ Girar</button><button class="v" data-a="usar">✓ Usar</button></div>`;
    document.body.appendChild(el);
    const palco = el.querySelector('.rc-palco'), cv = el.querySelector('canvas'), g = cv.getContext('2d'), barra = el.querySelector('input');

    // vista: quadrado (sx, sy, S) na tela; foto desenhada em (ox, oy) com escala k (pontos de tela por ponto da fonte)
    let W = 0, H = 0, S = 0, sx = 0, sy = 0, k0 = 1, z = 1, ox = 0, oy = 0;
    const k = () => k0 * z;
    function medir(recentrar) {
      const r = palco.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = sx + S / 2, cy = sy + S / 2, antes = S; // mantém o mesmo pedaço ao mudar de tamanho
      const fx = (cx - ox) / k(), fy = (cy - oy) / k();
      S = Math.max(80, Math.min(W, H) - 30); sx = (W - S) / 2; sy = (H - S) / 2;
      k0 = S / Math.min(fonte.width, fonte.height); // zoom 1 = a foto cobre o quadrado certinho
      if (recentrar || !antes) { ox = sx + S / 2 - (fonte.width * k()) / 2; oy = sy + S / 2 - (fonte.height * k()) / 2; }
      else { ox = sx + S / 2 - fx * k(); oy = sy + S / 2 - fy * k(); }
      prender(); desenhar();
    }
    // o quadrado nunca fica com pedaço vazio
    function prender() {
      const w = fonte.width * k(), h = fonte.height * k();
      ox = Math.min(sx, Math.max(sx + S - w, ox));
      oy = Math.min(sy, Math.max(sy + S - h, oy));
    }
    function desenhar() {
      g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
      g.imageSmoothingQuality = 'high';
      g.drawImage(previa, ox, oy, fonte.width * k(), fonte.height * k());
      g.fillStyle = 'rgba(0,0,0,.62)';
      g.fillRect(0, 0, W, sy); g.fillRect(0, sy + S, W, H - sy - S);
      g.fillRect(0, sy, sx, S); g.fillRect(sx + S, sy, W - sx - S, S);
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.setLineDash([5, 5]);
      g.beginPath();
      for (const t of [1 / 3, 2 / 3]) { g.moveTo(sx + S * t, sy); g.lineTo(sx + S * t, sy + S); g.moveTo(sx, sy + S * t); g.lineTo(sx + S, sy + S * t); }
      g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(sx, sy, S, S);
    }
    // zoom mantendo parado o ponto (px, py) da tela
    function zoomPara(nz, px = sx + S / 2, py = sy + S / 2) {
      nz = Math.max(1, Math.min(MAX_ZOOM, nz));
      const fx = (px - ox) / k(), fy = (py - oy) / k();
      z = nz; ox = px - fx * k(); oy = py - fy * k();
      prender(); desenhar(); barra.value = z;
    }

    // ---- dedos e mouse ----
    const dedos = new Map();
    let gesto = null;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => {
      try { cv.setPointerCapture(e.pointerId); } catch { /* já saiu */ }
      dedos.set(e.pointerId, pos(e));
      const ps = [...dedos.values()];
      gesto = ps.length >= 2
        ? { tipo: 'pinca', d: Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]), z0: z }
        : { tipo: 'arrasto', p: ps[0], ox, oy };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!dedos.has(e.pointerId) || !gesto) return;
      dedos.set(e.pointerId, pos(e));
      const ps = [...dedos.values()];
      if (gesto.tipo === 'pinca' && ps.length >= 2) {
        const d = Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]);
        zoomPara(gesto.z0 * (d / gesto.d), (ps[0][0] + ps[1][0]) / 2, (ps[0][1] + ps[1][1]) / 2);
      } else if (gesto.tipo === 'arrasto') {
        ox = gesto.ox + ps[0][0] - gesto.p[0]; oy = gesto.oy + ps[0][1] - gesto.p[1];
        prender(); desenhar();
      }
    });
    const soltou = (e) => {
      dedos.delete(e.pointerId);
      const ps = [...dedos.values()];
      gesto = ps.length === 1 ? { tipo: 'arrasto', p: ps[0], ox, oy } : null;
    };
    cv.addEventListener('pointerup', soltou);
    cv.addEventListener('pointercancel', soltou);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pos(e); zoomPara(z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), x, y); }, { passive: false });
    barra.oninput = () => zoomPara(+barra.value);
    const aoMudarTela = () => medir(false);
    window.addEventListener('resize', aoMudarTela);

    function terminar(r) {
      window.removeEventListener('resize', aoMudarTela);
      el.remove();
      resolver(r);
    }
    el.querySelector('.rc-bts').onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'cancelar') terminar(null);
      if (a === 'girar') { fonte = girar90(fonte); previa = reduzir(fonte); z = 1; barra.value = 1; S = 0; medir(true); }
      if (a === 'usar') {
        const kk = k();
        let lado = S / kk, x = (sx - ox) / kk, y = (sy - oy) / kk;
        lado = Math.min(lado, fonte.width, fonte.height);
        x = Math.max(0, Math.min(fonte.width - lado, x)); y = Math.max(0, Math.min(fonte.height - lado, y));
        terminar({ fonte, x, y, lado });
      }
    };
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') terminar(null); });
    requestAnimationFrame(() => medir(true));
  });
}

// cópia pequena só pra mostrar na tela (desenhar a de 4000 pontos a cada movimento pesa no celular)
function reduzir(fonte) {
  const k = Math.min(1, 1400 / Math.max(fonte.width, fonte.height));
  if (k === 1) return fonte;
  const c = document.createElement('canvas');
  c.width = Math.round(fonte.width * k); c.height = Math.round(fonte.height * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(fonte, 0, 0, c.width, c.height);
  return c;
}
