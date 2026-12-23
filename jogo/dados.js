// Regras e conteúdo do jogo: formas, efeitos, mundos, melhorias, missões
window.Dados = (() => {
// A FORMA do golpe vem do herói; o EFEITO vem do golpe absorvido
const FORMAS = {
  brasa: { nome: 'Corte', txt: 'Corte largo à frente, bom contra grupos.', alcance: 1.5, dano: 15, vel: 4.3 },
  vulto: { nome: 'Investida', fem: 1, txt: 'Atravessa os inimigos e sai do outro lado.', alcance: 2.6, dano: 14, vel: 4.8 },
  aurora: { nome: 'Muralha', fem: 1, txt: 'Onda de luz que empurra para fora da arena.', alcance: 2.7, dano: 12, vel: 4 },
  lumi: { nome: 'Orbe', txt: 'Magia que persegue o alvo.', alcance: 5, dano: 14, vel: 4.1 },
  iris: { nome: 'Flecha', fem: 1, txt: 'Tiro rápido que atravessa todos na linha.', alcance: 6, dano: 13, vel: 4.4 },
  bigorna: { nome: 'Martelada', fem: 1, txt: 'Tremor que acerta tudo em volta.', alcance: 1.7, dano: 19, vel: 3.8 },
  mare: { nome: 'Estocada', fem: 1, txt: 'Golpe reto e comprido, alcança de longe.', alcance: 2.9, dano: 17, vel: 4.3 },
  trovao: { nome: 'Salto', txt: 'Pula sobre o alvo e esmaga onde cair.', alcance: 3.4, dano: 21, vel: 3.8 },
  xodo: { nome: 'Batida', fem: 1, txt: 'Cone de som que acerta e atordoa um instante.', alcance: 3, dano: 12, vel: 4.2 },
  geada: { nome: 'Bumerangue', txt: 'Vai, volta e acerta duas vezes.', alcance: 4.2, dano: 10, vel: 4.5 },
  uivo: { nome: 'Garras', fem: 1, pl: 1, txt: 'Três arranhões seguidos, de perto.', alcance: 1.3, dano: 8, vel: 4.9 },
  frasco: { nome: 'Poção', fem: 1, txt: 'Arremesso em arco que explode no chão.', alcance: 4.6, dano: 18, vel: 4 }
};
const EFEITOS = {
  brasa: { el: 'Fogo', m: 'flamejante', f: 'flamejante', cor: '#ff7a2e', txt: 'queima e deixa fogo no chão' },
  vulto: { el: 'Sombra', m: 'sombrio', f: 'sombria', cor: '#a94dff', txt: 'rouba vida e golpeia duas vezes' },
  aurora: { el: 'Luz', m: 'radiante', f: 'radiante', cor: '#ffe07a', txt: 'atordoa e cria um escudo' },
  lumi: { el: 'Estrela', m: 'estelar', f: 'estelar', cor: '#ff6fe0', txt: 'solta três estrelas teleguiadas' },
  iris: { el: 'Vento', m: 'veloz', f: 'veloz', cor: '#4fe3a8', txt: 'vai longe e arremessa o alvo' },
  bigorna: { el: 'Terra', m: 'sísmico', f: 'sísmica', cor: '#ffb43a', txt: 'causa um terremoto no impacto' },
  mare: { el: 'Água', m: 'aquático', f: 'aquática', cor: '#3fa9ff', txt: 'abre um redemoinho que puxa todos' },
  trovao: { el: 'Raio', m: 'elétrico', f: 'elétrica', cor: '#fff04a', txt: 'o raio salta entre os inimigos' },
  xodo: { el: 'Coração', m: 'encantador', f: 'encantadora', cor: '#ff5c8a', txt: 'o inimigo passa a lutar por você' },
  geada: { el: 'Gelo', m: 'congelante', f: 'congelante', cor: '#9be8ff', txt: 'congela o alvo' },
  uivo: { el: 'Fera', m: 'selvagem', f: 'selvagem', cor: '#ff5a3a', txt: 'dano dobrado em quem está ferido' },
  frasco: { el: 'Veneno', m: 'tóxico', f: 'tóxica', cor: '#9fe83a', txt: 'deixa uma nuvem de veneno' }
};
const nomeFusao = (a, l) => { const F = FORMAS[a]; return F.nome + ' ' + [].concat(l).map(b => EFEITOS[b][F.fem ? 'f' : 'm'] + (F.pl ? 's' : '')).join(' e '); };
const SUPREMAS = { brasa: 'Ciclone de fogo', vulto: 'Mil sombras', aurora: 'Amanhecer', lumi: 'Chuva de estrelas', iris: 'Tempestade de flechas', bigorna: 'Fim do mundo', mare: 'Tsunami', trovao: 'Ira do trovão', xodo: 'Show final', geada: 'Era do gelo', uivo: 'Noite de caça', frasco: 'Receita proibida' };

// criat: criaturas; elems: elementos delas; her: rivais que aparecem; perigo: o que o cenário faz
const MUNDOS = [
  { nome: 'Ilhas do Céu', txt: 'Os golpes do mundo estão se misturando. Você é o único que consegue segurar essa bagunça.', dica: 'O vento empurra todo mundo para um lado.', criat: ['geleia', 'morcego'], elems: ['mare', 'iris'], her: ['tufo', 'escudeiro', 'robin', 'fada'], perigo: 'vento', esp: 'moedas',
    chefe: { c: 'geleia', cor: '#4fe3a8', el: 'mare', nome: 'Rei Geleia', golpes: ['trovao', 'bigorna', 'aurora'], lacaio: 'geleia', tam: 2.6 }, fim: 'O Rei Geleia derreteu de vergonha. Mas a mistura veio da floresta.', premio: 'cavalo', som: { r: [110, 110, 87.3, 98], bpm: 0.13, o: 'square' } },
  { nome: 'Mata Encantada', txt: 'De noite, a mata acorda. Saci, Iara e Curupira protegem o lugar e não gostam de visita.', dica: 'Cogumelos soltam veneno no chão.', criat: ['cogumelo', 'espirito'], elems: ['frasco', 'lumi'], her: ['saci', 'iara', 'curupira', 'cuca'], perigo: 'veneno', esp: 'resistir',
    chefe: { c: 'cogumelo', cor: '#8fd12a', el: 'frasco', nome: 'Barão Cogu', golpes: ['frasco', 'bigorna', 'lumi'], lacaio: 'cogumelo', tam: 2.5 }, fim: 'O Barão contou o segredo: alguém quebrou um espelho muito antigo.', premio: 'saci', som: { r: [98, 116.5, 87.3, 73.4], bpm: 0.15, o: 'triangle' } },
  { nome: 'Boca do Vulcão', txt: 'Um caco do espelho caiu na lava, e agora até as pedras querem briga.', dica: 'Jatos de lava saem do chão. Dá para absorver!', criat: ['golem', 'morcego'], elems: ['brasa', 'bigorna'], her: ['tata', 'ninjaf', 'lampiao', 'diabo'], perigo: 'lava', esp: 'sumo',
    chefe: { c: 'golem', cor: '#ff6a2b', el: 'brasa', nome: 'Magmão', golpes: ['bigorna', 'trovao', 'brasa'], lacaio: 'golem', tam: 2.4 }, fim: 'Magmão virou pedra fria. O próximo caco congelou o norte inteiro.', premio: 'tata', som: { r: [82.4, 82.4, 98, 77.8], bpm: 0.115, o: 'sawtooth' } },
  { nome: 'Geleira Azul', txt: 'O frio é tanto que até o eco escorrega.', dica: 'O chão escorrega e caem pontas de gelo.', criat: ['espirito', 'geleia'], elems: ['geada', 'mare'], her: ['neve', 'picole', 'geada', 'concha'], perigo: 'gelo', esp: 'moedas',
    chefe: { c: 'dragao', cor: '#6fb8f0', el: 'geada', nome: 'Friagem', golpes: ['xodo', 'aurora', 'geada'], lacaio: 'espirito', tam: 2.3 }, fim: 'Friagem só queria um cobertor. Falta o caco que acendeu a cidade.', premio: 'neve', som: { r: [130.8, 98, 110, 87.3], bpm: 0.14, o: 'sine' } },
  { nome: 'Cidade Elétrica', txt: 'Mil letreiros, zero silêncio. O caco virou energia para a festa sem fim.', dica: 'Faixas de choque cruzam a pista.', criat: ['morcego', 'golem', 'dragao'], elems: ['trovao', 'xodo'], her: ['bass', 'glitch', 'miau', 'astro'], perigo: 'choque', esp: 'resistir',
    chefe: { h: 'trovao', el: 'trovao', nome: 'Trovão', golpes: ['trovao', 'brasa', 'iris'], lacaio: 'morcego', tam: 2 }, fim: 'A cidade dormiu pela primeira vez. Todos os cacos apontam para o mesmo rosto: o seu.', premio: 'astro', som: { r: [87.3, 103.8, 116.5, 130.8], bpm: 0.108, o: 'sawtooth' } },
  { nome: 'Reino do Espelho', txt: 'Aqui mora quem quebrou o espelho. Ele conhece todos os seus golpes.', dica: 'Um feixe de luz gira no centro.', criat: ['espirito', 'dragao', 'golem'], elems: ['vulto', 'aurora'], her: ['vampiro', 'anja', 'magico', 'hana'], perigo: 'feixe', esp: 'sumo',
    chefe: { espelho: 1, el: null, nome: 'Seu reflexo', golpes: null, lacaio: 'espirito', tam: 1.9 }, fim: 'O reflexo sorriu e voltou para o espelho. O mundo está inteiro de novo, e as fusões agora são suas.', premio: 'hana', som: { r: [73.4, 87.3, 110, 98], bpm: 0.12, o: 'square' } }
];
const TIPOS = { ondas: 'Batalha', duelo: 'Duelo de rivais', moedas: 'Chuva de moedas', resistir: 'Resistência', sumo: 'Sumô', chefe: 'Chefe' };
const tipoFase = (m, k) => ['ondas', 'ondas', MUNDOS[m].esp, 'duelo', 'chefe'][k];
// Lista de ondas de cada fase da aventura
const ondasFase = (m, k) => { const M = MUNDOS[m], c = i => ({ c: M.criat[i % M.criat.length], el: M.elems[i % 2] }), h = i => ({ h: M.her[i % 4] });
  if (k === 0) return [[c(0), c(0)], [c(0), c(1), c(0)], [c(1), c(1), c(2)], [{ ...c(0), elite: 1 }, c(1), c(0)]]; if (k === 1) return [[c(1), c(0), c(1)], [h(0), c(0)], [h(1), c(1), c(2)], [h(2), h(0)]];
  if (k === 3) return [[h(0), h(1)], [h(2), c(0), c(1)], [{ ...h(3), elite: 1 }]]; return [[{ chefe: m }]]; };

const MELHORIAS = [
  ['vida', 'Coração de pedra', '+30 de vida máxima e cura completa'], ['carga', 'Mão cheia', 'Cada absorção rende mais 2 golpes fundidos'], ['janela', 'Reflexo de gato', 'Absorver dura mais e recarrega antes'],
  ['pes', 'Pés de vento', 'Você anda 15% mais rápido'], ['forca', 'Braço forte', '+20% de dano em todos os golpes'], ['cura', 'Fome de golpe', 'Absorver também cura 12 de vida'],
  ['eco', 'Eco', '25% de chance de o golpe se repetir'], ['empurra', 'Mola', 'Seus golpes empurram 50% mais'], ['espinho', 'Espinhos', 'Quem encosta em você enquanto absorve leva 15 de dano'],
  ['super', 'Sangue quente', 'A Suprema enche 40% mais rápido'], ['ima', 'Ímã', 'Moedas e corações vêm até você e valem mais'], ['vamp', 'Mordida', 'Recupera 8% do dano causado'],
  ['tam', 'Golpe gigante', 'Alcance 20% maior'], ['fenix', 'Fênix', 'Volta uma vez com metade da vida'], ['amigo', 'Laço forte', 'Seu parceiro causa o dobro de dano'], ['critico', 'Olho de águia', '20% de chance de dano dobrado']
];
const MODOS = [
  { id: 'torre', nome: 'Torre sem fim', txt: 'Ondas cada vez piores. Até que andar você chega?', un: 'andar' },
  { id: 'bagunca', nome: 'Bagunça', txt: 'Seis chibis, todos contra todos. O último em pé vence.', un: 'eliminações' },
  { id: 'torneio', nome: 'Torneio', txt: 'Quatro duelos seguidos contra rivais sorteados.', un: 'duelos vencidos' },
  { id: 'sumo', nome: 'Sumô', txt: 'Ninguém morre de dano: só vale jogar para fora.', un: 'empurrados' },
  { id: 'moedas', nome: 'Chuva de moedas', txt: 'Um minuto para pegar tudo o que cair do céu.', un: 'moedas' },
  { id: 'resistir', nome: 'Resistência', txt: 'Desvie e absorva o que o cenário jogar em você.', un: 'segundos' },
  { id: 'chefes', nome: 'Fila de chefes', txt: 'Todos os chefes, um atrás do outro, com a mesma vida.', un: 'chefes', trava: 3 },
  { id: 'diario', nome: 'Desafio do dia', txt: 'Herói e regras sorteados, iguais para todo mundo hoje.', un: 'pontos' }
];
const REGRAS = [['gigante', 'Inimigos gigantes'], ['rapido', 'Tudo mais rápido'], ['lua', 'Gravidade da lua: empurrões dobrados'], ['gelo', 'Chão de gelo'], ['vidro', 'Todos causam o dobro de dano'], ['cheia', 'Você começa com a Suprema cheia']];
const DIARIAS = [['abs', 15, 'Absorva 15 golpes'], ['mortos', 30, 'Derrote 30 inimigos'], ['foras', 6, 'Jogue 6 inimigos para fora'], ['supremas', 4, 'Use 4 Supremas'], ['vitorias', 3, 'Vença 3 partidas'], ['duplas', 3, 'Faça 3 fusões duplas'], ['pegas', 60, 'Pegue 60 moedas na arena'], ['encantos', 3, 'Encante 3 inimigos'], ['esquivas', 5, 'Faça 5 esquivas perfeitas'], ['quebrados', 10, 'Quebre 10 caixas']];
const CONQUISTAS = [['abs', 1, 'Primeira mordida', 'Absorva um golpe', 30], ['abs', 200, 'Esponja', 'Absorva 200 golpes', 300], ['mortos', 50, 'Aquecimento', 'Derrote 50 inimigos', 80], ['mortos', 500, 'Lenda da arena', 'Derrote 500 inimigos', 500], ['foras', 25, 'Tchau!', 'Jogue 25 inimigos para fora', 150], ['duplas', 1, 'Dois em um', 'Faça uma fusão dupla', 80], ['duplas', 30, 'Cozinheiro', 'Faça 30 fusões duplas', 300], ['supremas', 20, 'Estrela do show', 'Use 20 Supremas', 200], ['album', 30, 'Colecionador', 'Descubra 30 fusões', 200], ['album', 132, 'Álbum completo', 'Descubra as 132 fusões', 1500], ['herois', 15, 'Turma grande', 'Tenha 15 heróis', 200], ['herois', 48, 'Família inteira', 'Tenha os 48 heróis', 1500], ['estrelas', 45, 'Céu estrelado', 'Junte 45 estrelas', 300], ['estrelas', 90, 'Perfeição', 'Junte as 90 estrelas', 1500], ['torre', 10, 'Alpinista', 'Chegue ao andar 10 da Torre', 200], ['torre', 25, 'Acima das nuvens', 'Chegue ao andar 25 da Torre', 800], ['esquivas', 50, 'Intocável', 'Faça 50 esquivas perfeitas', 300], ['provas', 6, 'Aprendiz', 'Vença 6 provas', 150], ['provas', 24, 'Mestre das provas', 'Vença as 24 provas', 800], ['ouros', 24, 'Tudo dourado', 'Ouro nas 24 provas', 2000], ['pes', 5, 'Sem medo', 'Vença 5 fases no Pesadelo', 300], ['pes', 30, 'Pesadelo dos pesadelos', 'Vença as 30 fases no Pesadelo', 2500], ['forjas', 1, 'Criador', 'Crie um herói na Forja', 60], ['combo', 40, 'Sem respirar', 'Faça um combo de 40', 250]];
// Poderes especiais que alguns inimigos ganham
const PODERES = {
  blindado: { nome: 'Blindado', cor: '#c9d6ff', txt: 'só o 3º golpe do combo ou uma fusão quebra o escudo' },
  explosivo: { nome: 'Explosivo', cor: '#ff7a2e', txt: 'explode quando cai, saia de perto' },
  veloz: { nome: 'Veloz', cor: '#4fe3a8', txt: 'corre e ataca muito mais' },
  vampiro: { nome: 'Vampiro', cor: '#ff3f6a', txt: 'recupera vida quando acerta você' },
  divide: { nome: 'Divisível', cor: '#ff6fe0', txt: 'vira dois quando cai' },
  fantasma: { nome: 'Fantasma', cor: '#b8a8ff', txt: 'fica invisível até atacar' }
};
// Provas: herói e nível iguais para todos; a medalha depende do tempo em segundos [ouro, prata]
const c = (t, el, x) => ({ c: t, el, ...x }), h = (id, x) => ({ h: id, ...x }), P = (id, nome, txt, heroi, m, t, ondas, x = {}) => ({ id, nome, txt, heroi, m, t, ondas, ...x });
const PROVAS = [
  P('p1', 'Primeiro combo', 'Todos blindados: feche o combo de três ou use fusão.', 'brasa', 0, [11, 18], [[c('geleia', 'mare', { pod: 'blindado' }), c('geleia', 'iris', { pod: 'blindado' })], [c('golem', 'bigorna', { pod: 'blindado' }), c('geleia', 'mare', { pod: 'blindado' })]]),
  P('p2', 'Só com fusão', 'Golpe sem fusão não machuca. Absorva para vencer.', 'aurora', 0, [10, 17], [[c('geleia', 'mare'), c('espirito', 'lumi')], [c('golem', 'bigorna'), c('morcego', 'vulto')]], { soFusao: 1, nivel: 3 }),
  P('p3', 'Pavio curto', 'Seu ataque só empurra. Use os barris.', 'uivo', 2, [15, 26], [[c('geleia', 'brasa'), c('geleia', 'brasa')], [c('golem', 'bigorna'), c('morcego', 'brasa')]], { soObj: 1, barris: 1 }),
  P('p4', 'Vela acesa', 'Sua vida derrete. Cada inimigo derrotado devolve um pouco.', 'vulto', 1, [16, 26], [[c('cogumelo', 'frasco'), c('espirito', 'lumi')], [c('cogumelo', 'frasco'), c('cogumelo', 'frasco'), c('espirito', 'lumi')], [h('fada'), c('cogumelo', 'frasco')]], { derrete: 4 }),
  P('p5', 'No escuro', 'Você só enxerga o que está perto.', 'lumi', 1, [10, 16], [[c('morcego', 'vulto'), c('morcego', 'vulto')], [c('espirito', 'vulto', { pod: 'fantasma' }), c('morcego', 'vulto'), c('morcego', 'vulto')]], { escuro: 1 }),
  P('p6', 'Pires', 'A arena tem metade do tamanho. Não caia.', 'bigorna', 0, [8, 14], [[h('tufo'), h('escudeiro')], [h('robin'), h('fada'), c('geleia', 'iris')]], { raio: 3.7 }),
  P('p7', 'Um toque', 'Você tem 1 de vida. Um golpe e acabou.', 'iris', 0, [12, 22], [[c('geleia', 'mare')], [c('geleia', 'iris'), c('geleia', 'mare')], [c('morcego', 'iris'), c('geleia', 'mare')]], { vida: 1, hpM: 1 }),
  P('p8', 'Mundo ao contrário', 'Seus controles estão invertidos.', 'mare', 5, [11, 18], [[c('espirito', 'aurora'), c('golem', 'vulto')], [h('magico'), c('espirito', 'vulto')]], { inverso: 1 }),
  P('p9', 'Sem escudo', 'Hoje não dá para absorver. Só esquivar.', 'geada', 3, [13, 21], [[c('espirito', 'geada'), c('geleia', 'mare')], [h('picole'), h('neve')]], { semAbs: 1 }),
  P('p10', 'Rei em dobro', 'Dois Reis Geleia de uma vez.', 'trovao', 0, [20, 32], [[{ chefe: 0 }, { chefe: 0 }]], { nivel: 0, hpChefe: 0.5 }),
  P('p11', 'Praga', 'Eles se dividem. Depois se dividem de novo.', 'xodo', 1, [14, 23], [[c('geleia', 'frasco', { pod: 'divide' }), c('geleia', 'frasco', { pod: 'divide' })], [c('cogumelo', 'frasco', { pod: 'divide' }), c('golem', 'bigorna', { pod: 'divide' })]], {}),
  P('p12', 'Boliche de gelo', 'Seu ataque só empurra. Atropele todos com os blocos.', 'mare', 3, [20, 40], [[c('geleia', 'geada'), c('geleia', 'geada'), c('geleia', 'geada')], [c('espirito', 'geada'), c('golem', 'geada')]], { soObj: 1, blocos: 1 }),
  P('p13', 'Campo minado', 'Todos explodem ao cair.', 'frasco', 2, [17, 27], [[c('golem', 'brasa', { pod: 'explosivo' }), c('morcego', 'brasa', { pod: 'explosivo' })], [h('ninjaf', { pod: 'explosivo' }), c('golem', 'bigorna', { pod: 'explosivo' }), c('morcego', 'brasa', { pod: 'explosivo' })]]),
  P('p14', 'Baile de vampiros', 'Quem acerta você se cura.', 'aurora', 5, [10, 17], [[h('vampiro', { pod: 'vampiro' }), c('morcego', 'vulto', { pod: 'vampiro' })], [h('diabo', { pod: 'vampiro' }), h('sombra', { pod: 'vampiro' })]]),
  P('p15', 'Cozinha rápida', 'Vida derretendo e golpe só com fusão.', 'brasa', 2, [15, 24], [[c('golem', 'bigorna'), c('morcego', 'vulto')], [h('chef'), c('golem', 'bigorna')]], { derrete: 2.5, soFusao: 1 }),
  P('p16', 'Escuridão fria', 'No escuro, no gelo e com pontas caindo.', 'uivo', 3, [14, 24], [[c('espirito', 'geada'), h('geada')], [h('neve'), c('espirito', 'mare', { pod: 'fantasma' })]], { escuro: 1 }),
  P('p17', 'Quarteto', 'Quatro rivais ao mesmo tempo.', 'bigorna', 4, [12, 19], [[h('bass'), h('glitch'), h('miau'), h('astro')]], {}),
  P('p18', 'Cogu e Magmão', 'Dois chefes que não combinam.', 'geada', 2, [18, 30], [[{ chefe: 1 }, { chefe: 2 }]], { nivel: 4, hpChefe: 0.5 }),
  P('p19', 'Desfile de poderes', 'Um inimigo de cada tipo especial.', 'trovao', 5, [32, 50], [[c('geleia', 'mare', { pod: 'divide' }), c('golem', 'bigorna', { pod: 'blindado' })], [c('morcego', 'vulto', { pod: 'veloz' }), c('espirito', 'lumi', { pod: 'fantasma' })], [h('vampiro', { pod: 'vampiro' }), c('dragao', 'brasa', { pod: 'explosivo' })]]),
  P('p20', 'Intocável', '1 de vida, contra rivais de verdade.', 'vulto', 4, [24, 40], [[h('miau')], [h('glitch')], [h('bass')]], { vida: 1 }),
  P('p21', 'Sem nada', 'Sem absorver e sem esquivar. Só pernas e pontaria.', 'iris', 1, [13, 21], [[h('saci'), c('cogumelo', 'frasco')], [h('curupira'), h('iara')]], { semAbs: 1, semEsq: 1 }),
  P('p22', 'Pires com barris', 'Arena minúscula, ataque que só empurra.', 'aurora', 2, [14, 24], [[h('tata'), h('ninjaf')], [h('diabo'), h('lampiao')]], { raio: 4, soObj: 1, barris: 1 }),
  P('p23', 'Tempestade', 'Trovão e Friagem juntos.', 'xodo', 4, [55, 80], [[{ chefe: 4 }, { chefe: 3 }]], { nivel: 8, hpChefe: 0.45 }),
  P('p24', 'Lenda', 'Três chefes seguidos. Sua vida não volta.', 'brasa', 5, [110, 160], [[{ chefe: 2 }], [{ chefe: 4 }], [{ chefe: 5 }]], { nivel: 4, hpChefe: 0.36, semCura: 1 })
];
return { PODERES, PROVAS, FORMAS, EFEITOS, SUPREMAS, nomeFusao, MUNDOS, TIPOS, tipoFase, ondasFase, MELHORIAS, MODOS, REGRAS, DIARIAS, CONQUISTAS };
})();
