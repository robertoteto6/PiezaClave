import {buildNameKey, slotLabels} from './builder-common.js?v=3.49';
import {parseRealBuildCode, realBuildDiff} from './real-catalog-core.js?v=3.49';
import {$, node} from './dom-utils.js?v=3.49';

// Qué cambia entre dos montajes guardados, o entre uno guardado y el actual.
export function createBuildDifference({
  diffPanel,
  realSavedPanel,
  getChosen,
  getSaved,
  partName,
  budgetView,
  updateRealAnchorOffset,
  savedLoadRow
}) {
  const diffBase = $('#real-diff-base'),
    diffTarget = $('#real-diff-target');
  const diffSwap = $('#real-diff-swap'),
    diffSwapStatus = $('#real-diff-swap-status');
  const diffSummary = $('#real-diff-summary'),
    diffParts = $('#real-diff-parts'),
    diffChecks = $('#real-diff-checks');
  const diffNav = $('#real-diff-nav');
  const diffOptions = () => [
    {value: 'current', shortName: 'Montaje actual', state: getChosen()},
    ...getSaved().map(entry => ({value: 'saved:' + buildNameKey(entry.name), shortName: entry.name, state: parseRealBuildCode(entry.code)}))
  ];
  let filled = false;
  function update(rename = null) {
    if (diffReturnEntry && !getSaved().includes(diffReturnEntry)) setSavedComparisonReturn(null);
    const firstCopy = !filled;
    filled = getSaved().length > 0;
    const choices = diffOptions();
    for (const [select, fallback] of [
      [diffBase, 'current'],
      [diffTarget, choices[1]?.value ?? 'current']
    ]) {
      const remembered =
        rename && select.value === 'saved:' + buildNameKey(rename.before) ? 'saved:' + buildNameKey(rename.after) : select.value;
      const optionFor = (choice, label) => {
        const option = node('option', label);
        option.value = choice.value;
        return option;
      };
      const [current, ...saved] = choices;
      const group = node('optgroup');
      group.label = 'Montajes guardados';
      group.append(...saved.map(choice => optionFor(choice, choice.shortName)));
      select.replaceChildren(optionFor(current, 'Actual'), ...(saved.length ? [group] : []));
      select.value = !firstCopy && choices.some(p => p.value === remembered) ? remembered : fallback;
    }
    draw();
  }
  function draw() {
    diffSwapStatus.textContent = '';
    if (!getSaved().length) {
      diffChecks.replaceChildren();
      return;
    }
    const choices = diffOptions();
    const a = choices.find(p => p.value === diffBase.value),
      b = choices.find(p => p.value === diffTarget.value);
    const diff = a && b ? realBuildDiff(a.state, b.state) : null;
    diffSwap.disabled = !diff || a.value === b.value;
    if (!diff) return;
    budgetView.compare(a.state, b.state);
    const count = diff.differences.length;
    diffSummary.textContent =
      count === 0
        ? 'No cambia ninguna pieza.'
        : count === 1
          ? 'Cambia 1 de ' + diff.total + ' categorías.'
          : count + ' de ' + diff.total + ' categorías cambian.';
    const shortcuts = [];
    diffParts.replaceChildren(
      ...diff.differences.map(({type, from, to}) => {
        const item = node('li'),
          pair = node('dl', '', 'real-diff-pair');
        const heading = node('h4', slotLabels[type], 'real-diff-part-title');
        heading.tabIndex = -1;
        heading.id = 'real-diff-part-' + type;
        for (const [side, choice, part] of [
          ['A', a, from],
          ['B', b, to]
        ]) {
          const column = node('div', '', 'real-diff-side');
          column.dataset.side = side;
          const value = node('dd', partName(part));
          if (part && part.reference !== part.model) value.append(node('small', part.reference, 'subtle'));
          column.append(node('dt', side + ' · ' + choice.shortName), value);
          pair.append(column);
        }
        if (count > 1) {
          const shortcut = node('button', slotLabels[type], 'button muted');
          shortcut.type = 'button';
          shortcut.setAttribute('aria-controls', heading.id);
          shortcut.addEventListener('click', () => focusSavedDifferenceAnchor(heading));
          shortcuts.push(shortcut);
        }
        item.append(heading, pair);
        return item;
      })
    );
    diffNav.replaceChildren(...shortcuts);
    diffNav.hidden = shortcuts.length === 0;
    const previousChecks = [...diffChecks.children];
    diffChecks.replaceChildren(
      ...[
        ['A', a, diff.checksA],
        ['B', b, diff.checksB]
      ].map(([side, choice, checks], index) => {
        const result = node('details'),
          previous = previousChecks[index];
        result.dataset.build = choice.value;
        if (previous?.dataset.build === choice.value) result.open = previous.open;
        const status = [];
        const issueCount = checks.issues.length,
          warningCount = checks.warnings.length;
        if (issueCount) status.push(issueCount === 1 ? '1 incompatibilidad' : issueCount + ' incompatibilidades');
        if (warningCount) status.push(warningCount === 1 ? '1 aviso pendiente' : warningCount + ' avisos pendientes');
        const summary = node('summary');
        const outcome = node('span', status.join(' · ') || 'Sin incidencias', 'real-diff-check-outcome');
        outcome.dataset.level = issueCount ? 'issue' : warningCount ? 'warning' : 'clear';
        summary.append(document.createTextNode(side + ' · ' + choice.shortName + ': '), outcome);
        result.append(summary);
        for (const [kind, label, notes] of [
          ['issue', 'Incompatibilidades', checks.issues],
          ['warning', 'Avisos pendientes', checks.warnings]
        ]) {
          if (!notes.length) continue;
          const group = node('div', '', 'real-diff-check-group');
          group.dataset.kind = kind;
          const heading = node('h5', label),
            list = node('ul');
          heading.id = 'real-diff-' + side.toLowerCase() + '-' + kind;
          list.setAttribute('aria-labelledby', heading.id);
          list.append(...notes.map(note => node('li', note)));
          group.append(heading, list);
          result.append(group);
        }
        if (!checks.issues.length && !checks.warnings.length)
          result.append(node('p', 'Todo encaja en lo que comprobamos.', 'subtle compact'));
        return result;
      })
    );
  }
  diffBase.addEventListener('change', draw);
  diffTarget.addEventListener('change', draw);
  diffSwap.addEventListener('click', () => {
    if (diffSwap.disabled) return;
    const checksOpen = [...diffChecks.children].map(section => section.open);
    const before = diffBase.value;
    diffBase.value = diffTarget.value;
    diffTarget.value = before;
    draw();
    // Disclosures follow their builds when the columns switch sides.
    [...diffChecks.children].forEach((section, index) => {
      section.open = checksOpen[1 - index] ?? false;
    });
    const choices = diffOptions();
    const a = choices.find(choice => choice.value === diffBase.value);
    const b = choices.find(choice => choice.value === diffTarget.value);
    if (a && b) diffSwapStatus.textContent = 'Orden invertido. A: ' + a.shortName + '. B: ' + b.shortName + '.';
  });
  const diffReturn = $('#real-diff-return'),
    diffHeading = $('#real-build-difference-title');
  let diffReturnEntry = null;
  function setSavedComparisonReturn(entry) {
    diffReturnEntry = entry;
    diffReturn.textContent = entry ? 'Copia guardada' : 'Mis montajes';
    diffReturn.setAttribute('aria-label', entry ? 'Volver a la copia guardada' : 'Volver a mis montajes');
  }
  function show(entry) {
    setSavedComparisonReturn(entry);
    diffBase.value = 'current';
    diffTarget.value = 'saved:' + buildNameKey(entry.name);
    draw();
    diffPanel.open = true;
    focusSavedDifferenceAnchor(diffHeading);
  }
  function focusSavedDifferenceAnchor(target) {
    updateRealAnchorOffset(target);
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start'});
  }
  diffReturn.addEventListener('click', () => {
    realSavedPanel.open = true;
    const rowAction = diffReturnEntry && savedLoadRow(diffReturnEntry)?.querySelector('.real-saved-compare');
    focusSavedDifferenceAnchor(rowAction || $('#real-saved-title'));
  });
  // Plegada no se ve: el foco vuelve a la copia de la que salió.
  diffPanel.addEventListener('toggle', () => {
    if (!diffPanel.open && realSavedPanel.open && [diffHeading, document.body].includes(document.activeElement)) diffReturn.click();
  });
  update();
  return {update, draw, show};
}
