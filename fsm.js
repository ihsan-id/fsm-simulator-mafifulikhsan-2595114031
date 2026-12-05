/* Logika FSM: parser definisi mesin dan simulasi DFA / NFA / ε-NFA.
 * Tidak bergantung pada DOM, sehingga bisa diuji dengan Node.js. */
(function (root) {
  'use strict';

  const EPS = 'ε';
  const EPS_ALIASES = ['$', 'ε', 'eps', 'epsilon'];
  const SECTIONS = ['states', 'initial', 'accepting', 'alphabet', 'transitions'];

  const splitList = (s) => s.split(/[,\s]+/).filter(Boolean);
  const unique = (arr) => [...new Set(arr)];

  function parse(text) {
    const raw = {};
    SECTIONS.forEach((s) => (raw[s] = []));
    const errors = [];
    let current = null;

    text.split(/\r?\n/).forEach((line, i) => {
      const t = line.replace(/\/\/.*$/, '').trim();
      if (!t) return;
      if (t.startsWith('#')) {
        const name = t.slice(1).trim().toLowerCase();
        current = SECTIONS.includes(name) ? name : null;
        if (!current) errors.push(`Baris ${i + 1}: bagian "${t}" tidak dikenal.`);
      } else if (!current) {
        errors.push(`Baris ${i + 1}: isi berada di luar bagian yang valid.`);
      } else {
        raw[current].push({ text: t, line: i + 1 });
      }
    });

    const items = (name) => unique(raw[name].flatMap((r) => splitList(r.text)));
    const states = items('states');
    const initialList = items('initial');
    const accepting = items('accepting');
    const alphabet = items('alphabet');

    if (!states.length) errors.push('Himpunan state (#states) masih kosong.');
    states.forEach((s) => {
      if (/[:>#]/.test(s)) errors.push(`Nama state "${s}" tidak boleh memuat ":", ">" atau "#".`);
    });
    if (initialList.length !== 1) errors.push('Bagian #initial harus berisi tepat satu state awal.');
    initialList.concat(accepting).forEach((s) => {
      if (!states.includes(s)) errors.push(`State "${s}" belum didaftarkan di #states.`);
    });
    alphabet.forEach((a) => {
      if (EPS_ALIASES.includes(a)) errors.push(`"${a}" melambangkan epsilon, jangan dimasukkan ke #alphabet.`);
      else if ([...a].length !== 1) errors.push(`Simbol "${a}" harus terdiri dari satu karakter.`);
    });

    // delta: Map<state, Map<simbol, Set<state tujuan>>>
    const delta = new Map(states.map((s) => [s, new Map()]));
    raw.transitions.forEach(({ text: t, line }) => {
      const m = t.match(/^([^:>]+):([^>]+)>(.+)$/);
      if (!m) {
        errors.push(`Baris ${line}: format transisi harus asal:simbol>tujuan.`);
        return;
      }
      const from = m[1].trim();
      const symbols = m[2].split(',').map((x) => x.trim()).filter(Boolean);
      const targets = splitList(m[3]);
      if (!states.includes(from)) errors.push(`Baris ${line}: state "${from}" tidak ada di #states.`);
      targets.forEach((to) => {
        if (!states.includes(to)) errors.push(`Baris ${line}: state "${to}" tidak ada di #states.`);
      });
      symbols.forEach((sym) => {
        const a = EPS_ALIASES.includes(sym) ? EPS : sym;
        if (a !== EPS && !alphabet.includes(a)) {
          errors.push(`Baris ${line}: simbol "${a}" tidak ada di #alphabet.`);
        }
        if (!delta.has(from)) return;
        const row = delta.get(from);
        if (!row.has(a)) row.set(a, new Set());
        targets.forEach((to) => row.get(a).add(to));
      });
    });

    if (errors.length) return { machine: null, errors: unique(errors) };
    const machine = { states, initial: initialList[0], accepting, alphabet, delta };
    machine.type = classify(machine);
    return { machine, errors: [] };
  }

  function classify(m) {
    let hasEps = false, multi = false, missing = false;
    m.states.forEach((s) => {
      const row = m.delta.get(s);
      if (row.has(EPS)) hasEps = true;
      m.alphabet.forEach((a) => {
        const n = row.has(a) ? row.get(a).size : 0;
        if (n > 1) multi = true;
        if (n === 0) missing = true;
      });
    });
    if (hasEps) return 'ε-NFA';
    if (multi) return 'NFA';
    return missing ? 'DFA (parsial)' : 'DFA';
  }

  const targetsOf = (m, s, a) => [...(m.delta.get(s).get(a) || [])];
  const ordered = (m, set) => m.states.filter((s) => set.has(s));

  // Mengembalikan himpunan state hasil ε-closure beserta transisi ε yang dilalui.
  function closure(m, start) {
    const seen = new Set(start);
    const stack = [...seen];
    const used = [];
    while (stack.length) {
      const s = stack.pop();
      targetsOf(m, s, EPS).forEach((to) => {
        used.push({ from: s, to, symbol: EPS });
        if (!seen.has(to)) {
          seen.add(to);
          stack.push(to);
        }
      });
    }
    return { states: ordered(m, seen), used };
  }

  // steps[i] = konfigurasi mesin setelah membaca i simbol.
  function simulate(m, input) {
    const symbols = [...input];
    const bad = unique(symbols.filter((c) => !m.alphabet.includes(c)));
    if (bad.length) {
      return { error: `Simbol ${bad.map((c) => `"${c}"`).join(', ')} tidak ada di himpunan input.` };
    }
    const first = closure(m, [m.initial]);
    const steps = [{ symbol: null, states: first.states, used: first.used }];
    symbols.forEach((c) => {
      const moved = new Set();
      const used = [];
      steps[steps.length - 1].states.forEach((s) => {
        targetsOf(m, s, c).forEach((to) => {
          moved.add(to);
          used.push({ from: s, to, symbol: c });
        });
      });
      const cl = closure(m, moved);
      steps.push({ symbol: c, states: cl.states, used: used.concat(cl.used) });
    });
    const accepted = steps[steps.length - 1].states.some((s) => m.accepting.includes(s));
    return { symbols, steps, accepted };
  }

  const api = { EPS, parse, simulate, closure };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FSM = api;
})(this);
