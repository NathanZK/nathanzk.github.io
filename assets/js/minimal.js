// Page enhancements. Without JS the demo figures and the static FEN figure stay as written.

// Figure A: replay plain from-to moves. No castling, en passant or promotion occurs in these two lines.
const chess = {
  orders: [
    {
      name: 'Order A',
      moves: 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3'.split(' '),
      san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'.split(' '),
      counters: ['0 1', '0 1', '0 2', '1 2', '0 3', '0 3', '0 4', '0 4', '1 5', '2 5'],
    },
    {
      name: 'Order B',
      moves: 'e2e4 c7c5 g1f3 d7d6 b1c3 g8f6 d2d4 c5d4 f3d4'.split(' '),
      san: 'e4 c5 Nf3 d6 Nc3 Nf6 d4 cxd4 Nxd4'.split(' '),
      counters: ['0 1', '0 1', '0 2', '1 2', '0 3', '1 3', '2 4', '0 4', '0 5', '0 5'],
    },
  ],
  position(order, ply) {
    const board = {};
    [...'RNBQKBNR'].forEach((piece, i) => {
      const file = 'abcdefgh'[i];
      Object.assign(board, { [file + 1]: 'w' + piece, [file + 2]: 'wP', [file + 7]: 'bP', [file + 8]: 'b' + piece });
    });
    order.moves.slice(0, ply).forEach((move) => {
      board[move.slice(2)] = board[move.slice(0, 2)];
      delete board[move.slice(0, 2)];
    });
    const placement = [8, 7, 6, 5, 4, 3, 2, 1].map((rank) => [...'abcdefgh'].map((file) => {
      const p = board[file + rank];
      return !p ? '1' : p[0] === 'w' ? p[1] : p[1].toLowerCase();
    }).join('').replace(/1+/g, (run) => run.length)).join('/');
    return { board, fields: [placement, ply % 2 ? 'b' : 'w', 'KQkq', '-'], counters: order.counters[ply] };
  },
  same(ply) {
    const [a, b] = chess.orders.map((order) => chess.position(order, ply).fields.join(' '));
    return a === b;
  },
};

// Figure B: the queue's poll rules, free of DOM and clock.
const queueSim = {
  timeout: 6000,
  max: 3,
  start() {
    return { queue: [2, 0, 0, 0, 0].map((deliveries, i) => ({ id: 'm' + (i + 1), deliveries, visibleAt: 0 })), dead: [] };
  },
  status(message, now) {
    if (message.visibleAt > now) return 'held';
    return message.deliveries >= queueSim.max ? 'spent' : 'visible';
  },
  poll(state, now) {
    const moved = state.queue.filter((m) => queueSim.status(m, now) === 'spent');
    const waiting = state.queue.filter((m) => !moved.includes(m));
    const next = waiting.find((m) => queueSim.status(m, now) === 'visible');
    const taken = next && { ...next, deliveries: next.deliveries + 1, visibleAt: now + queueSim.timeout };
    const queue = waiting.map((m) => (m === next ? taken : m));
    return { state: { queue, dead: [...state.dead, ...moved] }, moved, taken };
  },
  remove(state, id) {
    return { ...state, queue: state.queue.filter((m) => m.id !== id) };
  },
};

if (typeof module !== 'undefined') module.exports = { chess, queueSim };

function el(tag, attrs, ...children) {
  const svg = ['svg', 'rect', 'use'].includes(tag);
  const node = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
  node.append(...children);
  return node;
}

function button(text, onClick) {
  const node = el('button', { type: 'button', class: 'btn' }, text);
  node.addEventListener('click', onClick);
  return node;
}

function boardFigure() {
  const fallback = document.querySelector('.fen');
  if (!fallback) return;
  const last = chess.orders[0].moves.length;
  const slider = el('input', { type: 'range', id: 'ply', min: 0, max: last, value: last });
  const output = el('output', { for: 'ply' });
  const previous = button('Previous', () => show(+slider.value - 1));
  const next = button('Next', () => show(+slider.value + 1));
  slider.addEventListener('input', () => show(+slider.value));

  const sides = chess.orders.map((order) => {
    const moves = order.san.map((san, i) => el('span', null, (i % 2 ? '' : i / 2 + 1 + '. ') + san));
    const svg = el('svg', { viewBox: '0 0 360 360', role: 'img', class: 'board' });
    const fen = el('p', { class: 'fields' });
    const node = el('div', null,
      el('p', { class: 'order' }, order.name),
      el('p', { class: 'moves' }, ...moves.flatMap((move) => [move, ' '])),
      svg, fen);
    return { order, moves, svg, fen, node };
  });
  const result = el('p', { class: 'result', 'aria-live': 'polite' });

  function draw(side, ply) {
    const { board, fields, counters } = chess.position(side.order, ply);
    const move = ply ? side.order.moves[ply - 1] : '';
    const marked = [move.slice(0, 2), move.slice(2)];
    const squares = [];
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const name = 'abcdefgh'[f] + (r + 1);
        const at = { x: f * 45, y: (7 - r) * 45, width: 45, height: 45 };
        squares.push(el('rect', { ...at, fill: (f + r) % 2 ? '#d0e7d6' : '#417857' }));
        if (marked.includes(name)) squares.push(el('rect', { ...at, class: 'last' }));
        if (board[name]) pieces.push(el('use', { ...at, href: 'assets/chessprobe/pieces.svg#' + board[name] }));
      }
    }
    side.svg.replaceChildren(...squares, ...pieces);
    const where = ply ? `position after move ${ply} of ${last}, ${side.order.san[ply - 1]}` : 'starting position';
    side.svg.setAttribute('aria-label', `${side.order.name}: ${where}`);
    side.moves.forEach((node, i) => { node.className = i === ply - 1 ? 'current' : i >= ply ? 'ahead' : ''; });

    const labels = ['pieces', 'side to move', 'castling', 'en passant', 'move counters, ignored'];
    side.fen.replaceChildren(...[...fields, counters].flatMap((value, i) => {
      let parts = [value];
      if (i === 0) parts = value.split('/').flatMap((rank, n) => (n ? ['/', el('wbr'), rank] : [rank]));
      if (i === 4) parts = [el('s', null, value)];
      const field = el('span', { class: 'field' },
        el('span', { class: 'value' }, ...parts), ' ',
        el('span', { class: 'label' }, labels[i]));
      return [field, ' '];
    }));
  }

  function show(ply) {
    ply = Math.min(last, Math.max(0, ply));
    slider.value = ply;
    output.textContent = `${ply} of ${last}`;
    previous.setAttribute('aria-disabled', ply === 0);
    next.setAttribute('aria-disabled', ply === last);
    sides.forEach((side) => draw(side, ply));
    const same = chess.same(ply);
    result.textContent = same ? 'Same position' : 'Different positions';
    result.classList.toggle('same', same);
  }

  fallback.hidden = true;
  fallback.closest('.row').append(el('figure', { class: 'sim boards' },
    el('div', { class: 'controls' }, el('label', { for: 'ply' }, 'Move'), slider, output, previous, next),
    result,
    el('div', { class: 'pair' }, ...sides.map((side) => side.node)),
    el('figcaption', null, 'The two move orders end in the same position. Only their move counters differ, and ChessProbe ignores those.')));
  show(last);
}

function queueFigure() {
  const article = [...document.querySelectorAll('#projects article')].find((a) => a.querySelector('h3').textContent === 'Simple MQ');
  if (!article) return;
  let state;
  let rows;
  let timer = null;
  const body = el('tbody');
  const dead = el('ul');
  const status = el('p', { class: 'status', 'aria-live': 'polite' });
  const poll = button('Poll', () => {
    const { state: after, moved, taken } = queueSim.poll(state, Date.now());
    state = after;
    const said = moved.map((m) => `${m.id} moved to the dead-letter list.`);
    said.push(taken ? `${taken.id} delivered, ${taken.deliveries} of ${queueSim.max}.` : 'No message is available.');
    status.textContent = 'Polled: ' + said.join(' ');
    update();
  });
  poll.classList.add('primary');
  const reset = button('Reset', () => { build(); status.textContent = 'Reset to the start.'; });

  function build() {
    state = queueSim.start();
    rows = new Map(state.queue.map(({ id }) => {
      const text = el('span');
      const fill = el('span');
      const bar = el('span', { class: 'bar', 'aria-hidden': 'true' }, fill);
      const deliveries = el('td');
      const remove = button('Delete', () => {
        state = queueSim.remove(state, id);
        status.textContent = `${id} deleted: the consumer finished.`;
        poll.focus();
        update();
      });
      remove.setAttribute('aria-label', 'Delete ' + id);
      const tr = el('tr', null, el('th', { scope: 'row' }, id), el('td', null, text, bar), deliveries, el('td', null, remove));
      return [id, { tr, text, bar, fill, deliveries, remove }];
    }));
    body.replaceChildren(...[...rows.values()].map((row) => row.tr));
    update();
  }

  // Rows are updated in place, so keyboard focus survives the countdown.
  function update() {
    const now = Date.now();
    rows.forEach((row, id) => {
      const message = state.queue.find((m) => m.id === id);
      if (!message) { row.tr.remove(); return; }
      const kind = queueSim.status(message, now);
      const left = message.visibleAt - now;
      row.tr.className = kind;
      row.text.textContent = { held: `Held, ${Math.ceil(left / 1000)} s`, spent: 'Out of attempts, waiting for a poll', visible: 'Visible' }[kind];
      row.deliveries.textContent = `${message.deliveries} of ${queueSim.max}`;
      row.bar.hidden = kind !== 'held';
      row.fill.style.width = kind === 'held' ? (left / queueSim.timeout) * 100 + '%' : '100%';
      if (kind !== 'held' && row.remove === document.activeElement) poll.focus();
      row.remove.hidden = kind !== 'held';
    });
    const letters = state.dead.map((m) => el('li', null, `${m.id}, ${m.deliveries} of ${queueSim.max}`));
    dead.replaceChildren(...(letters.length ? letters : [el('li', { class: 'none' }, 'Empty')]));
    const held = state.queue.some((m) => queueSim.status(m, now) === 'held');
    if (held && !timer) timer = setInterval(update, 250);
    if (!held && timer) { clearInterval(timer); timer = null; }
  }

  const head = el('tr', null, ...['Message', 'State', 'Deliveries', 'Action'].map((name) => el('th', { scope: 'col' }, name)));
  article.querySelector('.built').after(el('figure', { class: 'sim queue wide' },
    el('figcaption', null, "A simulation of the queue's rules, not a live connection."),
    el('p', { class: 'settings' }, `Visibility timeout ${queueSim.timeout / 1000} s, at most ${queueSim.max} deliveries.`),
    el('div', { class: 'controls' }, poll, reset),
    status,
    el('div', { class: 'lists' },
      el('table', null, el('thead', null, head), body),
      el('div', { class: 'dead' }, el('p', null, 'Dead-letter list'), dead))));
  build();
  status.textContent = 'Poll to deliver the oldest message. m1 has one delivery left.';
}

// Upgrades the four stacked demo figures to ARIA tabs.
function demoTabs() {
  const demo = document.querySelector('.demo');
  if (!demo) return;
  const panels = [...demo.querySelectorAll('.step')];
  const list = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'ChessProbe walkthrough' });

  const tabs = panels.map((panel, i) => {
    const name = panel.querySelector('.step-name');
    const tab = el('button', { type: 'button', id: 'tab-' + panel.id, role: 'tab', 'aria-controls': panel.id }, name.textContent);
    tab.addEventListener('click', () => select(i));
    name.hidden = true;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    return list.appendChild(tab);
  });

  function select(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
  }

  list.addEventListener('keydown', (event) => {
    const last = tabs.length - 1;
    const at = tabs.indexOf(event.target);
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    tabs[next].focus();
  });

  // Fetch the hidden screens once someone reaches for the tabs, so switching does not blank.
  const preload = () => demo.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
  list.addEventListener('pointerenter', preload, { once: true });
  list.addEventListener('focusin', preload, { once: true });

  demo.prepend(list);
  select(0);
}

if (typeof document !== 'undefined') {
  demoTabs();
  boardFigure();
  queueFigure();
}
