# Viveiro do Pai (estoque-pai)

App de celular (PWA) que funciona sem internet. O coração dele é o **mapa do viveiro em escala real**.

## Fase 1 — Ver o mapa ✅
- Mapa com os lotes de exemplo (o grupo de cima copia o rascunho à mão).
- Um dedo anda, dois dedos dão zoom, e tocar no lote abre a ficha.
- ⌖ mostra o viveiro todo.
- Funciona offline depois de abrir uma vez com internet.

## Fase 2 — Desenhar o chão ✅
- Botão **🗺 Chão**: o cabeçalho fica amarelo e os lotes ficam travados.
- **＋ Árvore, ＋ Trilha, ＋ Construção, ＋ Ponto** (torneira, caixa d'água, registro, poste).
- **No olho**: uma cruz vermelha fica parada e você arrasta o mapa por baixo dela.
- Tocar numa referência permite mudar nome, tamanho e lugar, ou apagar.
- Tudo fica guardado **no celular** (IndexedDB), inclusive onde você parou no mapa.
- O mapa não tem borda e os lotes de exemplo saíram.

## Fase 3 — Seus lotes no mapa ✅
- **☰ → Importar planilha** (.csv). Mostra um resumo antes. Importar de novo **atualiza pelo código** e não duplica.
- Os lotes sem lugar vão para a **📦 bandeja**. Escolha um, use a cruz vermelha **no olho** e toque **✓ Colocar aqui**. O app já passa para o próximo.
- Ou use **🧩 Pôr todos no mapa, alinhados** na bandeja: os lotes da esquerda ficam num bloco e os da direita em outro. Depois toque no lote e use **📍 Mudar de lugar**.
- Um lote sem quantidade aparece como **⚠ a medir**: contorno vermelho tracejado, com largura e comprimento no olho.
- A **ficha** tem a situação (✓ À venda / ⟳ Crescendo / ● Reservado), o ⚠ conferir, ✏️ Corrigir, ✓ Conferido e 📦 Tirar do mapa.
- **＋ Lote** cadastra um lote novo, com código N01, N02… e mais de uma embalagem se precisar.
- **☰ → Salvar backup** gera um arquivo .json para mandar no WhatsApp/Drive. **Restaurar backup** volta tudo.
- A planilha da folha 1 vem **dentro do app** (`js/planilha-inicial.js`). Na primeira vez que o app abre num aparelho, os 72 lotes já entram alinhados no mapa. Os backups não vão para o GitHub.

## Nuvem (Firebase) ✅
- **☰ → ☁️ Guardar na nuvem** liga a nuvem com a conta Google. Só essa conta pode gravar (as regras ficam no console do Firebase).
- Sem internet, tudo continua funcionando. As mudanças ficam na fila e sobem quando a rede voltar.
- No cabeçalho: ☁️✓ tudo salvo · ☁️⏳ esperando internet · ☁️⚠ deu erro.
- Aparelho novo ou limpo: **sempre recebe da nuvem**, nunca sobrescreve.
- Se um aparelho for substituir mais de 10 coisas de uma vez na nuvem, ele pergunta antes.
- Todo dia, antes do primeiro envio, a nuvem guarda uma **cópia de como estava** em `copias/AAAA-MM-DD`.
- Projeto Firebase: `viveiro-arvores-e-rios`. Depois, o site vitrine vai ler daqui.

## Pastas
| Pasta | O que tem |
|---|---|
| `js/mapa/` | **A peça do mapa** (`mapa.js` desenha e entende os dedos, `chao.js` edita o chão). Ela não sabe nada de estoque e depois é copiada pra Energisa |
| `js/app.js` | O app do estoque: modos, menu ☰, importar, cores e textos |
| `js/telas.js` | Ficha, bandeja, colocar no olho, lote novo/corrigir |
| `js/lotes.js` | Como é um lote, a leitura da planilha, embalagem → tamanho no mapa |
| `js/csv.js` | Lê arquivo .csv (com `;` ou `,`) |
| `js/backup.js` | Salvar e restaurar backup |
| `js/nuvem.js` | Firebase: login Google, sobe e desce os dados |
| `js/armazem.js` | Guarda e lê os dados no celular |
| `sw.js` | Guarda o app no celular pra abrir sem internet |

## Testar no PC
```powershell
py -m http.server 8766
```
Depois abra http://localhost:8766 no Chrome (F12 → ícone de celular para ver em tamanho de celular).

## Atualizou algum arquivo?
Aumente `VERSAO` em `sw.js` (ex.: `viveiro-v3` → `viveiro-v4`). Senão o celular continua com a versão antiga guardada.
