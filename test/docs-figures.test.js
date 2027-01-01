import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {games,benchmarkTitle} from '../public/gaming.js';
import {cpuCatalog} from '../public/cpu-gaming.js';

// Las cifras de docs/FUNCIONES.md describen los datos publicados: si cambian
// los datos, esta prueba obliga a actualizar el texto en el mismo PR.
const doc=await readFile(new URL('../docs/FUNCIONES.md',import.meta.url),'utf8');
const es=n=>n.toLocaleString('es-ES',{useGrouping:'always'});

test('las cifras del generador por FPS coinciden con public/gaming-data.js',()=>{
  const byLab={};
  let rows=0,profiles=0;
  for(const game of games)for(const [,,list] of game.profiles){
    profiles++;
    rows+=list.length;
    byLab[game.lab]=(byLab[game.lab]||0)+list.length;
  }
  const names=new Set(games.map(g=>benchmarkTitle(g.name))).size;
  assert.ok(doc.includes(`Las ${es(rows)} filas de \`public/gaming-data.js\` cubren ${names} juegos distintos (${games.length} entradas por campaña) y ${profiles} perfiles.`),
    `Actualiza docs/FUNCIONES.md: ${rows} filas, ${names} juegos, ${games.length} entradas, ${profiles} perfiles`);
  for(const [lab,label] of [['cb','ComputerBase'],['ts','TechSpot'],['kg','KitGuru']])
    assert.match(doc,new RegExp(`\\| ${label} \\| ${es(byLab[lab]||0).replace('.','\\.')} \\|`),`${label}: ${byLab[lab]}`);
});

test('las cifras del comparador de procesadores coinciden con public/cpu-gaming.js',()=>{
  const cpus=new Set();
  let results=0;
  for(const game of cpuCatalog)for(const t of game.tests){
    t.processors.forEach(p=>cpus.add(p));
    for(const row of t.rows)results+=row.length;
  }
  assert.ok(doc.includes(`reúne ${es(results)} resultados de ${cpus.size} modelos de CPU en ${cpuCatalog.length} juegos.`),
    `Actualiza docs/FUNCIONES.md: ${results} resultados, ${cpus.size} CPU, ${cpuCatalog.length} juegos`);
});
