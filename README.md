# Viveiro do Pai (estoque-pai)

App de celular (PWA) que funciona sem internet. O coração dele é o **mapa do viveiro em escala real**.

## Fase 1 — Ver o mapa ✅
- Mapa com os lotes de exemplo (o grupo de cima copia o rascunho à mão).
- Um dedo anda, dois dedos dão zoom, e tocar no lote abre a ficha.
- ⌖ mostra o viveiro todo.
- Funciona offline depois de abrir uma vez com internet.

## Pastas
| Pasta | O que tem |
|---|---|
| `js/mapa/` | **A peça do mapa**, que não sabe nada de estoque e depois é copiada pra Energisa |
| `js/app.js` | O app do estoque (ficha do lote, cores, textos) |
| `js/dados-exemplo.js` | Lotes e marcos de exemplo (somem na Fase 3) |
| `sw.js` | Guarda o app no celular pra abrir sem internet |

## Testar no PC
```powershell
py -m http.server 8766
```
Depois abra http://localhost:8766 no Chrome (F12 → ícone de celular para ver em tamanho de celular).

## Atualizou algum arquivo?
Aumente `VERSAO` em `sw.js` (ex.: `viveiro-v2`). Senão o celular continua com a versão antiga guardada.
