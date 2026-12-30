import {realSlotsFor} from './real-catalog-core.js?v=3.49';

// Montajes de ejemplo, contados por lo que se quiere hacer con el PC. Todas sus
// piezas tenían oferta en tienda el 29-12-2026. El motor conserva
// los avisos de compatibilidad parcial, incluido el USB-C frontal.
// El build avisa con [ALERTA ejemplos] si alguna se queda sin oferta.
const slots = ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'];
const example = (key, name, use, spec, icon, ...ids) => ({
  key,
  name,
  use,
  spec,
  icon,
  build: Object.fromEntries(slots.map((slot, i) => [slot, ids[i]]))
});
export const exampleBuilds = [
  example(
    'empezar',
    'Empezar a jugar',
    'Fortnite, Valorant o CS2 en Full HD',
    'RX 7600 · 16 GB de RAM',
    'M7 7h10a5 5 0 0 1 4.9 6l-.7 3.3a2.4 2.4 0 0 1-4.2 1L15 15H9l-2 2.3a2.4 2.4 0 0 1-4.2-1L2.1 13A5 5 0 0 1 7 7zM8 9.5v3M6.5 11h3',
    'ryzen-5500',
    'gigabyte-rx7600-gaming-oc-8g',
    'gigabyte-b550m-k',
    'gskill-aegis-16-3200',
    'kingston-nv3-1tb',
    'mars-gaming-mpb650psi-black',
    'deepcool-cc360-argb-white',
    'coolermaster-hyper-212-3dhp-black'
  ),
  example(
    'pequeno',
    'Un PC pequeño',
    'Para el salón o una mesa con poco sitio',
    'RX 9060 XT 16 GB · 16 GB de RAM',
    'M5 11h14v9H5zM8 20v1m8-1v1M8.5 15.5h3m4 0h.01M12 3v5m-2.5-2.5L12 8l2.5-2.5',
    'ryzen-5600x',
    'gigabyte-rx9060xt-gaming-oc',
    'gigabyte-b550m-gaming-x-wifi6',
    'gskill-aegis-16-3200',
    'kingston-nv3-1tb',
    'mars-gaming-mpb650psi-black',
    'lianli-a3-matx-black',
    'arctic-freezer36-co'
  ),
  example(
    'directos',
    'Jugar y hacer directos',
    'Twitch o YouTube mientras juegas',
    'RTX 5060 Ti 16 GB · 32 GB de RAM',
    'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4m-3 0h6',
    'ryzen-5700x',
    'asus-dual-5060ti-o16g',
    'asrock-b550-phantom-gaming-4',
    'kingston-fury-32-3200',
    'kingston-nv3-1tb',
    'mars-gaming-mpb650psi-black',
    'bequiet-pure-base-501-dx-black',
    'arctic-freezer36-co'
  ),
  example(
    'am5',
    'Jugar en 1440p',
    'Juegos exigentes en un monitor 2K',
    'RX 9070 XT · 16 GB de RAM',
    'M3 5h18v11H3zM9 20h6m-3-4v4',
    'ryzen-7600x',
    'xfx-swift-rx9070xt-triple-fan',
    'msi-pro-b850m-p-wifi',
    'corsair-vengeance-grey-16-6000-cl36',
    'kingston-nv3-1tb',
    'gigabyte-ud850gm-pg5-v2',
    'bequiet-pure-base-501-dx-black',
    'bequiet-pure-rock-3-black'
  ),
  example(
    'crear',
    'Vídeo, foto y 3D',
    'Para crear contenido y también jugar',
    '12 núcleos · 32 GB de RAM · 2 TB',
    'M3 7h11v10H3zM14 11l7-4v10l-7-4M7 7V4m4 3V4',
    'ryzen-9900x',
    'asus-5070-dual-oc',
    'msi-b850-gaming-plus-wifi',
    'corsair-vengeance-grey-32-6000-cl38',
    'kingston-nv3-2tb',
    'mars-gaming-mpb850psi-black',
    'bequiet-pure-base-501-dx-black',
    'bequiet-pure-rock-3-black'
  ),
  example(
    '4k',
    'Jugar en 4K',
    'En la tele o en un monitor grande',
    'RTX 5070 Ti · 32 GB de RAM · 2 TB',
    'M2 4h20v13H2zM7 21h10M9.5 8v3h3M12.5 8v5M16 8v5m3-5-3 2.5 3 2.5',
    'ryzen-7800x3d',
    'pny-5070ti-triple-fan-oc',
    'msi-b850-gaming-plus-wifi',
    'corsair-vengeance-grey-32-6000-cl38',
    'kingston-nv3-2tb',
    'mars-gaming-mpb850psi-black',
    'bequiet-pure-base-501-dx-black',
    'bequiet-pure-rock-3-black'
  )
];
// El que se ve al entrar por primera vez.
export const coverExample = exampleBuilds.find(({key}) => key === 'am5').build;
export const exampleFor = chosen =>
  exampleBuilds.find(({build}) => realSlotsFor(chosen, build).every(slot => chosen[slot] === build[slot]));
