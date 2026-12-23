# Chibi Arena

Jogo de luta em arena 3D, feito em three.js, com heróis chibi montados por código (sem modelos prontos).

**A ideia:** você absorve o golpe do inimigo na hora certa e ele se funde com o seu. A forma do golpe vem do herói e o efeito vem do que foi absorvido: 12 formas × 11 elementos = 132 fusões, mais as duplas.

## O que tem

- 48 heróis, e uma Forja para montar outros (até 8 salvos) escolhendo golpe, elemento, cabelo, chapéu, roupa e cores
- Aventura com 6 mundos, 30 fases e 6 chefes; cada mundo tem seu perigo (vento, veneno, lava, gelo, choque, feixe)
- 8 modos extras: Torre sem fim, Bagunça, Torneio, Sumô, Chuva de moedas, Resistência, Fila de chefes e Desafio do dia
- 12 Supremas, 16 melhorias de partida, parceiro que luta junto, baús, níveis, missões do dia e conquistas
- Combo de três golpes, esquiva com câmera lenta e objetos para usar na luta: caixas, barris, blocos de gelo, molas e portais
- 24 provas com herói e regra fixos, valendo bronze, prata ou ouro
- Pesadelo: as 30 fases com inimigos mais fortes e poderes especiais (blindado, explosivo, veloz, vampiro, divisível, fantasma)
- Teclado e mouse ou toque

## Como abrir

Abra `index.html` no navegador (a biblioteca three.js vem da internet). Não precisa instalar nada.

## Pastas

| Caminho | O que é |
| --- | --- |
| `arena.js` | motor de luta: golpes, fusões, inimigos, chefes, câmera e som |
| `jogo/dados.js` | regras e conteúdo: mundos, efeitos, melhorias, missões |
| `jogo/mundo.js` | cena, luz e os seis cenários |
| `jogo/criaturas.js` | geleia, morcego, cogumelo, golem, espírito e dragão |
| `jogo/telas.js` | menus, progresso, Forja e modos |
| `herois/herois.js` | corpo, rosto e animação dos heróis, e os 6 primeiros |
| `herois/novos.js` | mais 6 heróis feitos à mão |
| `herois/colecao.js` | peças e outros 36 heróis montados com elas |
| `herois/index.html` | vitrine dos 6 primeiros heróis |
| `prototipos/` | primeiras tentativas, guardadas |

Para criar um herói novo, acrescente uma linha em `LISTA` no arquivo `herois/colecao.js`. O retrato dele em `herois/retratos.webp` precisa ser gerado de novo com `Jogo.fotografar(id, 150, 178)`.
