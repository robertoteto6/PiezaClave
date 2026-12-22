import test from 'node:test';
import assert from 'node:assert/strict';
import {realStarter,realProducts,previewPartChange,emptySlot} from '../public/real-catalog.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';

test('probar una pieza separa los conflictos resueltos, nuevos y ajenos a la pieza',()=>{
  const state={...realStarter,cpu:'ryzen-5600',ram:'kingston-fury-16-3200'};
  const cpu=previewPartChange(state,realStarter.cpu);
  assert.match(cpu.resolved.join(' '),/sockets/);
  assert.equal(cpu.introduced.length,0);
  assert.equal(cpu.remaining.length,1);
  assert.equal(state.cpu,'ryzen-5600');
  assert.equal(cpu.next.cpu,realStarter.cpu);
  const board=previewPartChange(state,fixedBuilds.am4.board);
  assert.equal(board.resolved.length,2);
  assert.equal(board.remaining.length,0);
  assert.equal(previewPartChange(realStarter,'ryzen-5600').introduced.length,1);
});

test('la simulación conserva las advertencias y reconoce montajes incompletos',()=>{
  assert.equal(previewPartChange(realStarter,realStarter.cpu),null);
  assert.equal(previewPartChange(realStarter,'inexistente'),null);
  assert.equal(previewPartChange(realStarter,realProducts.find(p=>p.browseOnly).id),null);
  assert.equal(previewPartChange({...realStarter,ssd:emptySlot},'ryzen-9700x').incomplete,true);
  assert.ok(previewPartChange({...fixedBuilds.am5,case:emptySlot},'msi-mag-forge-320r-airflow-black').warnings.length);
});
