// Relaciona una ficha de gráfica con su modelo en las pruebas de rendimiento.
// Sin datos ni catálogo: lo comparten gaming.js y part-facts.js.
export const parseGpuChip = text => {
  const match = /\b(RTX|GTX|RX|Arc)\s*([AB]?\d{3,4})(?:\s*(XTX|XT|GRE|Ti\s*SUPER|Ti|SUPER))?\b/i.exec(String(text ?? ''));
  if (!match) return null;
  const series = match[1].toUpperCase() === 'ARC' ? 'Arc' : match[1].toUpperCase();
  const suffix = (match[3] ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase()
    .replace(/^TI\b/, 'Ti')
    .replace(/\bSUPER\b/, 'Super');
  return [series, match[2].toUpperCase(), suffix].filter(Boolean).join(' ');
};
export const parseGpuVram = text => {
  const match = /\b(\d{1,2})\s*(?:GB|G)\b/i.exec(String(text ?? ''));
  return match ? Number(match[1]) : null;
};
// `vram` solo existe si el nombre de la prueba la distingue; `refVram`, la de su ficha.
export function gpuEntry(model, reference) {
  const vram = parseGpuVram(model);
  return {
    model,
    id: reference.id,
    chip: parseGpuChip(model),
    vram,
    refVram: vram ?? parseGpuVram(reference.summary) ?? parseGpuVram(reference.model)
  };
}
// Solo hay resultado si chip y memoria coinciden sin ambigüedad.
export function matchGpu(part, entries) {
  if (!part || part.type !== 'gpu' || part.browseOnly) return null;
  const own = entries.find(entry => entry.id === part.id);
  if (own) return own;
  const chip = parseGpuChip(part.model);
  const matches = chip ? entries.filter(entry => entry.chip === chip) : [];
  if (!matches.length) return null;
  const vram = parseGpuVram(part.summary) ?? parseGpuVram(part.model);
  if (matches.some(entry => entry.vram !== null)) return vram === null ? null : (matches.find(entry => entry.vram === vram) ?? null);
  if (matches.length !== 1) return null;
  const [match] = matches;
  return vram !== null && match.refVram !== null && vram !== match.refVram ? null : match;
}
