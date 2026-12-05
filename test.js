// Jalankan: node test.js
const assert = require('assert');
const FSM = require('./fsm.js');

const build = (text) => {
  const { machine, errors } = FSM.parse(text);
  assert.deepStrictEqual(errors, []);
  return machine;
};

// Bandingkan simulator dengan regex untuk semua string sampai panjang 8.
function check(machine, regex) {
  let words = [''];
  for (let len = 0; len <= 8; len++) {
    words.forEach((w) => assert.strictEqual(FSM.simulate(machine, w).accepted, regex.test(w), `"${w}"`));
    words = words.flatMap((w) => machine.alphabet.map((a) => w + a));
  }
}

const dfa = build('#states\ne\no\n#initial\ne\n#accepting\ne\n#alphabet\n0\n1\n#transitions\ne:0>e\ne:1>o\no:0>o\no:1>e');
assert.strictEqual(dfa.type, 'DFA');
check(dfa, /^(0*10*1)*0*$/);

const nfa = build('#states\nq0,q1,q2\n#initial\nq0\n#accepting\nq2\n#alphabet\na,b\n#transitions\nq0:a>q0,q1\nq0:b>q0\nq1:b>q2');
assert.strictEqual(nfa.type, 'NFA');
check(nfa, /^[ab]*ab$/);

const enfa = build('#states\ns0\ns1\ns2\n#initial\ns0\n#accepting\ns2\n#alphabet\na\nb\n#transitions\ns0:a>s0\ns0:$>s1\ns1:b>s1\ns1:ε>s2\ns2:$>s0');
assert.strictEqual(enfa.type, 'ε-NFA'); // termasuk siklus epsilon
check(enfa, /^[ab]*$/);

assert.ok(FSM.simulate(dfa, '2').error);
assert.ok(FSM.parse('#states\na\n#initial\nz\n#accepting\n#alphabet\n0\n#transitions\na:5>a\nrusak').errors.length >= 3);
assert.ok(FSM.parse('').errors.length);

console.log('Semua pengujian lulus.');
