import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPower,monthlyEnergy,previewAmount,parseAmount,readBudget,estimate,compareEstimates} from '../public/personal-budget.js';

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

test('energía en 30 días con tarifa opcional y redondeo en céntimos',()=>{
  assert.deepEqual(monthlyEnergy('300','4','0,15'),{kWh:36,cents:540});
  assert.deepEqual(monthlyEnergy('100','1.5',''),{kWh:4.5});
  assert.equal(monthlyEnergy('100','1','0.145').cents,44);
  assert.deepEqual(monthlyEnergy('0','24','0'),{kWh:0,cents:0});
  assert.deepEqual(monthlyEnergy('','4',''),{});
  assert.equal(monthlyEnergy('-2','4','').error,'watts');
  assert.equal(monthlyEnergy('2','24,01','').error,'hours');
  assert.equal(monthlyEnergy('2','4','abc').error,'rate');
});

test('los escenarios separan la potencia de pared de la referencia de fuente',()=>{
  const parts=new Map(Object.entries({
    c:{tdpW:65},g:{tdpW:250,psuMin:600,psuRecommended:750},p:{watts:650},
    ram:{moduleCount:4},aio:{radiatorClass:240}
  }).map(([id,spec])=>[id,{spec}]));
  const selection={cpu:'c',gpu:'g',psu:'p'};
  const power=buildPower(selection,parts);
  assert.equal(power.game,346);
  assert.equal(power.idle,49);
  assert.equal(power.margin,-100);
  assert.equal(power.partial,true);
  assert.equal(buildPower({cpu:'c'},parts).game,undefined);
  assert.equal(buildPower({...selection,psu:null},parts).margin,null);
  assert.equal(buildPower({...selection,ram:'ram',cooler:'aio'},parts).game,360);
});
