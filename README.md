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

## Pastas
| Pasta | O que tem |
|---|---|
| `js/mapa/` | **A peça do mapa** (`mapa.js` desenha e entende os dedos, `chao.js` edita o chão). Ela não sabe nada de estoque e depois é copiada pra Energisa |
| `js/app.js` | O app do estoque (modos, ficha do lote, cores, textos) |
| `js/armazem.js` | Guarda e lê os dados no celular |
| `js/embalagens.js` | Litros → tamanho do pote no mapa |
| `sw.js` | Guarda o app no celular pra abrir sem internet |

## Testar no PC
```powershell
py -m http.server 8766
```
Depois abra http://localhost:8766 no Chrome (F12 → ícone de celular para ver em tamanho de celular).

## Atualizou algum arquivo?
Aumente `VERSAO` em `sw.js` (ex.: `viveiro-v2`). Senão o celular continua com a versão antiga guardada.
