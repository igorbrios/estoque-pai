// BACKUP: um arquivo .json com tudo (chão + lotes). Fica com você (WhatsApp, Drive…), nunca no GitHub.

export async function salvarBackup({ chao, lotes, precos }) {
  const hoje = new Date();
  // data e hora do celular (horário do Brasil), ex.: 2026-12-06-1540
  const d2 = (n) => String(n).padStart(2, '0');
  const dia = `${hoje.getFullYear()}-${d2(hoje.getMonth() + 1)}-${d2(hoje.getDate())}-${d2(hoje.getHours())}${d2(hoje.getMinutes())}`;
  const dados = { app: 'viveiro-do-pai', versao: 1, criado: hoje.toISOString(), chao, lotes, precos };
  const nome = `viveiro-backup-${dia}.json`;
  const arquivo = new File([JSON.stringify(dados)], nome, { type: 'application/json' });

  // No celular: abre o "compartilhar" (WhatsApp, Drive, e-mail…)
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Backup do Viveiro do Pai' });
      return { nome, como: 'compartilhado' };
    } catch (e) {
      if (e.name === 'AbortError') return null; // desistiu de compartilhar
    }
  }
  // No PC (ou se não der pra compartilhar): baixa o arquivo
  const url = URL.createObjectURL(arquivo);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { nome, como: 'baixado' };
}

// Lê um backup e confere se é deste app. Devolve { chao, lotes, criado } ou lança um erro com texto claro.
export async function lerBackup(arquivo) {
  let dados;
  try { dados = JSON.parse(await arquivo.text()); } catch { throw new Error('Esse arquivo não é um backup do app.'); }
  if (!dados || dados.app !== 'viveiro-do-pai' || !Array.isArray(dados.lotes) || !Array.isArray(dados.chao)) {
    throw new Error('Esse arquivo não é um backup do Viveiro do Pai.');
  }
  return dados;
}
