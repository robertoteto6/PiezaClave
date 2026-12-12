import test from 'node:test';
import assert from 'node:assert/strict';
import {previewAmount,parseAmount,readBudget,estimate,compareEstimates} from '../public/personal-budget.js';

test('los importes se convierten a céntimos sin redondear ni confundir vacíos con ceros',()=>{
  assert.equal(parseAmount(' '),null);
  assert.equal(parseAmount('0'),0);
  assert.equal(parseAmount('19,9'),1990);
  assert.equal(parseAmount(' 191.07 '),19107);
  assert.equal(parseAmount('999999,99'),99999999);
  for(const value of ['1.234,56','1e2','-1','1,234','1000000','Infinity','5.']){
    assert.ok(Number.isNaN(parseAmount(value)));
  }
});

test('solo se restauran importes válidos de modelos conocidos',()=>{
  const models=new Set(['a','b','c']);
  const data=readBudget({limit:-100,amounts:[null,['a',0],['b',1.25],['c',-1],['d',100]]},models);
  assert.equal(data.limit,null);
  assert.deepEqual([...data.amounts],[['a',0]]);
  assert.deepEqual(readBudget(null,models),{limit:null,amounts:new Map()});
});

test('un cambio de referencia no arrastra el importe de la pieza anterior',()=>{
  const a={cpu:'a',gpu:'b'},b={cpu:'c',gpu:'b'};
  const budget={limit:15000,amounts:new Map([['a',15001],['b',0]])};
  assert.deepEqual(estimate(a,budget),{subtotal:15001,missing:0,covered:2,remaining:-1});
  assert.equal(estimate(b,budget).covered,1);
  assert.equal(compareEstimates(a,b,budget).difference,null);
  budget.amounts.set('c',15000);
  assert.equal(compareEstimates(a,b,budget).difference,-1);
  assert.equal(compareEstimates(b,a,budget).difference,1);
  assert.equal(compareEstimates(a,{...b,gpu:'-'},budget).difference,null);
});

test('simular una sustitución usa la diferencia de importes sin modificar el presupuesto',()=>{
  const selection={cpu:'a',gpu:'b'};
  const budget={limit:15000,amounts:new Map([['a',12000],['b',3000],['c',4000]])};
  assert.deepEqual(previewAmount(selection,'cpu','c',12001,budget),{
    subtotal:15001,covered:2,missing:0,remaining:-1,difference:1
  });
  assert.equal(previewAmount(selection,'cpu','c',0,budget).difference,-12000);
  assert.deepEqual(previewAmount(selection,'cpu','c',null,budget),{
    subtotal:3000,covered:1,missing:1,remaining:12000,difference:null
  });
  assert.throws(()=>previewAmount(selection,'cpu','c',-1,budget),RangeError);
  assert.equal(budget.amounts.get('c'),4000);
  assert.equal(selection.cpu,'a');
});
