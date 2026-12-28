(window.NH_APPS = window.NH_APPS || []).push((APPS, NH) => {
  'use strict';
  const { el, $, countTo, every } = NH;
  const setNum = (node, v) => { node.dataset.v = v; node.textContent = v; };
  APPS.hub = (body, idx) => {
    body.classList.add('xh-hub');
    const SITE = [
      { n: '品牌官網', s: '官網', base: 182, at: 869, slow: [], down: [] },
      { n: '購物網站', s: '購物', base: 326, at: 868, slow: [13], down: [] },
      { n: '預約系統', s: '預約', base: 290, at: 869, slow: [22, 23], down: [] },
      { n: '進銷存後台', s: '進銷存', base: 241, at: 867, slow: [5], down: [6] },
    ];
    const STATE = { ok: '正常', slow: '變慢', down: '異常' };
    body.innerHTML = `<div class="xh-wrap">
      <div class="xh-srcs">${SITE.map((x) => `<section class="xh-src">
        <header><b><span class="xh-l">${x.n}</span><span class="xh-s">${x.s}</span></b><span class="xh-ok"><i></i><u></u></span></header>
        <p class="xh-num"><strong></strong><small></small></p>
        <div class="xh-ticks" aria-label="過去 24 小時可用狀態">${'<i></i>'.repeat(24)}</div>
        <footer></footer></section>`).join('')}</div>
      <section class="xh-conv">
        <header><h3>最近事件</h3><span class="xh-pill">待處理 <b></b></span></header>
        <ul></ul>
      </section></div>`;
    const list = $('ul', body), pend = $('.xh-pill b', body);
    const cards = Array.from(body.querySelectorAll('.xh-src'));
    const clock = (t) => `${Math.floor(t / 60) % 24}:${String(t % 60).padStart(2, '0')}`;
    const speed = (i, ms) => {
      const x = SITE[i], num = $('strong', cards[i]), unit = $('small', cards[i]);
      x.ms = ms;
      countTo(num, ms, (v) => { unit.textContent = v >= 1000 ? '秒' : 'ms'; return v >= 1000 ? (v / 1000).toFixed(1) : String(Math.round(v)); });
    };
    const drawSite = (i) => {
      const x = SITE[i];
      cards[i].dataset.state = x.state;
      $('u', cards[i]).textContent = STATE[x.state];
      $('footer', cards[i]).textContent = '最後檢查 ' + clock(x.at);
      Array.from($('.xh-ticks', cards[i]).children).forEach((t, k) => { t.className = x.beats[k]; });
    };
    SITE.forEach((x, i) => {
      x.beats = Array.from({ length: 24 }, (_, k) => (x.down.includes(k) ? '' : x.slow.includes(k) ? 'slow' : 'on'));
      x.state = i === 2 ? 'slow' : 'ok';
      const ms = i === 2 ? 2140 : x.base, num = $('strong', cards[i]);
      x.ms = ms; num.dataset.v = ms;
      num.textContent = ms >= 1000 ? (ms / 1000).toFixed(1) : ms;
      $('small', cards[i]).textContent = ms >= 1000 ? '秒' : 'ms';
      drawSite(i);
    });
    let events = [
      { s: 2, k: '速度', t: '回應時間超過 2 秒', m: 3, u: 2 },
      { s: 0, k: '憑證', t: 'SSL 憑證 21 天後到期', m: 26, u: 1 },
      { s: 1, k: '更新', t: '外掛有安全更新', m: 48, u: 1 },
      { s: 3, k: '備份', t: '每日備份完成', m: 120, u: 0 },
      { s: 0, k: '表單', t: '已處理：聯絡表單送出失敗 2 次', m: 180, u: 0 },
      { s: 1, k: '流量', t: '已處理：流量比平常高 3 倍', m: 300, u: 0 },
    ];
    const pool = [
      [1, '流量', '流量比平常高 3 倍', '', 1], [3, '速度', '回應時間超過 2 秒', 'slow', 1],
      [2, '備份', '每日備份完成', '', 0], [0, '表單', '聯絡表單送出失敗 2 次', 'down', 1],
      [3, '更新', '外掛有安全更新', '', 1], [1, '速度', '回應時間超過 2 秒', 'slow', 1],
      [0, '備份', '每日備份完成', '', 0], [2, '憑證', 'SSL 憑證 21 天後到期', '', 1],
    ];
    const ago = (m) => (m < 1 ? '剛剛' : m < 60 ? m + '分鐘前' : Math.round(m / 60) + '小時前');
    const pending = () => events.filter((c) => c.u).length;
    const draw = (fresh) => {
      list.innerHTML = '';
      events.forEach((c) => {
        const li = el('li', (c.u ? 'is-unread' : '') + (c === fresh ? ' is-new' : ''));
        const b = el('button', '', `<span class="xh-tag">${c.k}</span><span class="xh-main"><strong>${SITE[c.s].n}</strong><span>${c.t}</span></span><time>${ago(c.m)}</time><span class="xh-badge">${c.u || ''}</span>`);
        b.type = 'button';
        b.addEventListener('click', () => handle(c));
        li.appendChild(b); list.appendChild(li);
      });
    };
    const recover = (i) => {
      SITE[i].state = 'ok'; speed(i, SITE[i].base); drawSite(i);
    };
    const handle = (c) => {
      if (!c.u) return;
      c.u = 0; c.t = '已處理：' + c.t;
      if ((c.k === '速度' || c.k === '表單') && !events.some((x) => x.u && x.s === c.s && (x.k === '速度' || x.k === '表單'))) recover(c.s);
      draw(); countTo(pend, pending());
    };
    let pi = 0;
    const incoming = () => {
      const [s, k, t, effect, need] = pool[pi++ % pool.length];
      const old = events.find((c) => c.s === s && c.k === k);
      const c = { s, k, t, m: 0, u: need ? (old ? old.u : 0) + 1 : 0 };
      events.forEach((x) => { x.m += 1; });
      events = [c, ...events.filter((x) => x !== old)].slice(0, 7);
      const x = SITE[s];
      if (effect) x.state = effect;
      x.at = Math.max(...SITE.map((v) => v.at)) + 1;
      x.beats.shift(); x.beats.push(effect === 'slow' ? 'slow' : effect === 'down' ? '' : 'on');
      SITE.forEach((v, i) => {
        const base = v.state === 'slow' ? 2300 : v.base;
        speed(i, Math.round(base * (0.9 + Math.random() * 0.2)));
      });
      drawSite(s);
      cards[s].classList.remove('is-hit'); void cards[s].offsetWidth; cards[s].classList.add('is-hit');
      draw(c); countTo(pend, pending());
    };
    pend.dataset.v = pend.textContent = pending(); draw();
    let n = 0;
    every(idx, 3200, () => {
      n += 1;
      const waiting = events.filter((c) => c.u);
      if (n % 3 === 0 || waiting.length > 5) handle(waiting[waiting.length - 1] || {});
      else incoming();
      SITE.forEach((v, i) => { v.bad = v.state === 'ok' ? 0 : (v.bad || 0) + 1; if (v.bad > 2) { v.bad = 0; recover(i); } });
    }, true);
  };
  APPS.auto = (body, idx) => {
    body.classList.add('xh-auto');
    const NAMES = ['掃到新案', '符合條件', '擬好草稿', '等你確認'];
    const CASES = [['預約系統', 'PRO360', 1], ['商品攝影', 'Tasker', 0], ['進銷存', '信件', 1], ['官網改版', 'LINE', 1], ['社群代操', 'PRO360', 0], ['報表整理', 'Tasker', 1], ['排班系統', 'PRO360', 1], ['訂單後台', '信件', 1]];
    body.innerHTML = `<div class="xh-wrap">
      <header class="xh-head"><h3>內部自動化</h3><span class="xh-pill">今日已送出 <b></b></span></header>
      <div class="xh-board">
        ${NAMES.map((s, i) => `<section class="xh-col${i === 3 ? ' is-you' : ''}"><span class="xh-k">${s}</span><p class="xh-num"><strong data-i="${i}"></strong></p><div class="xh-ticks">${Array.from({ length: 24 }, (_, k) => `<i class="${(k * 7 + i * 5) % 23 === 0 ? '' : k < 9 ? 'old' : 'on'}"></i>`).join('')}</div></section>`).join('')}
        <div class="xh-lane"></div>
      </div></div>`;
    const lane = $('.xh-lane', body), sentEl = $('.xh-pill b', body);
    const nums = [128, 23, 9, 0];
    const numEl = (i) => $(`[data-i="${i}"]`, body);
    let cards = [], ci = 0, sent = 6;
    nums.slice(0, 3).forEach((v, i) => setNum(numEl(i), v));
    setNum(sentEl, sent);
    const at = (s) => cards.filter((c) => c.s === s && !c.gone);
    const layout = () => {
      const h = lane.clientHeight, probe = lane.firstElementChild;
      const ch = probe ? probe.offsetHeight : 0;
      const cap = h && ch ? Math.max(1, Math.floor((h + 6) / (ch + 6))) : 3;
      for (let s = 0; s < 4; s++) {
        at(s).forEach((c, k) => {
          c.node.style.setProperty('--c', s);
          c.node.style.setProperty('--r', Math.min(k, cap - 1));
          c.node.classList.toggle('is-hidden', k >= cap);
        });
      }
    };
    const wait = () => { countTo(numEl(3), at(3).length); };
    const make = (s) => {
      let [t, src, ok] = CASES[ci++ % CASES.length];
      while (s > 0 && !ok) [t, src, ok] = CASES[ci++ % CASES.length];
      const c = { s, ok, gone: false };
      c.node = el('div', 'xh-case', `<b>${t}</b><div><span class="xh-tag">${src}</span><button type="button">確認</button></div>`);
      c.node.dataset.s = s;
      $('button', c.node).addEventListener('click', () => send(c));
      c.node.style.setProperty('--c', s);
      lane.appendChild(c.node); cards.push(c);
      return c;
    };
    const remove = (c, cls) => {
      c.gone = true; c.node.classList.add(cls);
      setTimeout(() => { c.node.remove(); cards = cards.filter((x) => x !== c); layout(); }, 650);
    };
    const send = (c) => {
      if (c.gone || c.s !== 3) return;
      const b = $('button', c.node); b.textContent = '已送出'; b.disabled = true;
      remove(c, 'is-sent');
      sent += 1; countTo(sentEl, sent);
      wait(); layout();
    };
    const move = (c) => {
      c.s += 1; c.node.dataset.s = c.s;
      cards = cards.filter((x) => x !== c); cards.push(c);
      if (c.s < 3) { nums[c.s] += 1; countTo(numEl(c.s), nums[c.s]); } else wait();
      layout();
    };
    [3, 3, 2, 2, 1, 1, 0].forEach(make);
    setNum(numEl(3), at(3).length);
    layout();
    if (window.ResizeObserver) new ResizeObserver(layout).observe(lane);
    let phase = 0;
    const step = () => {
      const p = phase++ % 4;
      if (p === 0) { const c = at(2)[0]; if (c && at(3).length < 3) move(c); }
      else if (p === 1) { const c = at(1)[0]; if (c && at(2).length < 2) move(c); }
      else if (p === 2) {
        const c = at(0)[0]; if (!c) return;
        if (!c.ok) { remove(c, 'is-drop'); layout(); } else if (at(1).length < 2) move(c);
      } else if (at(0).length < 2) {
        make(0); nums[0] += 1; countTo(numEl(0), nums[0]); layout();
      }
    };
    every(idx, 900, step);
    every(idx, 4600, () => { const c = at(3)[0]; if (c && at(3).length > 1) send(c); }, true);
  };
});
