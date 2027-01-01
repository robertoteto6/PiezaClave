// Alias documentales de un mismo título. No fusionar benchmarks de juegos o
// expansiones distintos por semejanza aproximada.
const sameGame = {
  'Alan Wake II': 'Alan Wake 2',
  'Kingdom Come: Deliverance II': 'Kingdom Come: Deliverance 2',
  'Indiana Jones and the Great Circle': 'Indiana Jones y el Gran Círculo',
  'Warhammer 40k: Space Marine 2': 'Warhammer 40,000: Space Marine 2',
  'S.T.A.L.K.E.R. 2: Heart of Chornobyl': 'Stalker 2: Heart of Chornobyl',
  "Senua's Saga: Hellblade II": 'Senua’s Saga: Hellblade II'
};
export const benchmarkTitle = name => sameGame[name] ?? name;
