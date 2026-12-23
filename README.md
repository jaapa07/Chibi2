# Chibi2

- `herois/`: seis heróis chibi em 3D, feitos só de código (three.js), com esqueleto, expressões e animações de parado, correr, atacar e comemorar. Abra `herois/index.html` para ver a vitrine (precisa de internet para carregar o three.js).
- `prototipos/chibis-na-mesa/`: primeiro protótipo de jogo.

## Usar um herói no jogo

```js
const heroi = Herois.criar('brasa'); // brasa, vulto, aurora, lumi, iris, bigorna
cena.add(heroi.raiz);
heroi.efeito = (h, nome) => {};      // chamado no instante do golpe
heroi.tocar('ataque');               // parado, correr, ataque, vitoria
heroi.atualizar(dt);                 // a cada quadro
```
