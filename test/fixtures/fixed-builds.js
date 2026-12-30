// Montajes fijos para las pruebas. Los ejemplos de la web (public/example-builds.js)
// cambian según lo que haya en tienda; estos no, así que las pruebas pueden contar
// con sus medidas, sus conectores y sus fichas diferidas.
import {readFileSync} from 'node:fs';
import {realStarter} from '../../public/real-catalog-core.js?v=3.49';

export const fixedBuilds={
  am5:{...realStarter,board:'msi-pro-b850m-p-wifi',ram:'corsair-vengeance-grey-32-6000-cl38',case:'bequiet-pure-base-501-dx-black',cooler:'bequiet-pure-rock-3-black'},
  am4:{...realStarter,cpu:'ryzen-5600',gpu:'asus-5060-dual-oc',board:'msi-b550m-pro-vdh-wifi',ram:'kingston-fury-16-3200',psu:'corsair-rm650e-2025',case:'coolermaster-q300l'},
  '4k':{...realStarter,cpu:'ryzen-9700x',gpu:'msi-5080-gaming-trio-oc',board:'msi-mag-x870-tomahawk-wifi',ssd:'samsung-990-pro-2tb',psu:'corsair-rm850e-2025',case:'fractal-north-xl-black-tg',cooler:'bequiet-dark-rock-pro-5'},
  sff:{...realStarter,board:'msi-mpg-b650i-edge-wifi',psu:'corsair-sf750-atx31',case:'coolermaster-nr200-black',cooler:'noctua-nh-u9s-chromax-black'}
};
// La portada que dan por hecha las pruebas de la primera visita. La publicada cambia con
// las ofertas: estas pruebas la sustituyen con Object.assign(coverExample,testCover).
export const testCover={cpu:'ryzen-9700x',gpu:'asus-5070-dual-oc',board:'msi-pro-b850m-p-wifi',ram:'corsair-vengeance-grey-32-6000-cl38',ssd:'samsung-990-pro-1tb',psu:'corsair-rm750e-2025',case:'bequiet-pure-base-501-dx-black',cooler:'bequiet-pure-rock-3-black'};
const examples=[
  ['am4','Gaming 1080p · AM4','Para 1080p','RTX 5060 · 16 GB DDR4'],
  ['am5','Gaming 1440p · AM5','Para 1440p','RTX 5070 · 32 GB DDR5'],
  ['4k','Gaming 4K · AM5','Para 4K','RTX 5080 · 32 GB DDR5'],
  ['sff','Compacto · Mini-ITX','Para poco sitio','RTX 5070 · 32 GB DDR5']
].map(([key,name,use,spec])=>({key,name,use,spec,icon:'M7 4h10v16H7z',build:fixedBuilds[key]}));

// El módulo de ejemplos con estos montajes en lugar de los publicados, para el navegador.
export function fixedExamplesModule(){
  const source=readFileSync(new URL('../../public/example-builds.js',import.meta.url),'utf8');
  const tail=source.indexOf('// El que se ve al entrar');
  if(tail<0)throw Error('example-builds.js ha cambiado de forma');
  return source.slice(0,source.indexOf('\n')+1)+'export const exampleBuilds='+JSON.stringify(examples)+';\n'+source.slice(tail);
}
