(window.NH_APPS = window.NH_APPS || []).push((APPS, NH) => {
  const { el, $, nt, countTo, every } = NH;
  APPS.erp = (body, idx) => {
    body.classList.add('xe-erp');
    const items = [
      { id: 'oil', name: '初榨橄欖油', unit: '桶', qty: 23, safe: 20, max: 60, price: 1650 },
      { id: 'cheese', name: '莫札瑞拉起司', unit: '箱', qty: 34, safe: 25, max: 70, price: 2100 },
      { id: 'chicken', name: '冷凍雞腿排', unit: '箱', qty: 64, safe: 40, max: 120, price: 1480 },
      { id: 'pasta', name: '義大利麵', unit: '箱', qty: 52, safe: 30, max: 90, price: 960 },
      { id: 'tomato', name: '番茄糊罐', unit: '箱', qty: 71, safe: 30, max: 100, price: 720 },
    ];
    const item = (id) => items.find((x) => x.id === id);
    const pool = [
      ['晨光早午餐', 'chicken', 12], ['禾田餐廳', 'oil', 6], ['小巷麵屋', 'pasta', 14], ['河岸食堂', 'cheese', 10],
      ['木盒咖啡', 'tomato', 8], ['轉角披薩', 'cheese', 8], ['山腳小館', 'chicken', 15], ['日日便當', 'oil', 4],
      ['青松早午餐', 'pasta', 9], ['港邊廚房', 'tomato', 12],
    ];
    let seq = 318, pi = 0, shipped = 5, amount = 48600, tick = 0;
    const make = (due, stage) => {
      const [cust, id, qty] = pool[pi++ % pool.length];
      return { no: 'SO-0' + seq++, cust, id, qty, due, stage, done: false };
    };
    const orders = [make('逾期', 2), make('今天', 2), make('今天', 1), make('今天', 1), make('明天', 0), make('明天', 0)];
    const log = [
      { no: 'SO-0317', cust: '港邊廚房', id: 'tomato', qty: 10 },
      { no: 'SO-0316', cust: '青松早午餐', id: 'pasta', qty: 8 },
    ];
    const NAV = [['today', '今日'], ['orders', '訂單'], ['stock', '庫存']];
    body.innerHTML = `<div class="xe-root">
      <nav class="xe-nav" aria-label="主選單">
        <div class="xe-brand"><i>食</i><span>食材進銷存</span></div>
        ${NAV.map(([k, t]) => `<button type="button" data-v="${k}"><span>${t}</span><b data-nav="${k}" hidden></b></button>`).join('')}
      </nav>
      <div class="xe-main">
        <header class="xe-head"><h3></h3><time>${(()=>{const d=new Date();return (d.getMonth()+1)+'/'+d.getDate()+'（'+'日一二三四五六'[d.getDay()]+'）'})()}</time></header>
        <section class="xe-page xe-today" data-page="today">
          <div class="xe-kpis">
            <button type="button" class="xe-kpi" data-v="orders"><span>待出貨</span><p><b data-k="wait">0</b><small>張</small></p></button>
            <button type="button" class="xe-kpi" data-v="orders"><span>逾期未出</span><p><b data-k="late">0</b><small>張</small></p></button>
            <button type="button" class="xe-kpi" data-v="stock"><span>低於安全量</span><p><b data-k="low">0</b><small>項</small></p></button>
            <button type="button" class="xe-kpi xe-money" data-v="orders"><span>今日出貨金額</span><p><b data-k="amt">0</b></p></button>
          </div>
          <div class="xe-cols">
            <div class="xe-card xe-ship"><h4>待出貨</h4><div class="xe-list" data-list="today"></div></div>
            <div class="xe-card xe-inv"><h4>庫存</h4><div class="xe-list" data-list="bars"></div></div>
          </div>
        </section>
        <section class="xe-page" data-page="orders" hidden>
          <div class="xe-tabs" role="tablist">
            <button type="button" role="tab" data-t="wait">待出貨<b data-k="wait2">0</b></button>
            <button type="button" role="tab" data-t="done">已出貨<b data-k="done">0</b></button>
          </div>
          <div class="xe-card xe-table"><div class="xe-list" data-list="orders"></div></div>
        </section>
        <section class="xe-page" data-page="stock" hidden>
          <div class="xe-card xe-table">
            <div class="xe-tr xe-th xe-sr"><span>品名</span><span class="n">結存</span><span class="n">安全量</span><span class="n">差額</span><span class="xe-st">狀態</span></div>
            <div class="xe-list" data-list="stock"></div>
          </div>
        </section>
      </div>
      <div class="xe-toast" role="status"></div>
    </div>`;
    const root = $('.xe-root', body);
    const q = (s) => $(s, root);
    let view = 'today', tab = 'wait', toastT = 0;
    const bars = items.map((it) => {
      const n = el('div', 'xe-bar', `<p><span>${it.name}</span><b></b></p><i><u></u></i><small></small>`);
      q('[data-list="bars"]').appendChild(n); return n;
    });
    const rows = items.map((it) => {
      const n = el('div', 'xe-tr xe-sr', `<span>${it.name}</span><span class="n"><b></b> ${it.unit}</span><span class="n xe-mut">${it.safe}</span><span class="n xe-gap"></span><span class="xe-st"></span>`);
      q('[data-list="stock"]').appendChild(n); return n;
    });
    const toast = (t) => {
      const n = q('.xe-toast'); n.textContent = t; n.classList.add('is-on');
      clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('is-on'), 1900);
    };
    const due = (o) => (o.done ? '<em class="xe-pill ok">已出貨</em>' : `<em class="xe-pill ${o.due === '逾期' ? 'danger' : o.due === '今天' ? 'info' : ''}">${o.due === '逾期' ? '逾期 1 天' : o.due}</em>`);
    const track = (o) => {
      const s = o.done ? 4 : o.stage + 1;
      return `<span class="xe-track">${[0, 1, 2, 3].map((i) => `<i class="${i < s ? 'd' : i === s ? 'a' : ''}"></i>`).join('')}<small>${o.done ? '完成' : ['揀貨', '裝車', '出貨'][o.stage]}</small></span>`;
    };
    const btn = (o) => {
      if (o.done) return '<button type="button" class="xe-btn" disabled>✓</button>';
      if (item(o.id).qty < o.qty) return '<button type="button" class="xe-btn" disabled>缺貨</button>';
      return `<button type="button" class="xe-btn" data-ship="${o.no}" aria-label="出貨 ${o.no}">出貨</button>`;
    };
    const drawOrders = () => {
      q('[data-list="today"]').innerHTML = orders.map((o) => {
        const it = item(o.id);
        return `<div class="xe-order${o.done ? ' is-done' : ''}${o.fresh ? ' is-new' : ''}">
          <div class="xe-who"><p><b>${o.cust}</b>${due(o)}</p><span>${it.name} × ${o.qty} ${it.unit}</span></div>${track(o)}${btn(o)}</div>`;
      }).join('');
      const head = `<div class="xe-tr xe-th xe-or"><span class="xe-no">訂單號</span><span>客戶／品項</span><span class="n">數量</span><span class="xe-st">${tab === 'wait' ? '交期' : '狀態'}</span><span></span></div>`;
      const list = tab === 'wait' ? orders : log;
      q('[data-list="orders"]').innerHTML = head + list.map((o) => {
        const it = item(o.id), done = tab === 'done';
        return `<div class="xe-tr xe-or${o.done && !done ? ' is-done' : ''}"><code class="xe-no">${o.no}</code><span><b>${o.cust}</b><small>${it.name}</small></span><span class="n">${o.qty} ${it.unit}</span>
          <span class="xe-st">${done ? '<em class="xe-pill ok">已出貨</em>' : due(o)}</span>${done ? '<span></span>' : btn(o)}</div>`;
      }).join('');
    };
    const sync = () => {
      let low = 0;
      items.forEach((it, i) => {
        const isLow = it.qty < it.safe; if (isLow) low += 1;
        const bar = bars[i], tr = rows[i];
        bar.classList.toggle('is-low', isLow); tr.classList.toggle('is-low', isLow);
        countTo($('p b', bar), it.qty);
        $('u', bar).style.width = Math.min(100, it.qty / it.max * 100) + '%';
        $('i', bar).style.setProperty('--safe', (it.safe / it.max * 100) + '%');
        const act = `<button type="button" class="xe-link" data-in="${it.id}" aria-label="${it.name} 到貨">到貨</button>`;
        $('small', bar).innerHTML = isLow ? `<span>已列入補貨</span>${act}` : `安全量 ${it.safe} ${it.unit}`;
        countTo($('b', tr), it.qty);
        $('.xe-gap', tr).textContent = isLow ? String(it.qty - it.safe) : '—';
        $('.xe-st', tr).innerHTML = isLow ? `<em class="xe-pill danger">已列入補貨</em>${act}` : '<em class="xe-pill">正常</em>';
      });
      const wait = orders.filter((o) => !o.done), late = wait.filter((o) => o.due === '逾期').length;
      const num = (k, v, tone, fmt) => { const n = q(`[data-k="${k}"]`); countTo(n, v, fmt); n.className = v ? tone : 'zero'; };
      num('wait', wait.length, ''); num('late', late, 'danger'); num('low', low, 'danger'); num('amt', amount, '', nt);
      num('wait2', wait.length, ''); num('done', shipped, '');
      const badge = (k, v, tone) => { const n = q(`[data-nav="${k}"]`); n.textContent = v; n.hidden = !v; n.className = tone; };
      badge('orders', wait.length, ''); badge('stock', low, 'danger');
      drawOrders();
    };
    const show = (v) => {
      view = v;
      q('.xe-head h3').textContent = { today: '今日總覽', orders: '出貨訂單', stock: '庫存' }[v];
      root.querySelectorAll('[data-page]').forEach((p) => { p.hidden = p.dataset.page !== v; });
      root.querySelectorAll('.xe-nav [data-v]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.v === v)));
    };
    const setTab = (t) => {
      tab = t;
      root.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
      drawOrders();
    };
    const ship = (no) => {
      const o = orders.find((x) => x.no === no); if (!o || o.done) return;
      const it = item(o.id); if (it.qty < o.qty) return;
      const wasSafe = it.qty >= it.safe;
      it.qty -= o.qty; o.done = true; o.fresh = false; shipped += 1; amount += o.qty * it.price;
      log.unshift(o); if (log.length > 8) log.pop();
      sync();
      toast(wasSafe && it.qty < it.safe ? `${it.name}低於安全量，已列入補貨` : `${o.no} 已出貨，${it.name} −${o.qty} ${it.unit}`);
      setTimeout(() => {
        orders.splice(orders.indexOf(o), 1);
        const n = make(orders.length > 3 ? '明天' : '今天', 0); n.fresh = true;
        orders.forEach((x) => { x.fresh = false; if (x.stage < 2) x.stage += 1; });
        orders.push(n); sync(); n.fresh = false;
      }, 900);
    };
    const receive = (id) => {
      const it = item(id), add = it.max - it.safe;
      it.qty += add; sync(); toast(`${it.name} 到貨 +${add} ${it.unit}`);
    };
    body.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ship) ship(b.dataset.ship);
      else if (b.dataset.in) receive(b.dataset.in);
      else if (b.dataset.t) setTab(b.dataset.t);
      else if (b.dataset.v) show(b.dataset.v);
    });
    show(view); setTab(tab); sync();
    every(idx, 3400, () => {
      tick += 1;
      const lows = items.filter((it) => it.qty < it.safe);
      const next = orders.find((o) => !o.done && item(o.id).qty >= o.qty);
      if (lows.length && (lows.length > 2 || tick % 4 === 0 || !next)) receive(lows[0].id);
      else if (next) ship(next.no);
    }, true);
  };
});
