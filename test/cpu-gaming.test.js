import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpuCatalog,cpuComparison,processors,graphics,cpuGames,resolutions} from '../public/cpu-gaming.js';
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
  assert.equal(total,864);
  assert.equal(ids.size,35);
});

test('la prueba de Intel conserva la resolución y las opciones de la fuente',()=>{
  assert.equal(cpuComparison(0,0,0,0,2,0,1).averageDelta,170);
  assert.equal(cpuComparison(0,0,0,0,2,0,0).averageDelta,187);
  assert.equal(cpuComparison(4,0,1,0,1,0),null);
  assert.equal(cpuComparison(5,0,0,0,6,0).averageDelta,151);
  assert.equal(cpuComparison(6,0,0,0,9,1).averageDelta,277);
  assert.equal(cpuComparison(7,0,2,0,0,1).lowDelta,-1);
});
