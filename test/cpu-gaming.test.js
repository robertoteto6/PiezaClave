import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpuCsv,cpuCatalog,cpuComparison,cpuScalingSummary,processors,graphics,cpuGames,resolutions} from '../public/cpu-gaming.js';
import {realChecks} from '../public/real-catalog.js';

test('las 384 mediciones de CPU conservan la GPU y producen montajes compatibles',()=>{
  let count=0;
  for(const [g,game] of cpuGames.entries()){
    assert.equal(game.rows.length,6);
    for(const row of game.rows)assert.equal(row.length,16);
    for(const q of game.quality.keys())for(const r of resolutions.keys())for(const gpu of graphics.keys()){
      const cards=new Set();
      for(const [c,id] of processors.entries()){
        const result=cpuComparison(g,q,r,gpu,1,c);
        const {to,build}=result;
        assert.ok(Number.isInteger(to.average)&&to.average>=to.low&&to.low>0);
        assert.equal(to.id,id);
        assert.equal(build.cpu,id);
        cards.add(build.gpu);
        assert.deepEqual(realChecks(build),{issues:[],warnings:[],count:8});
        count++;
      }
      assert.equal(cards.size,1);
    }
  }
  assert.equal(count,384);
});

test('las diferencias dependen de la resolución y la plataforma',()=>{
  const hd=cpuComparison(0,0,0,0,1,0);
  assert.equal(hd.averageDelta,129);
  assert.equal(hd.lowDelta,132);
  assert.equal(hd.platformChange,false);
  const uhd=cpuComparison(0,0,2,0,1,0);
  assert.equal(uhd.averageDelta,1);
  assert.equal(uhd.lowDelta,0);
  const am4=cpuComparison(0,0,0,0,0,2);
  assert.equal(am4.platformChange,true);
  assert.equal(am4.build.ram,'kingston-fury-32-3600');
  assert.equal(am4.averageDelta,-187);
  assert.equal(cpuComparison(3,1,2,3,3,3).averageDelta,0);
  assert.equal(cpuComparison(cpuCatalog.length,0,0,0,0,0),null);
  assert.equal(cpuComparison(0,0,0,-1,0,0),null);
});

test('cada comparativa conserva sus ejes, fuente, plataforma y mediciones',()=>{
  let total=0;
  const ids=new Set();
  for(const [g,game] of cpuCatalog.entries())for(const [s,t] of game.tests.entries()){
    assert.equal(t.rows.length,t.quality.length*t.resolutions.length);
    assert.ok(['www.techspot.com','chimolog.co','www.computerbase.de'].includes(new URL(t.source).hostname));
    for(const row of t.rows)assert.equal(row.length,t.graphics.length*t.processors.length);
    for(const q of t.quality.keys())for(const r of t.resolutions.keys())for(const gpu of t.graphics.keys()){
      const cards=new Set();
      for(const [c,id] of t.processors.entries()){
        const {to,build}=cpuComparison(g,q,r,gpu,t.base,c,s);
        assert.ok(Number.isFinite(to.average)&&to.average>=to.low&&to.low>0);
        assert.equal(build.cpu,id);
        assert.deepEqual(realChecks(build),{issues:[],warnings:[],count:8});
        cards.add(build.gpu);
        ids.add(id);
        total++;
      }
      assert.equal(cards.size,1);
    }
  }
  assert.equal(total,1691);
  assert.equal(ids.size,56);
});

test('la prueba de Intel conserva la resolución y las opciones de la fuente',()=>{
  assert.equal(cpuComparison(0,0,0,0,2,0,1).averageDelta,170);
  assert.equal(cpuComparison(0,0,0,0,2,0,0).averageDelta,187);
  assert.equal(cpuComparison(4,0,1,0,1,0),null);
  assert.equal(cpuComparison(5,0,0,0,6,0).averageDelta,151);
  assert.equal(cpuComparison(6,0,0,0,9,1).averageDelta,277);
  assert.equal(cpuComparison(7,0,2,0,0,1).lowDelta,-1);
});

test('cada casilla compara las mismas CPU dentro de la serie y calidad activas',()=>{
  for(const [g,game] of cpuCatalog.entries())for(const [s,series] of game.tests.entries()){
    for(const [q,quality] of series.quality.entries()){
      const {matrix}=cpuComparison(g,q,0,0,series.base,series.selected,s);
      assert.equal(matrix.length,series.graphics.length);
      for(const [gpu,group] of matrix.entries()){
        assert.equal(group.length,series.resolutions.length);
        for(const [r,cell] of group.entries()){
          const {from,to}=cpuComparison(g,q,r,gpu,series.base,series.selected,s);
          assert.equal(cell.card,series.graphics[gpu]);
          assert.equal(cell.size,series.resolutions[r]);
          assert.equal(cell.averagePct,100*(to.average-from.average)/from.average);
          assert.equal(cell.lowPct,100*(to.low-from.low)/from.low);
        }
      }
      const csv=cpuCsv(game,series,quality,matrix,'A','B');
      assert.equal(csv.trim().split('\r\n').length,matrix.flat().length+1);
      assert.ok(csv.includes(series.source));
    }
  }
});

test('cpuScalingSummary resume la diferencia medida en la casilla activa y el techo de la matriz',()=>{
  const hd=cpuComparison(0,0,0,0,1,0);
  const strong=cpuScalingSummary(hd.matrix,0,0,'Ryzen 5 7600X','Ryzen 7 9800X3D');
  assert.equal(strong.tier,'strong');
  assert.match(strong.text,/ganancia clara/);

  const uhd=cpuComparison(0,0,2,0,1,0);
  const minimal=cpuScalingSummary(uhd.matrix,0,2,'Ryzen 5 7600X','Ryzen 7 9800X3D');
  assert.equal(minimal.tier,'minimal');
  assert.match(minimal.text,/mínima/);
  assert.match(minimal.text,/1440p.*\+33,0 %/);

  const drop=cpuComparison(0,0,0,0,0,3);
  assert.equal(cpuScalingSummary(drop.matrix,0,0,'Ryzen 7 9800X3D','Ryzen 5 5600').tier,'drop');
  assert.equal(cpuScalingSummary(null,0,0,'A','B'),null);
});

test('la campaña de CPU económicas distingue el 12400F con DDR4 y con DDR5',()=>{
  const game=cpuCatalog.find(g=>g.name==='Rainbow Six Siege X');
  const s=game.tests.findIndex(t=>t.source.includes('/3079-'));
  assert.ok(s>=0);
  const t=game.tests[s];
  assert.equal(t.processors.filter(id=>id==='intel-core-i5-12400f').length,2);
  assert.equal(new Set(t.processorLabels.filter(Boolean)).size,2);
  const result=cpuComparison(cpuCatalog.indexOf(game),0,0,0,6,3,s);
  assert.equal(result.from.label,'Core i5-12400F · DDR4');
  assert.equal(result.averageDelta,73);
  assert.equal(result.scores[5].label,'Core i5-12400F · DDR5');
});

test('TechSpot 3026 conserva los 1% lows por CPU exacta en 4K',()=>{
  const siege=cpuComparison(0,1,2,1,2,1,1);
  assert.equal(siege.to.id,'ryzen-9700x');
  assert.equal(siege.to.average,132);
  assert.equal(siege.to.low,101);
  assert.equal(siege.from.low,100);
  assert.equal(siege.lowDelta,1);
  const marine=cpuComparison(3,0,2,2,2,3,1);
  assert.equal(marine.to.id,'ryzen-7600x');
  assert.equal(marine.to.average,76);
  assert.equal(marine.to.low,64);
  assert.equal(marine.from.low,65);
  assert.equal(marine.lowDelta,-1);
  // El otro estudio conserva sus propios valores y no se modifica por similitud.
  assert.equal(cpuComparison(3,0,2,2,0,1,0).to.low,64);
});
