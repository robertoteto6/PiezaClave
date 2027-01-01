import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ownSlots,rememberOwnPc} from '../public/bought-parts.js';
import {emptySlot,realStarter} from '../public/real-catalog-core.js?v=3.49';

test('en una mejora solo se compran las piezas nuevas, y deja de contar al cambiarlas o completar el PC',()=>{
  const none=Object.fromEntries(['cpu','gpu','board','ram','ssd','psu','case','cooler'].map(slot=>[slot,emptySlot]));
  const upgraded={...none,cpu:'ryzen-3600',gpu:'nueva'};
  assert.equal(ownSlots(upgraded).size,0);
  rememberOwnPc({own:{cpu:'ryzen-3600'},added:{gpu:'nueva'}});
  assert.deepEqual([...ownSlots(upgraded)].sort(),['board','case','cooler','cpu','psu','ram','ssd']);
  // Otro procesador ya no es el que se tenía: se compra.
  assert.equal(ownSlots({...upgraded,cpu:'otro'}).has('cpu'),false);
  for(const build of [none,{...upgraded,gpu:'otra'},{...realStarter,cpu:'ryzen-3600',gpu:'nueva'}])assert.equal(ownSlots(build).size,0);
  rememberOwnPc(null);
  assert.equal(ownSlots(upgraded).size,0);
});
