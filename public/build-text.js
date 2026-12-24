import {categories,secondaryStorageSlot,slotLabels} from './builder-common.js?v=3.49';
import {
  normalizeRealSelection,realBiosEvidence,realById,realChecks,realClearanceLabel,realClearances,realSlotsFor
} from './real-catalog-core.js?v=3.49';

const realBuildTypes=Object.keys(categories);

// El montaje como texto para copiar o descargar. Se carga al abrir «Compartir».
export function realShoppingList(selection){
  const safe=normalizeRealSelection(selection);
  const slots=realSlotsFor(safe);
  const items=slots.map(slot=>[slot,realById.get(safe[slot])]).filter(([,part])=>Boolean(part));
  const {issues,warnings,count}=realChecks(safe);
  const bios=realBiosEvidence(safe);
  return [
    'PiezaClave · Lista de componentes reales',
    'Sin precios ni disponibilidad de tiendas.',
    '',
    ...(count<realBuildTypes.length?['Montaje incompleto · '+count+' de '+realBuildTypes.length+' piezas.']:[]),
    ...items.flatMap(([slot,p])=>['- '+(slot===secondaryStorageSlot?'2.ª unidad: ':'')+p.brand+' '+p.model+' · '+p.reference,'  '+p.source]),
    '',
    ...(issues.length?['Incompatibilidades detectadas:',...issues.map(issue=>'- '+issue)]:['Todo encaja en lo que comprobamos.']),
    ...(warnings.length?['Datos por comprobar:',...warnings.map(note=>'- '+note)]:[]),
    ...(bios?['Lista oficial de CPU y BIOS de '+bios.brand+': '+bios.source]:[]),
    '',
    'Espacio nominal en la caja:',
    ...realClearances(safe).map(row=>'- '+({gpu:'Tarjeta gráfica (longitud)',psu:'Fuente',cooler:'Refrigeración'}[row.type])+': '+realClearanceLabel(row)),
    ...realClearances(safe,{bottomFan:true}).filter(row=>row.type==='psu'&&row.limitMm!==null)
      .map(row=>'- Fuente con ventilador inferior: '+realClearanceLabel(row)),
    'Antes de comprar, mira si la placa necesita actualizar su BIOS para el procesador, si la memoria está en la lista de la placa y si queda sitio para los cables.',
    ''
  ].join('\n');
}
const mdCell=value=>String(value).replace(/[|\\]/g,ch=>'\\'+ch);
export function realMarkdownList(selection){
  const safe=normalizeRealSelection(selection);
  const slots=realSlotsFor(safe);
  const rows=slots.map(slot=>[slot,realById.get(safe[slot])]).filter(([,part])=>Boolean(part));
  const {issues,warnings,count}=realChecks(safe);
  const bios=realBiosEvidence(safe);
  const lines=[
    '### Montaje de PC · PiezaClave',
    '',
    ...(count<realBuildTypes.length?['*Montaje incompleto: '+count+' de '+realBuildTypes.length+' piezas principales.*','']:[]),
    '| Categoría | Componente | Referencia |',
    '| --- | --- | --- |',
    ...rows.map(([slot,p])=>'| '+mdCell(slotLabels[slot])+' | ['+mdCell(p.brand+' '+p.model)+']('+p.source+') | `'+mdCell(p.reference)+'` |'),
    ''
  ];
  if(issues.length){
    lines.push('**Incompatibilidades detectadas:**',...issues.map(issue=>'- '+issue),'');
  }else{
    lines.push('**Compatibilidad:** Todo encaja en lo que comprobamos.','');
  }
  if(warnings.length){
    lines.push('**Datos por comprobar:**',...warnings.map(note=>'- '+note),'');
  }
  if(bios)lines.push('Lista oficial de CPU y BIOS ('+bios.brand+'): '+bios.source,'');
  lines.push('*Sin precios ni disponibilidad de tiendas. Generado con PiezaClave.*','');
  return lines.join('\n');
}
