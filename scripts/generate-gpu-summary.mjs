// Resume las pruebas de rendimiento por gráfica en public/gpu-summary-data.js
// para enseñarlas en la portada sin descargar gaming-data.js. Uso: npm run gpu:summary
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {bestTest,games,gameTitles,gpuModels,gpuEntryFor,qualityLabel,qualityForModel} from '../public/gaming.js';
import {gpuRatio} from '../public/performance-compare.js';

const resolutions=['4K','1440p','1080p'];
// Juegos conocidos, en el orden en que se enseñan.
const known=['Fortnite','Counter-Strike 2','Battlefield 6','Cyberpunk 2077','Call of Duty: Black Ops 7','Call of Duty: Black Ops 6',
  'Marvel Rivals','Valorant','Hogwarts Legacy','Forza Horizon 5','Alan Wake 2'];
const fpsIn=(test,model)=>test?.rows.find(([name])=>name===model)?.[1];

// Resolución más alta en la que alcanza 60 FPS de media en al menos la mitad de
// los juegos medidos. Con menos de ocho juegos no se afirma nada.
function levelOf(model){
  return resolutions.find(resolution=>{
    const fps=[...gameTitles.values()].map(names=>fpsIn(bestTest(names,resolution,true),model)).filter(Number.isFinite);
    return fps.length>=8&&fps.filter(value=>value>=60).length*2>=fps.length;
  })??null;
}
export function gpuSummary(){
  return gpuModels().map(model=>{
    const {id,refVram}=gpuEntryFor(model), level=levelOf(model);
    const sample=resolution=>known.flatMap(title=>{
      const test=bestTest(gameTitles.get(title),resolution), fps=fpsIn(test,model);
      return fps?[[title,Math.round(fps),qualityLabel(qualityForModel(test.game.profiles[test.profile][1],model))]]:[];
    }).slice(0,3);
    // Sin nivel, la resolución más baja con al menos dos juegos conocidos.
    const resolution=level??[...resolutions].reverse().find(value=>sample(value).length>1)??null;
    const games=resolution?sample(resolution):[];
    return [model,id,refVram,level,games.length>1?resolution:null,games.length>1?games:[]];
  });
}
// Rendimiento de cada gráfica frente a las anteriores de la lista, en milésimas.
// Con menos de cinco juegos comunes, 0: no se afirma nada.
const minGames=5;
export function gpuRatios(){
  const models=gpuModels();
  return models.map((model,i)=>models.slice(0,i).map(other=>{
    const {ratio,games:count}=gpuRatio(games,model,other);
    return count>=minGames?Math.round(ratio*1000):0;
  }));
}
export const gpuSummaryModule=()=>'// Generado por scripts/generate-gpu-summary.mjs a partir de gaming-data.js. No editar a mano.\n'+
  '// [modelo, ficha de referencia, GB, resolución recomendable, resolución de la muestra, [juego, FPS medios, calidad de la prueba]]\n'+
  'export const gpuSummaryRows=[\n'+gpuSummary().map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];\n'+
  '// Rendimiento frente a cada modelo anterior, en milésimas. 0: menos de cinco juegos medidos con los dos.\n'+
  'export const gpuRatioRows=[\n'+gpuRatios().map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];\n';

if(import.meta.url===pathToFileURL(process.argv[1]??'').href)
  await writeFile(new URL('../public/gpu-summary-data.js',import.meta.url),gpuSummaryModule());
