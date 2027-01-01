// História, fases e clima de cada lugar. Mudar o jogo começa por aqui.
// own: o que aparece na faixa livre (dá para pular ou deslizar); side: o que fecha as outras.
// fill: chance de fechar cada faixa, do começo ao fim; star: [parte da fase, estrelas de procurado].
const FASES = [
  { nome: 'Fuga do banho', lugar: 'Rua do Banho', placa: 'AVENIDA EM OBRAS', clima: 'vila', goal: 500, v: [12, 16], petiscos: 35, calm: 5,
    own: ['cone', 'barrier', 'hydrant', 'bar'], side: ['car', 'cone', 'barrier', 'hydrant', 'car'], fill: [.3, .6], on: 0, pol: 0, star: [[0, 1]],
    resumo: 'Saia do pet shop antes que a carrocinha feche a rua.',
    cena: [['fuga', 'A carrocinha já foi chamada. O homem grita alguma coisa lá atrás.'], ['rua', 'Melhor não parar para ouvir.']] },
  { nome: 'Poeira na pata', lugar: 'Avenida em Obras', placa: 'PONTE DA BAÍA', clima: 'obra', goal: 800, v: [14, 19], petiscos: 70, calm: 3,
    own: ['barrier', 'bar', 'bar', 'cone', 'barrier'], side: ['barrier', 'bar', 'cone', 'truck', 'car', 'hydrant'], fill: [.5, .78], on: 0, pol: 0, star: [[0, 1], [.35, 2]],
    resumo: 'Pule as muretas e passe por baixo das placas da obra.',
    cena: [['rua', 'A avenida está em obras. Tem mureta, placa e cone por todo lado.'], ['viatura', 'E um guarda acaba de ver um cachorro com uma toalha.']] },
  { nome: 'Sem freio', lugar: 'Ponte da Baía', placa: 'CENTRO', clima: 'ponte', goal: 1000, v: [16, 22], petiscos: 80, calm: 3,
    own: ['ramp', 'ramp', 'barrier', 'cone'], side: ['truck', 'truck', 'car', 'car'], fill: [.55, .85], on: .3, pol: 0, star: [[0, 2], [.5, 3]],
    resumo: 'Cuidado com os carros na contramão. Suba nas rampas.',
    cena: [['rua', 'Para chegar ao outro lado, só pela Ponte da Baía.'], ['fuga', 'Os caminhões não esperam ninguém. Mas alguns têm rampa.']] },
  { nome: 'Quase um banho', lugar: 'Centro', placa: 'RUA DO OSSO', clima: 'chuva', goal: 1250, v: [18, 24], petiscos: 110, calm: 3,
    own: ['cone', 'barrier', 'bar', 'hydrant', 'ramp'], side: ['car', 'truck', 'car', 'barrier', 'bar'], fill: [.6, .88], on: .16, pol: .26, star: [[0, 3], [.6, 4]],
    resumo: 'Fure os bloqueios da polícia debaixo de chuva.',
    cena: [['rosto', 'No Centro, o céu desabou. Para quem fugiu do banho, é muita falta de sorte.'], ['viatura', 'A polícia fechou as esquinas. Sempre sobra uma brecha.']] },
  { nome: 'Cheiro de casa', lugar: 'Rua do Osso', placa: '', clima: 'noite', goal: 1500, v: [20, 26.5], petiscos: 115, calm: 3,
    own: ['cone', 'barrier', 'bar', 'bar', 'hydrant', 'ramp'], side: ['car', 'car', 'truck', 'truck', 'barrier', 'bar', 'hydrant'], fill: [.65, .92], on: .2, pol: .2, star: [[0, 4], [.5, 5]],
    resumo: 'A última corrida. A luz da varanda está acesa.',
    cena: [['rosto', 'Anoiteceu. Ele já sente o cheiro de casa.'], ['heli', 'Agora tem até helicóptero.'], ['fuga', 'E aquele homem, que ainda não parou de gritar.']] }
];
const LIVRE = { nome: 'Corrida livre', clima: 'vila', goal: Infinity };
const ABERTURA = [
  ['rosto', 'Sábado. Dia de banho no Pet Shop do Zé.'],
  ['fuga', 'Ele esperou o Zé virar de costas, pegou a toalha e fugiu.'],
  ['rua', 'A casa dele fica do outro lado da cidade. Falta só atravessar tudo isso.']
];
const FINAL = [
  ['casa', 'Rua do Osso, número 12. A luz estava acesa.'],
  ['homem', 'O homem da carrocinha chegou logo depois, sem fôlego.'],
  ['palito', '“Você esqueceu isto”, ele disse. Era o palitinho.'],
  ['casa', 'Ele atravessou a cidade inteira para devolver. O banho ficou para amanhã.']
];
// sky: tinta sobre a foto do céu; env: força dos reflexos; glow: luz das janelas e placas; lamp: luz dos postes no chão.
const CLIMA = {
  vila: { sky: '#ffffff', fog: '#f0c9b2', near: 40, far: 185, sun: '#ffd0a0', si: 2.6, hemi: .4, fill: .55, env: 1, glow: 1, lamp: 0, wet: 0, exp: 1.05 },
  obra: { sky: '#ffdcae', fog: '#e3b583', near: 22, far: 150, sun: '#ffbf7a', si: 2.7, hemi: .42, fill: .5, env: .9, glow: .8, lamp: 0, wet: 0, exp: 1.05 },
  ponte: { sky: '#ffcdb0', fog: '#eea98c', near: 50, far: 200, sun: '#ff9c5c', si: 2.5, hemi: .36, fill: .6, env: 1, glow: 1, lamp: 0, wet: 0, exp: 1.05 },
  chuva: { sky: '#66707f', fog: '#68727f', near: 14, far: 125, sun: '#a9bcdc', si: .55, hemi: .75, fill: .5, env: .5, glow: 1.5, lamp: .3, wet: 1, exp: 1.05 },
  noite: { sky: '#26335f', fog: '#1a2344', near: 22, far: 150, sun: '#9db6ff', si: .8, hemi: .4, fill: .5, env: .2, glow: 1.7, lamp: .62, wet: 0, exp: 1.12 }
};
