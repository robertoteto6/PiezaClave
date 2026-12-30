import {buildPower} from './personal-budget.js?v=3.49';
import {money} from './budget-view.js?v=3.49';
import {categories, secondaryStorageSlot, slotLabels, slotPartType} from './builder-common.js?v=3.49';
import {realChecks, realSlotsFor} from './real-catalog-core.js?v=3.49';
import {trackEvent} from './analytics.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

export function setupUpgrade(products, budget, partName, current, select, icon, getGaming, loadGaming, prefetchFullCatalog, openEasy) {
  const rootDocument = document;
  const isActiveView = () => typeof document !== 'undefined' && document === rootDocument;
  const panel = $('#upgrade'),
    field = name => $('#upgrade-' + name);
  const locks = new Set();
  let original = null,
    applied = null,
    easy = null;

  function reveal(source = 'open') {
    const wasHidden = panel.hidden;
    panel.hidden = false;
    if (wasHidden) trackEvent('upgrade_opened', {source});
    field('back').hidden = false;
    field('open').setAttribute('aria-expanded', 'true');
    field('title').focus();
    panel.scrollIntoView?.({block: 'start'});
  }
  function allows(next) {
    const blocked = [...locks].filter(type => original[type] !== next[type]);
    if (!blocked.length) return true;
    field('alert').textContent =
      'Cambio cancelado. Desmarca «Conservar» para cambiar: ' + blocked.map(type => slotLabels[type]).join(', ') + '.';
    reveal('blocked');
    return false;
  }
  const goal = field('goal'),
    profile = field('profile');
  let profiles = [],
    lastGpu;
  function suggest() {
    const build = current(),
      out = field('options');
    out.replaceChildren();
    if (!goal.value) {
      field('test').hidden = true;
      return;
    }
    const gaming = getGaming();
    if (!gaming) {
      field('test').hidden = true;
      out.append(node('p', 'Cargando sugerencias...'));
      const expectedGoal = goal.value;
      loadGaming().then(
        () => {
          if (isActiveView() && !panel.hidden && original && !applied && goal.value === expectedGoal) suggest();
        },
        () => {
          if (isActiveView() && !panel.hidden && original && !applied && goal.value === expectedGoal) {
            out.replaceChildren(node('p', 'No se pudieron cargar las sugerencias. Comprueba tu conexión y vuelve a intentarlo.'));
          }
        }
      );
      return;
    }
    const {upgradeProfiles, upgradeSuggestions, labs} = gaming;
    const gpu = goal.value === 'fps' || goal.value === 'power';
    if (gpu && lastGpu !== build.gpu) {
      lastGpu = build.gpu;
      profiles = upgradeProfiles(build.gpu);
      profile.replaceChildren(
        ...profiles.map(({game, resolution, quality}) =>
          node('option', game.name + ' · ' + resolution + ' · ' + quality + ' · ' + labs[game.lab].name + ' ' + game.date)
        )
      );
    }
    field('test').hidden = !gpu || !profiles.length;
    const trial = gpu ? profiles[profile.selectedIndex] : null;
    const {options, message} = upgradeSuggestions(build, locks, goal.value, trial);
    if (goal.value === 'ssd') out.append(node('p', 'Mismo formato y al menos un 25 % más de capacidad.'));
    if (trial) {
      const {game} = trial;
      const link = node('a', labs[game.lab].name + ' · ' + game.date);
      link.href = game.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      out.append(node('strong', game.name + ' · ' + trial.resolution + ' · ' + trial.quality));
      const note = node(
        'p',
        'FPS medios medidos con ' + partName(products.get(game.cpu)) + '. Tu equipo y la variante de gráfica pueden dar otros resultados. '
      );
      note.append(link);
      out.append(note);
    }
    if (message) {
      out.append(node('p', message));
      return;
    }
    if (goal.value === 'power')
      out.append(node('p', 'Iguala o supera los FPS de esta prueba con menor TDP. El ahorro eléctrico real puede variar.'));
    out.append(node('p', 'Sustituciones sin conflictos detectados. Revisa los avisos antes de aplicar.'));
    const cards = node('div', '', 'upgrade-cards');
    out.append(cards);
    for (const {part, before, after, warnings, next} of options) {
      const row = node('div', '', 'upgrade-row'),
        info = node('div');
      info.append(node('strong', partName(part)));
      const format = n => n.toLocaleString('es-ES');
      const values = node('div', '', 'upgrade-values');
      const unit = gpu ? ' FPS' : ' GB';
      values.append(node('span', format(before) + unit), ' → ', node('b', format(after) + unit));
      info.append(values);
      if (gpu) info.append(node('small', 'TDP ' + products.get(build.gpu).spec.tdpW + ' W → ' + part.spec.tdpW + ' W'));
      if (warnings.length) {
        const details = node('details');
        details.append(node('summary', 'Avisos del montaje: ' + warnings.length));
        for (const warning of warnings) details.append(node('p', warning));
        info.append(details);
      }
      const button = node('button', 'Probar', 'button muted');
      button.type = 'button';
      button.setAttribute('aria-label', 'Probar ' + partName(part));
      button.onclick = () => {
        goal.value = '';
        if (select(next)) {
          field('result').focus();
          field('result').scrollIntoView?.({block: 'center'});
        }
      };
      row.append(info, button);
      cards.append(row);
    }
  }
  goal.onchange = profile.onchange = suggest;
  function metrics(build) {
    const {game, idle, partial} = buildPower(build, products);
    const {issues, warnings} = realChecks(build);
    return (
      (game ? game + ' W jugando y ' + idle + ' W en reposo' + (partial ? ' (datos incompletos)' : '') : 'Consumo pendiente') +
      ' · Conflictos: ' +
      issues.length +
      ' · Avisos: ' +
      warnings.length
    );
  }
  function cost() {
    if (!original) return;
    const next = current();
    const amounts = realSlotsFor(original, next)
      .filter(type => original[type] !== next[type] && products.has(next[type]))
      .map(type => budget.amountFor(next[type]));
    const missing = amounts.filter(value => value == null).length;
    field('price').textContent = !amounts.length
      ? ''
      : missing
        ? 'Coste pendiente. Piezas nuevas sin importe en Mi presupuesto: ' + missing + '.'
        : 'Piezas nuevas según Mi presupuesto: ' + money(amounts.reduce((sum, value) => sum + value, 0)) + ' sin portes.';
  }
  function refresh() {
    if (panel.hidden) return;
    // Las dos preguntas son la entrada; pieza a pieza ocupa su sitio al empezar.
    field('easy').hidden = !!original;
    if (original) field('manual').open = true;
    else easy?.render();
    const next = current();
    const types = original ? realSlotsFor(original, next) : Object.keys(categories);
    const changed = types.filter(type => next[type] !== original?.[type]);
    const used = types.filter(type => products.has(next[type]));
    field('alert').textContent = '';
    field('advice').hidden = !original || !!applied;
    if (!field('advice').hidden) suggest();
    field('start').hidden = !!original;
    field('start').disabled = !used.length;
    field('apply').hidden = !original || !!applied;
    field('apply').disabled = !changed.length || !used.length;
    field('restore').hidden = !applied;
    const drafting = Boolean(original && !applied);
    field('close').hidden = !drafting;
    field('close').textContent = drafting ? 'Descartar propuesta' : 'Cerrar';
    field('guide').textContent = !original
      ? 'Elige tus piezas o carga un montaje guardado. Usa esa selección como punto de partida para comparar mejoras.'
      : applied
        ? 'Mejoras aplicadas. Puedes recuperar el original hasta cerrar este panel o recargar.'
        : 'Marca «Conservar» para bloquear piezas. Al recargar se descarta la propuesta y se mantienen los importes personales.';
    field('rows').replaceChildren();
    field('price').textContent = '';
    if (!original) {
      field('result').textContent = 'Piezas seleccionadas: ' + used.length + ' de ' + types.length;
      return;
    }
    for (const type of types) {
      const before = products.get(original[type]),
        after = products.get(next[type]);
      if (!before && !after) continue;
      const row = node('div', '', 'upgrade-row');
      const info = node('div');
      const heading = node('strong', slotLabels[type]);
      heading.prepend(icon(slotPartType(type)));
      info.append(heading);
      row.classList.toggle('is-changed', before !== after);
      if (before === after) info.append(node('span', partName(before)));
      else info.append(node('span', 'Antes: ' + partName(before)), node('b', 'Ahora: ' + partName(after)));
      row.append(info);
      if (!applied) {
        const change = node('button', 'Cambiar', 'button muted');
        change.type = 'button';
        change.setAttribute('aria-label', 'Cambiar ' + slotLabels[type]);
        change.disabled = locks.has(type);
        change.onclick = () =>
          $(
            type === secondaryStorageSlot ? (products.has(next[type]) ? '#real-ssd2-change' : '#real-ssd2-add') : '#real-slot-' + type
          ).click();
        row.append(change);
      }
      if (!applied && before === after) {
        const label = node('label', 'Conservar');
        const box = node('input');
        box.type = 'checkbox';
        box.checked = locks.has(type);
        box.setAttribute('aria-label', 'Conservar ' + slotLabels[type]);
        box.onchange = () => {
          if (box.checked) locks.add(type);
          else locks.delete(type);
          row.querySelector('button').disabled = box.checked;
          suggest();
          field('alert').textContent = '';
        };
        label.prepend(box);
        row.append(label);
      } else if (!applied && before) {
        const revert = node('button', 'Restaurar', 'button muted');
        revert.type = 'button';
        revert.onclick = () => {
          select({...current(), [type]: original[type]});
          field('title').focus();
        };
        row.append(revert);
      }
      field('rows').append(row);
    }
    const comparison = node('div', '', 'upgrade-comparison');
    for (const [title, build] of [
      ['Antes', original],
      ['Ahora', next]
    ]) {
      const card = node('div');
      card.append(node('strong', title + ': '), metrics(build));
      comparison.append(card, '\n');
    }
    field('result').replaceChildren(
      node('strong', 'Cambios: ' + changed.length + ' · Piezas reutilizadas: ' + used.filter(type => original[type] === next[type]).length),
      comparison,
      node('small', 'Consumo estimado. Consulta los detalles en Consumo eléctrico.')
    );
    cost();
  }
  function close() {
    original = applied = null;
    goal.value = '';
    locks.clear();
    panel.hidden = true;
    field('back').hidden = true;
    field('manual').open = false;
    field('open').setAttribute('aria-expanded', 'false');
    field('open').focus();
  }
  field('back').onclick = () => reveal('back');
  function open(source) {
    prefetchFullCatalog();
    loadGaming().catch(() => {});
    reveal(source);
    refresh();
    return openEasy().then(
      view => {
        easy = view;
        if (!panel.hidden && !original) easy.render();
        return view;
      },
      () => null
    );
  }
  field('open').onclick = () => open('open');
  field('start').onclick = () => {
    original = {...current()};
    refresh();
    reveal('start');
  };
  field('apply').onclick = () => {
    locks.clear();
    applied = {...current()};
    const changes = original ? Object.keys(applied).filter(type => applied[type] !== original[type]).length : 0;
    select(applied);
    trackEvent('upgrade_applied', {changes_count: changes});
    reveal();
  };
  function restore() {
    const saved = original;
    close();
    select(saved);
  }
  field('restore').onclick = restore;
  field('close').onclick = field('dismiss').onclick = () => (original && !applied ? restore() : close());
  $('#personal-budget').addEventListener('input', cost);
  $('#personal-clear').addEventListener('click', cost);
  return {
    allows,
    refresh,
    ask: link => open('link').then(view => view?.ask(link)),
    get drafting() {
      return !!original && !applied;
    }
  };
}
