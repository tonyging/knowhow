(window.NH_APPS = window.NH_APPS || []).push((APPS, NH) => {
  'use strict';
  const { el, $, nt, countTo, every } = NH;
  const STAFF = [['Mia', '#c4532f'], ['Yun', '#a8841c'], ['Kai', '#2f7350']];
  const SV = [
    ['山茶花美睫', '山茶花', 100, 1780],
    ['單色凝膠', '凝膠', 60, 990],
    ['自然款單根嫁接', '嫁接', 90, 1380],
    ['角蛋白睫毛燙翹', '燙翹', 60, 1000],
  ];
  const GUEST = ['王小姐', '陳小姐', '林小姐', '張小姐', '李小姐', '黃小姐', '吳小姐', '周小姐'];
  const WEEK = '日一二三四五六';
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return { m: d.getMonth() + 1, d: d.getDate(), w: WEEK[d.getDay()] }; };
  APPS.pos = (body, idx) => {
    body.classList.add('xp-pos');
    const HOURS = [11, 12, 13, 14, 15, 16, 17, 18];
    const PRE = [
      [0, 0, 2, 0, 0, 'paid'], [0, 3, 2, 2, 1, 'in'],
      [1, 1, 1, 1, 2, 'paid'], [1, 4, 2, 0, 3, 'booked'],
      [2, 2, 2, 2, 4, 'in'], [2, 6, 1, 3, 5, 'booked'],
    ];
    const ST = { booked: '已預約', in: '已到店', paid: '已結帳' };
    const NEXT = { booked: 'in', in: 'paid', paid: 'booked' };
    const today = day(0);
    body.innerHTML = `
      <nav class="xp-rail" aria-hidden="true"><b>Lumi</b><small>美睫美甲</small><span>今日</span><span class="on">預約</span><span>結帳</span><span>客人</span><span>排班</span></nav>
      <div class="xp-main">
        <div class="xp-top">
          <h3>${today.m} 月 ${today.d} 日<small>（${today.w}）</small></h3>
          <dl class="xp-strip">
            <div><dt>預約</dt><dd class="xp-cnt">0</dd></div>
            <div><dt>空檔</dt><dd class="xp-free">0</dd></div>
            <div class="xp-money"><dt>今日業績</dt><dd class="xp-rev">NT$0</dd></div>
          </dl>
        </div>
        <div class="xp-cal"></div>
      </div>`;
    const cal = $('.xp-cal', body);
    let appts = [], seq = 0, fresh = null;
    const taken = (s, r) => appts.some((a) => a.s === s && r >= a.r && r < a.r + a.len);
    const freeCells = () => { const f = []; STAFF.forEach((_, s) => HOURS.forEach((__, r) => { if (!taken(s, r)) f.push([s, r]); })); return f; };
    const place = (node, col, row, span = 1) => { node.style.gridColumn = String(col); node.style.gridRow = `${row} / span ${span}`; cal.appendChild(node); };
    const render = () => {
      cal.textContent = '';
      place(el('span', 'xp-corner'), 1, 1);
      STAFF.forEach(([n, c], s) => { const h = el('span', 'xp-h', `<i></i>${n}`); h.style.setProperty('--c', c); place(h, s + 2, 1); });
      HOURS.forEach((h, r) => place(el('span', 'xp-t', `${h}:00`), 1, r + 2));
      freeCells().forEach(([s, r]) => {
        const b = el('button', 'xp-slot'); b.type = 'button';
        b.setAttribute('aria-label', `${STAFF[s][0]} ${HOURS[r]}:00 空檔，新增預約`);
        b.addEventListener('click', () => { add(s, r); render(); });
        place(b, s + 2, r + 2);
      });
      appts.forEach((a) => {
        const v = SV[a.sv];
        const b = el('button', `xp-ap is-${a.st}${a === fresh ? ' is-new' : ''}${a.len > 1 ? ' is-tall' : ''}`,
          `<span class="xp-l1"><b>${GUEST[a.g]}</b><em>${ST[a.st]}</em></span><span class="xp-l2"><span class="xp-long">${v[0]}</span><span class="xp-short">${v[1]}</span></span>`);
        b.type = 'button'; b.style.setProperty('--c', STAFF[a.s][1]);
        b.setAttribute('aria-label', `${STAFF[a.s][0]} ${HOURS[a.r]}:00 ${GUEST[a.g]} ${v[0]} ${ST[a.st]}`);
        b.addEventListener('click', () => { a.st = NEXT[a.st]; fresh = null; render(); });
        place(b, a.s + 2, a.r + 2, a.len);
      });
      countTo($('.xp-rev', body), appts.reduce((t, a) => t + SV[a.sv][3], 0), nt);
      countTo($('.xp-cnt', body), appts.length);
      countTo($('.xp-free', body), freeCells().length);
    };
    const add = (s, r) => {
      const sv = seq % SV.length;
      const len = SV[sv][2] > 60 && r + 1 < HOURS.length && !taken(s, r + 1) ? 2 : 1;
      fresh = { s, r, len, sv, g: (6 + seq) % GUEST.length, st: 'booked' };
      appts.push(fresh); seq += 1;
    };
    const reset = () => { appts = PRE.map(([s, r, len, sv, g, st]) => ({ s, r, len, sv, g, st })); seq = 0; fresh = null; };
    reset(); render();
    const ORDER = [[1, 6], [0, 6], [2, 0], [0, 2], [2, 4], [1, 2]];
    every(idx, 2800, () => {
      const next = ORDER.find(([s, r]) => !taken(s, r));
      if (next) add(...next); else reset();
      render();
    }, true);
  };
  APPS.book = (body, idx) => {
    body.classList.add('xp-book');
    const WHO = [['不指定', '#8d7f76'], ...STAFF];
    const TIMES = ['11:00', '12:30', '13:00', '14:00', '15:30', '16:00', '17:30', '19:00'];
    const FULL = [['11:00', '14:00'], ['13:00', '17:30'], ['12:30', '16:00'], ['15:30', '19:00'], ['11:00', '17:30']];
    const DAYS = [1, 2, 3, 4, 5].map(day);
    const STEPS = ['服務', '人員', '時間', '完成'];
    let step, sv, who, dd, tm, timer = 0;
    body.innerHTML = `
      <header class="xp-hd"><b>Lumi</b><span>美睫美甲</span><em>線上預約</em></header>
      <ol class="xp-steps"></ol>
      <div class="xp-wrap"><section class="xp-panel"></section><dl class="xp-picks"></dl></div>`;
    const steps = $('.xp-steps', body), panel = $('.xp-panel', body), picks = $('.xp-picks', body);
    const when = () => `${DAYS[dd].m}/${DAYS[dd].d}（${DAYS[dd].w}）`;
    const go = (n) => { clearTimeout(timer); step = n; render(); };
    const pick = (btn, apply) => {
      apply();
      btn.parentNode.querySelectorAll('[aria-pressed]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
      renderPicks();
      clearTimeout(timer); timer = setTimeout(() => go(step + 1), 260);
    };
    const btn = (cls, html, on, fn) => {
      const b = el('button', cls, html); b.type = 'button';
      if (on !== null) b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => fn(b));
      return b;
    };
    const renderPicks = () => {
      const row = (k, v, to) => `<div><dt>${k}</dt><dd>${v || '—'}</dd>${v && step < 3 && to < step ? `<button type="button" data-to="${to}">改</button>` : '<span></span>'}</div>`;
      picks.innerHTML = row('服務', sv == null ? '' : SV[sv][0], 0)
        + row('人員', who == null ? '' : WHO[who][0], 1)
        + row('時間', tm == null ? '' : `${when()} ${TIMES[tm]}`, 2)
        + `<div class="xp-total"><dt>金額</dt><dd>${sv == null ? '—' : nt(SV[sv][3])}</dd><span></span></div>`;
    };
    picks.addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (b) go(+b.dataset.to); });
    const render = () => {
      steps.textContent = '';
      STEPS.forEach((s, i) => {
        const li = el('li', i < step ? 'is-done' : i === step ? 'is-now' : '');
        const b = btn('', `<i>${i + 1}</i>${s}`, null, () => go(i));
        b.disabled = !(i < step && step < 3);
        li.appendChild(b); steps.appendChild(li);
      });
      body.dataset.step = step;
      panel.textContent = '';
      if (step === 0) {
        const list = el('div', 'xp-opts');
        SV.forEach((v, i) => list.appendChild(btn('xp-opt', `<b>${v[0]}</b><small>${v[2]} 分鐘</small><span>${nt(v[3])}</span>`, sv === i, (b) => pick(b, () => { sv = i; }))));
        panel.append(el('h3', '', '選擇服務'), list);
      } else if (step === 1) {
        const list = el('div', 'xp-opts xp-who');
        WHO.forEach(([n, c], i) => {
          const b = btn('xp-opt', `<i>${i ? n[0] : '✦'}</i><b>${n}</b>`, who === i, (x) => pick(x, () => { who = i; }));
          b.style.setProperty('--c', c); list.appendChild(b);
        });
        panel.append(el('h3', '', '選擇人員'), list);
      } else if (step === 2) {
        const days = el('div', 'xp-days'), slots = el('div', 'xp-times');
        DAYS.forEach((x, i) => days.appendChild(btn('xp-day', `<small>${x.w}</small><b>${x.m}/${x.d}</b>`, dd === i, () => { dd = i; tm = null; render(); })));
        TIMES.forEach((t, i) => {
          const b = btn('xp-time', t, tm === i, (x) => pick(x, () => { tm = i; }));
          b.disabled = FULL[dd].includes(t); slots.appendChild(b);
        });
        panel.append(el('h3', '', '選擇時間'), days, slots);
      } else {
        const done = el('div', 'xp-done', `<i class="xp-seal">✓</i><h3>預約成功</h3>
          <p class="xp-when">${when()}　${TIMES[tm]}</p>
          <p>${SV[sv][0]}<span>${WHO[who][0]}</span></p>
          <p class="xp-price">王小姐・${nt(SV[sv][3])}</p>`);
        done.appendChild(btn('xp-again', '再約一筆', null, () => reset()));
        panel.appendChild(done);
      }
      renderPicks();
    };
    const reset = () => { sv = who = tm = null; dd = 0; go(0); };
    reset();
    let n = 0, hold = 0;
    every(idx, 1700, () => {
      const choose = (sel, i) => { const all = panel.querySelectorAll(sel + ':not(:disabled)'); if (all.length) all[i % all.length].click(); };
      if (step === 0) choose('.xp-opt', n);
      else if (step === 1) choose('.xp-opt', n + 1);
      else if (step === 2) choose('.xp-time', n + 2);
      else if ((hold += 1) > 1) { hold = 0; n += 1; reset(); }
    }, true);
  };
});
