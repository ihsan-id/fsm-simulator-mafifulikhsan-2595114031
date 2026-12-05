/* Menggambar diagram state sebagai SVG (tanpa library eksternal). */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const R = 26;

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (parent) parent.appendChild(node);
    return node;
  }

  function draw(container, m) {
    const n = m.states.length;
    const ring = n === 1 ? 0 : Math.max(120, (n * 105) / (2 * Math.PI));
    const size = 2 * (ring + 120);
    const c = size / 2;
    const pos = new Map(m.states.map((s, i) => {
      const angle = Math.PI + (2 * Math.PI * i) / n;
      return [s, { x: c + ring * Math.cos(angle), y: c + ring * Math.sin(angle) }];
    }));

    // Gabungkan transisi dengan asal dan tujuan sama menjadi satu panah.
    const edges = new Map();
    m.delta.forEach((row, from) => row.forEach((targets, sym) => targets.forEach((to) => {
      const key = JSON.stringify([from, to]);
      if (!edges.has(key)) edges.set(key, { from, to, symbols: [] });
      edges.get(key).symbols.push(sym);
    })));

    container.textContent = '';
    const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, role: 'img', 'aria-label': 'Diagram state mesin' }, container);
    svg.style.maxHeight = '560px';
    const defs = el('defs', {}, svg);
    [['arrow', '#6b778a'], ['arrow-on', '#1f6feb']].forEach(([id, color]) => {
      const marker = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs);
      el('path', { d: 'M0 0L10 5L0 10z', fill: color }, marker);
    });

    const edgeEls = new Map();
    edges.forEach((e, key) => {
      const g = el('g', { class: 'edge' }, svg);
      const path = el('path', { 'marker-end': 'url(#arrow)' }, g);
      const label = el('text', {}, g);
      label.textContent = e.symbols.join(',');
      edgeEls.set(key, { g, path, label, e });
    });

    const startG = el('g', { class: 'edge' }, svg);
    const startPath = el('path', { 'marker-end': 'url(#arrow)' }, startG);

    const nodeEls = new Map();
    m.states.forEach((s) => {
      const g = el('g', { class: 'node', 'data-state': s }, svg);
      el('circle', { r: R }, g);
      if (m.accepting.includes(s)) el('circle', { r: R - 5 }, g);
      el('text', {}, g).textContent = s;
      nodeEls.set(s, g);
    });

    // Arah "keluar" sebuah state: menjauhi pusat diagram.
    function outward(p) {
      const dx = p.x - c, dy = p.y - c;
      const d = Math.hypot(dx, dy);
      return d < 1 ? { x: 0, y: -1 } : { x: dx / d, y: dy / d };
    }
    const rotate = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
    const along = (p, v, d) => ({ x: p.x + v.x * d, y: p.y + v.y * d });
    const xy = (p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    const place = (t, p) => { t.setAttribute('x', p.x); t.setAttribute('y', p.y); };

    function layout() {
      nodeEls.forEach((g, s) => g.setAttribute('transform', `translate(${xy(pos.get(s))})`));

      edgeEls.forEach(({ path, label, e }) => {
        const a = pos.get(e.from), b = pos.get(e.to);
        if (e.from === e.to) {
          const o = outward(a);
          const p1 = along(a, rotate(o, -0.45), R), p2 = along(a, rotate(o, 0.45), R);
          const c1 = along(a, rotate(o, -0.55), R * 3.4), c2 = along(a, rotate(o, 0.55), R * 3.4);
          path.setAttribute('d', `M${xy(p1)}C${xy(c1)} ${xy(c2)} ${xy(p2)}`);
          place(label, along(a, o, R * 3.25));
          return;
        }
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const normal = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
        const bend = edges.has(JSON.stringify([e.to, e.from])) ? 34 : 14;
        const mid = along({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, normal, bend);
        const toward = (p, q) => {
          const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          return along(p, { x: (q.x - p.x) / d, y: (q.y - p.y) / d }, R);
        };
        const s = toward(a, mid), t = toward(b, mid);
        path.setAttribute('d', `M${xy(s)}Q${xy(mid)} ${xy(t)}`);
        place(label, along({ x: 0.25 * s.x + 0.5 * mid.x + 0.25 * t.x, y: 0.25 * s.y + 0.5 * mid.y + 0.25 * t.y }, normal, 9));
      });

      // Panah state awal diputar agar tidak menimpa self-loop.
      const p = pos.get(m.initial);
      let o = outward(p);
      if (edges.has(JSON.stringify([m.initial, m.initial]))) o = rotate(o, -1.35);
      startPath.setAttribute('d', `M${xy(along(p, o, R + 40))}L${xy(along(p, o, R))}`);
    }

    // Seret state untuk merapikan diagram.
    let dragging = null;
    nodeEls.forEach((g, s) => g.addEventListener('pointerdown', (ev) => {
      dragging = s;
      svg.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    }));
    svg.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const clamp = (v) => Math.min(size - R, Math.max(R, v));
      pos.set(dragging, { x: clamp(pt.x), y: clamp(pt.y) });
      layout();
    });
    ['pointerup', 'pointercancel'].forEach((t) => svg.addEventListener(t, () => (dragging = null)));
    layout();

    return {
      highlight(states, used, verdict) {
        nodeEls.forEach((g, s) => {
          const on = states.includes(s);
          g.classList.toggle('active', on);
          g.classList.toggle('ok', on && verdict === true && m.accepting.includes(s));
          g.classList.toggle('no', on && verdict === false);
        });
        const keys = new Set(used.map((u) => JSON.stringify([u.from, u.to])));
        edgeEls.forEach(({ g, path }, key) => {
          g.classList.toggle('active', keys.has(key));
          path.setAttribute('marker-end', `url(#${keys.has(key) ? 'arrow-on' : 'arrow'})`);
        });
      },
    };
  }

  root.Diagram = { draw };
})(this);
