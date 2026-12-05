/* Pengendali antarmuka. */
(function () {
  'use strict';

  const def = (states, initial, accepting, alphabet, transitions) =>
    `#states\n${states.join('\n')}\n#initial\n${initial}\n#accepting\n${accepting.join('\n')}\n` +
    `#alphabet\n${alphabet.join('\n')}\n#transitions\n${transitions.join('\n')}`;

  const EXAMPLES = [
    { name: 'DFA: banyaknya "1" genap', input: '10110', text: def(['genap', 'ganjil'], 'genap', ['genap'], ['0', '1'],
      ['genap:0>genap', 'genap:1>ganjil', 'ganjil:0>ganjil', 'ganjil:1>genap']) },
    { name: 'NFA: string berakhiran "ab"', input: 'aabab', text: def(['q0', 'q1', 'q2'], 'q0', ['q2'], ['a', 'b'],
      ['q0:a>q0,q1', 'q0:b>q0', 'q1:b>q2']) },
    { name: 'ε-NFA: a* diikuti b*', input: 'aabb', text: def(['s0', 's1'], 's0', ['s1'], ['a', 'b'],
      ['s0:a>s0', 's0:$>s1', 's1:b>s1']) },
  ];

  const $ = (id) => document.getElementById(id);
  const set = (list) => (list.length ? `{${list.join(', ')}}` : '∅');

  let machine = null, diagram = null, sim = null, index = 0, timer = null;

  function cell(row, text, tag = 'td') {
    const c = document.createElement(tag);
    c.textContent = text;
    row.appendChild(c);
  }
  function addRow(table, values, tag) {
    const tr = table.insertRow();
    values.forEach((v) => cell(tr, v, tag));
    return tr;
  }

  function stopRun() {
    clearInterval(timer);
    timer = null;
    render();
  }

  function clearSim(message) {
    clearInterval(timer);
    timer = null;
    sim = null;
    index = 0;
    $('status').textContent = message || '';
    render();
  }

  function createMachine() {
    const { machine: m, errors } = FSM.parse($('definition').value);
    $('errors').textContent = errors.join('\n');
    machine = m;
    diagram = null;
    $('diagram').textContent = '';
    $('delta').textContent = '';
    $('type').textContent = m ? m.type : '';
    if (m) {
      diagram = Diagram.draw($('diagram'), m);
      renderDelta();
    }
    clearSim(m ? 'Mesin siap. Masukkan string lalu tekan Start.' : 'Perbaiki definisi mesin terlebih dahulu.');
  }

  function renderDelta() {
    const symbols = machine.alphabet.slice();
    if (machine.type === 'ε-NFA') symbols.push(FSM.EPS);
    addRow($('delta'), ['δ', ...symbols], 'th');
    machine.states.forEach((s) => {
      const mark = (s === machine.initial ? '→' : '') + (machine.accepting.includes(s) ? '*' : '');
      addRow($('delta'), [`${mark} ${s}`, ...symbols.map((a) => {
        const t = [...(machine.delta.get(s).get(a) || [])];
        return t.length ? t.join(', ') : '∅';
      })]);
    });
  }

  function start() {
    if (!machine) return false;
    const result = FSM.simulate(machine, $('input').value);
    if (result.error) {
      clearSim(result.error);
      return false;
    }
    clearInterval(timer);
    timer = null;
    sim = result;
    index = 0;
    render();
    return true;
  }

  function step(delta) {
    if (!sim) return;
    index = Math.min(sim.symbols.length, Math.max(0, index + delta));
    render();
  }

  function runAll() {
    if (timer) return stopRun();
    if (!sim && !start()) return;
    if (index === sim.symbols.length) index = 0;
    if (!sim.symbols.length) return render();
    timer = setInterval(() => {
      step(1);
      if (index === sim.symbols.length) stopRun();
    }, 600);
    render();
  }

  function render() {
    const done = !!sim && index === sim.symbols.length;
    $('start').disabled = !machine;
    $('run').disabled = !machine;
    $('back').disabled = !sim || index === 0;
    $('forward').disabled = !sim || done;
    $('run').textContent = timer ? 'Jeda ⏸' : 'Run All ⏩';
    $('tape').textContent = '';
    $('trace').textContent = '';
    $('result').textContent = '';
    $('result').className = 'result';
    if (!sim) {
      if (diagram) diagram.highlight([], []);
      return;
    }

    const now = sim.steps[index];
    sim.symbols.forEach((c, i) => {
      const span = document.createElement('span');
      span.className = 'cell' + (i === index - 1 ? ' current' : i < index ? ' read' : i === index ? ' next' : '');
      span.textContent = c;
      $('tape').appendChild(span);
    });

    $('status').textContent =
      `Langkah ${index}/${sim.symbols.length} — ` +
      (index ? `membaca "${now.symbol}"` : 'konfigurasi awal') +
      ` — state aktif: ${set(now.states)}`;

    addRow($('trace'), ['Langkah', 'Simbol', 'State aktif'], 'th');
    sim.steps.slice(0, index + 1).forEach((s, i) => {
      const tr = addRow($('trace'), [i, i ? s.symbol : '—', set(s.states)]);
      if (i === index) tr.className = 'current';
    });

    if (done) {
      $('result').textContent = sim.accepted ? '✔ ACCEPTED (DITERIMA)' : '✘ REJECTED (DITOLAK)';
      $('result').className = 'result ' + (sim.accepted ? 'ok' : 'no');
    }
    diagram.highlight(now.states, now.used, done ? sim.accepted : undefined);
  }

  function loadExample(i) {
    $('definition').value = EXAMPLES[i].text;
    $('input').value = EXAMPLES[i].input;
    createMachine();
  }

  EXAMPLES.forEach((ex, i) => $('example').add(new Option(ex.name, i)));
  $('example').addEventListener('change', (e) => loadExample(+e.target.value));
  $('create').addEventListener('click', createMachine);
  $('definition').addEventListener('input', () => {
    machine = null;
    diagram = null;
    $('diagram').textContent = '';
    $('delta').textContent = '';
    $('type').textContent = '';
    clearSim('Definisi berubah. Tekan "Buat Mesin".');
  });
  $('input').addEventListener('input', () => clearSim('String berubah. Tekan Start.'));
  $('input').addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });
  $('start').addEventListener('click', start);
  $('forward').addEventListener('click', () => { if (timer) stopRun(); step(1); });
  $('back').addEventListener('click', () => { if (timer) stopRun(); step(-1); });
  $('run').addEventListener('click', runAll);

  loadExample(0);
})();
