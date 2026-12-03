// BACKUP: um arquivo .json com tudo (chão + lotes). Fica com você (WhatsApp, Drive…), nunca no GitHub.

export async function salvarBackup({ chao, lotes, precos }) {
  const hoje = new Date();
  const dia = hoje.toISOString().slice(0, 10);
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
