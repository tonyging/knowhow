(() => {
  'use strict';
  const d = document;
  const $ = (s, r = d) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const nt = (n) => 'NT$' + Math.round(n).toLocaleString('en-US');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const countTo = (node, to, fmt = (v) => String(Math.round(v))) => {
    const from = +node.dataset.v || 0; node.dataset.v = to;
    if (reduce || from === to) { node.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 600;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); node.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  let cur = 0;
  const tickers = [];
  let touched = false;
  const vis = new Set();
  const every = (idx, ms, fn, demoOnly) => tickers.push(setInterval(() => { if (d.hidden || !vis.has(idx)) return; if (demoOnly && touched && idx === cur) return; fn(); }, ms));
  const W = [
    { id: 'pay', zone: 'real', name: '結帳紅利換算', short: '結帳換算', url: 'shop.demo ／ 結帳', tag: '客戶案例・匿名', what: '運動用品網路商店結帳改版', extra: '找出加價規格才會多折的根因', day: '2 天上測試站' },
    { id: 'hub', zone: 'real', name: '網站維運監控', short: '維運監控', url: 'ops.demo ／ 監控', tag: '自己每天在用', what: '各平台訊息收進同一個收件匣', extra: '代送訊息只送一次，不重複打擾客人', day: '3 天' },
    { id: 'auto', zone: 'real', name: '接案自動化', short: '自動化', url: 'auto.demo ／ 流水線', tag: '自己每天在用', what: '自動掃案、過濾、擬稿', extra: '同一案只處理一次，新案優先', day: '5 天' },
    { id: 'erp', zone: 'real', name: '進銷存', short: '進銷存', url: 'erp.demo ／ 今日', tag: '去識別化示範', dim: true, what: '訂單、出貨、庫存連在一起', extra: '老闆沒開口的月報，一起附上', tbc: true, day: '2 天出示範版' },
    { id: 'legacy', zone: 'real', name: '舊系統升級', short: '舊系統升級', url: 'legacy.demo ／ 訂單', tag: '示範', dim: true },
    { id: 'pos', zone: 'real', name: '預約・排班・業績', tile: '預約排班業績', short: '預約排班', url: 'pos.demo ／ 今天', tag: '我們做的系統', dim: true, what: '店家每天開著用的後台', extra: '儲值本金和贈送分開記，退費好算', day: '1 天出可點的預覽' },
    { id: 'book', zone: 'tpl', name: '預約＋店家後台', tile: '預約＋後台', short: '預約', url: 'booking.demo', price: 'NT$45,000 起', what: '客人自己選時段，店家後台收單', day: '3～5 個工作天起', tbc: true },
    { id: 'shop', zone: 'tpl', name: '購物網站', short: '購物', url: 'store.demo ／ 購物車', price: 'NT$25,000 起', what: '商品、購物車、結帳、後台', day: '3～5 個工作天起', tbc: true },
    { id: 'web', zone: 'tpl', name: '品牌官網', short: '官網', url: 'brand.demo', price: 'NT$6,000 起', what: '做到 AI 搜尋讀得懂', day: '2 天' },
    { id: 'line', zone: 'tpl', name: 'LINE 官方帳號', short: 'LINE', url: 'line.demo ／ 圖文選單', price: 'NT$10,000 起', what: '圖文選單、歡迎訊息、關鍵字回覆', day: '2～3 天' },
  ];
  const APPS = {
    pos(body, idx) {
      body.classList.add('ap-pos');
      const staff = ['Mia', 'Yun', 'Kai'], hours = [10, 11, 12, 13, 14, 15, 16, 17];
      const menu = [['凝膠美甲', 1200], ['美睫嫁接', 1500], ['手部保養', 800], ['卸甲重做', 1600]];
      const pre = { '0-10': 0, '0-11': 0, '0-14': 1, '1-10': 2, '1-13': 1, '2-11': 3, '2-15': 0 };
      let rev = 0, cnt = 0, mi = 0;
      body.innerHTML = `<div class="ap-kpis">
          <div class="ap-card is-main"><span class="ap-k">今日業績</span><b class="ap-num" id="posRev">NT$0</b></div>
          <div class="ap-card"><span class="ap-k">預約</span><b class="ap-num" id="posCnt">0</b></div>
          <div class="ap-card"><span class="ap-k">空檔</span><b class="ap-num" id="posFree">0</b></div>
          <span class="ap-hint">點空檔排一筆</span>
        </div><div class="ap-cal" id="posCal"></div>`;
      const cal = $('#posCal', body);
      cal.appendChild(el('span'));
      staff.forEach((s) => cal.appendChild(el('span', 'h', s)));
      const free = [];
      const sync = () => {
        countTo($('#posRev', body), rev, nt); countTo($('#posCnt', body), cnt);
        countTo($('#posFree', body), staff.length * hours.length - cnt);
      };
      const book = (btn, m, fresh) => {
        btn.classList.add('is-on'); if (fresh) btn.classList.add('is-new');
        btn.innerHTML = `<span>${menu[m][0]}</span><em>${menu[m][1].toLocaleString('en-US')}</em>`;
        btn.disabled = true; rev += menu[m][1]; cnt += 1;
        const i = free.indexOf(btn); if (i > -1) free.splice(i, 1);
      };
      hours.forEach((h) => {
        cal.appendChild(el('span', 't', h + ':00'));
        staff.forEach((_, si) => {
          const b = el('button', 'ap-slot'); b.type = 'button'; b.setAttribute('aria-label', `${staff[si]} ${h}:00 空檔`);
          cal.appendChild(b); free.push(b);
          const k = `${si}-${h}`;
          if (k in pre) book(b, pre[k], false);
          b.addEventListener('click', () => { book(b, mi++ % menu.length, true); sync(); });
        });
      });
      sync();
      every(idx, 4200, () => { if (free.length > 8) { book(free[Math.floor(Math.random() * free.length)], mi++ % menu.length, true); sync(); } });
    },
    hub(body, idx) {
      body.classList.add('ap-hub');
      const pool = [
        ['LINE', '林小姐', '美甲店想做線上預約，大概多少？'], ['平台', '案主 A', '需要訂單管理後台，預算十萬內'],
        ['信箱', '陳先生', '附上規格書，請協助報價'], ['表單', '周小姐', '官網改版，想先看示範'],
        ['LINE', '張老闆', 'POS 可以接發票機嗎？'], ['平台', '案主 B', 'Excel 報表想改成自動產生'],
        ['表單', '吳小姐', '購物網站要超商取貨付款'], ['信箱', '黃經理', '舊系統升級，資料要搬過來'],
      ];
      const colors = { LINE: '#0E7A55', 平台: '#17201B', 信箱: '#8A6D3B', 表單: '#3F6C8F' };
      const f = { 新詢問: 24, 已回覆: 18, 報價中: 9, 成交: 4 }, mix = { LINE: 11, 平台: 7, 信箱: 3, 表單: 3 };
      body.innerHTML = `<div class="ap-list" id="hubList"></div>
        <div class="ap-card ap-fun"><span class="ap-k">來源漏斗（示範資料）</span>
          ${Object.keys(f).map((k) => `<div class="ap-bar"><span>${k}</span><i data-k="${k}"></i><b class="ap-num" data-n="${k}">0</b></div>`).join('')}
          <span class="ap-k">來源</span><div class="ap-mix">${Object.keys(mix).map((k) => `<i data-m="${k}" style="background:${colors[k]}"></i>`).join('')}</div>
        </div>`;
      const list = $('#hubList', body);
      const sync = () => {
        Object.keys(f).forEach((k) => { $(`[data-k="${k}"]`, body).style.width = (f[k] / f.新詢問 * 100) + '%'; countTo($(`[data-n="${k}"]`, body), f[k]); });
        Object.keys(mix).forEach((k) => { $(`[data-m="${k}"]`, body).style.flexGrow = mix[k]; });
      };
      let pi = 0;
      const push = (fresh) => {
        const [s, n, t] = pool[pi++ % pool.length];
        const b = el('button', 'ap-card ap-msg' + (fresh ? ' is-new' : ''), `<i class="ap-src" data-s="${s}">${s}</i><div><b>${n}</b><span>${t}</span></div><em class="ap-st">待回覆</em>`);
        b.type = 'button'; b.style.fontStyle = 'normal';
        b.addEventListener('click', () => { const st = $('.ap-st', b); if (st.classList.contains('is-done')) return; st.classList.add('is-done'); st.textContent = '已回覆'; f.已回覆 += 1; sync(); });
        list.prepend(b);
        while (list.children.length > 5) list.lastChild.remove();
        if (fresh) { f.新詢問 += 1; mix[s] += 1; sync(); }
      };
      for (let i = 0; i < 4; i++) push(false);
      sync();
      every(idx, 2600, () => push(true));
    },
    auto(body, idx) {
      body.classList.add('ap-auto');
      const names = ['掃到', '符合', '擬稿', '等你確認'];
      const n = [0, 0, 0, 0];
      const cases = [['美甲店預約系統', 1], ['短影音剪輯', 0], ['Excel 報表自動化', 1], ['Logo 設計', 0], ['庫存管理系統', 1], ['商品攝影', 0], ['形象官網改版', 1], ['社群代操', 0], ['舊系統升級', 1], ['App 介面設計', 0]];
      body.innerHTML = `<div class="ap-sta">${names.map((s, i) => `<div class="ap-card"><span class="ap-k">${s}</span><b class="ap-num" data-i="${i}">0</b></div>`).join('')}</div>
        <div class="ap-belt" id="belt"></div><div class="ap-log" id="log"></div>`;
      const belt = $('#belt', body), log = $('#log', body);
      const bump = (i) => { n[i] += 1; countTo($(`[data-i="${i}"]`, body), n[i]); };
      const say = (t) => { log.prepend(el('p', '', t)); while (log.children.length > 3) log.lastChild.remove(); };
      const pos = ['12.5%', '37.5%', '62.5%', '87.5%'];
      let ci = 0;
      const run = () => {
        const [title, ok] = cases[ci++ % cases.length];
        const p = el('span', 'ap-pip', title); belt.appendChild(p);
        const at = (ms, fn) => setTimeout(fn, reduce ? ms / 4 : ms);
        requestAnimationFrame(() => { p.style.left = pos[0]; bump(0); });
        at(1000, () => {
          p.style.left = pos[1];
          at(900, () => {
            if (!ok) { p.classList.add('is-drop'); say(`略過：${title}（不接的類型）`); at(700, () => p.remove()); return; }
            bump(1); p.classList.add('is-go'); p.style.left = pos[2];
            at(1000, () => { bump(2); p.style.left = pos[3]; at(1000, () => { bump(3); say(`擬好：${title}　等你確認`); p.style.opacity = 0; at(600, () => p.remove()); }); });
          });
        });
      };
      run();
      every(idx, 1500, run);
    },
    erp(body, idx) {
      body.classList.add('ap-erp');
      const stock = { 軸承座: [120, 200], 傳動軸: [64, 160], 密封環: [300, 400] };
      const orders = [['SO-1042', '軸承座', 40], ['SO-1043', '傳動軸', 30], ['SO-1044', '密封環', 120], ['SO-1045', '軸承座', 50]];
      body.innerHTML = `<div class="ap-ord" id="ord"></div><div class="ap-card ap-stock" id="stk"></div>`;
      const ord = $('#ord', body), stk = $('#stk', body);
      const drawStock = () => {
        stk.innerHTML = Object.keys(stock).map((k) => {
          const [q, max] = stock[k], low = q / max < 0.3;
          return `<div class="ap-sk${low ? ' is-low' : ''}"><header><span>${k}</span><span class="ap-num">${q}</span></header><div class="bar"><i style="width:${q / max * 100}%"></i></div>${low ? '<small>低於安全量，已列入補貨</small>' : ''}</div>`;
        }).join('');
      };
      const setStock = () => {
        Array.from(stk.children).forEach((node, i) => {
          const k = Object.keys(stock)[i], [q, max] = stock[k], low = q / max < 0.3;
          $('.bar i', node).style.width = (q / max * 100) + '%'; $('.ap-num', node).textContent = q;
          node.classList.toggle('is-low', low);
          if (low && !$('small', node)) node.appendChild(el('small', '', '低於安全量，已列入補貨'));
        });
      };
      const draw = () => {
        ord.innerHTML = '';
        orders.forEach(([no, item, qty]) => {
          const row = el('div', 'ap-card ap-row', `<code>${no}</code><b>${item}</b><span class="ap-num">×${qty}</span>`);
          const b = el('button', 'ap-btn', '出貨'); b.type = 'button';
          b.addEventListener('click', () => { stock[item][0] -= qty; b.disabled = true; b.textContent = '已出貨'; row.classList.add('is-done'); setStock(); });
          row.appendChild(b); ord.appendChild(row);
        });
      };
      draw(); drawStock();
      every(idx, 3800, () => {
        const b = $('.ap-btn:not([disabled])', ord); if (b) { b.click(); return; }
        stock.軸承座[0] = 120; stock.傳動軸[0] = 64; stock.密封環[0] = 300; draw(); drawStock();
      });
    },
    pay(body) {
      body.classList.add('ap-pay');
      const base = 1200, add = 300; let up = true, pts = 200;
      body.innerHTML = `<div class="ap-ctl">
          <div><span class="ap-k">規格</span><div class="ap-seg">
            <button type="button" data-up="0" aria-pressed="false">一般款<small>NT$1,200</small></button>
            <button type="button" data-up="1" aria-pressed="true">加價款<small>＋NT$300</small></button></div></div>
          <div><label><span>使用紅利</span><span class="ap-num" id="payPts">200 點</span></label>
            <input type="range" id="payRange" min="0" max="400" step="50" value="200" aria-label="使用紅利點數"></div>
          <span class="ap-note">金額為示意，不是該案實際數字</span>
        </div>
        <div class="ap-card ap-rec">
          <p><span>小計</span><b class="ap-num" id="paySub"></b></p>
          <p><span>紅利折抵</span><b class="ap-num" id="payOff"></b></p>
          <p class="tot"><span>應付</span><b class="ap-num" id="payTot"></b></p>
          <div class="ap-old" id="payOld"><span>改之前會多折</span><s id="payOldV"></s></div>
        </div>`;
      const sync = () => {
        const sub = base + (up ? add : 0), off = Math.min(pts, sub), wrong = Math.round(off * (base + add) / base);
        $('#payPts', body).textContent = pts + ' 點';
        countTo($('#paySub', body), sub, nt); countTo($('#payOff', body), off, (v) => '−' + nt(v)); countTo($('#payTot', body), sub - off, nt);
        const old = $('#payOld', body); old.hidden = !(up && off > 0);
        $('#payOldV', body).textContent = `折 ${nt(wrong)}（多 ${nt(wrong - off)}）`;
        body.querySelectorAll('[data-up]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.up === '1') === up)));
      };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-up]'); if (b) { up = b.dataset.up === '1'; sync(); } });
      $('#payRange', body).addEventListener('input', (e) => { pts = +e.target.value; sync(); });
      $('#payRange', body).addEventListener('pointerdown', (e) => e.stopPropagation());
      sync();
    },
    book(body, idx) {
      body.classList.add('ap-book');
      const sv = [['凝膠美甲', 1200], ['美睫嫁接', 1500], ['手部保養', 800]], ts = ['10:00', '11:30', '13:00', '14:30', '16:00', '17:30'];
      let si = 0, ti = 2, n = 3; let taken = [0, 3];
      body.innerHTML = `<div class="ap-chips">${sv.map((v, i) => `<button type="button" data-s="${i}">${v[0]}</button>`).join('')}</div>
        <div class="ap-times">${ts.map((t, i) => `<button type="button" data-t="${i}">${t}</button>`).join('')}</div>
        <div class="ap-card ap-sum"><div><span id="bkSum"></span><small>今天已預約 <b id="bkN"></b> 位</small></div><button type="button" class="ap-btn" id="bkGo">確認預約</button></div>`;
      const sync = () => {
        body.querySelectorAll('[data-s]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === si)));
        body.querySelectorAll('[data-t]').forEach((b, i) => { b.disabled = taken.includes(i); b.setAttribute('aria-pressed', String(i === ti)); });
        $('#bkSum', body).textContent = `${sv[si][0]}　${ts[ti]}　${nt(sv[si][1])}`;
        $('#bkN', body).textContent = n;
      };
      const nextFree = () => { for (let k = 1; k <= ts.length; k++) { const i = (ti + k) % ts.length; if (!taken.includes(i)) return i; } return -1; };
      const confirm = () => { taken.push(ti); n += 1; let f = nextFree(); if (f < 0) { taken = [0, 3]; n = 3; f = 2; } ti = f; sync(); };
      body.addEventListener('click', (e) => {
        const s = e.target.closest('[data-s]'), t = e.target.closest('[data-t]');
        if (s) { si = +s.dataset.s; sync(); } else if (t && !t.disabled) { ti = +t.dataset.t; sync(); } else if (e.target.closest('#bkGo')) confirm();
      });
      sync();
      let k = 0;
      every(idx, 2400, () => { k += 1; if (k % 3 === 0) confirm(); else { si = (si + 1) % sv.length; sync(); } }, true);
    },
    shop(body, idx) {
      body.classList.add('ap-shop');
      const items = [['手沖濾杯', 680], ['濾紙 100 入', 120], ['淺焙豆 半磅', 450]], q = [1, 0, 0], FREE = 1000;
      body.innerHTML = `<div class="ap-items">${items.map((v, i) => `<div class="ap-card ap-item"><b>${v[0]}</b><span class="ap-num">${nt(v[1])}</span><div class="ap-qty"><button type="button" data-d="-1" data-i="${i}" aria-label="減少 ${v[0]}">−</button><span data-q="${i}">0</span><button type="button" data-d="1" data-i="${i}" aria-label="增加 ${v[0]}">＋</button></div></div>`).join('')}</div>
        <div class="ap-card ap-cart"><p><span>小計</span><b class="ap-num" id="shSub"></b></p><div class="ap-ship"><i id="shBar"></i></div><small id="shMsg"></small></div>`;
      const sync = () => {
        const sub = items.reduce((a, v, i) => a + v[1] * q[i], 0);
        q.forEach((n, i) => { $(`[data-q="${i}"]`, body).textContent = n; });
        countTo($('#shSub', body), sub, nt);
        $('#shBar', body).style.width = Math.min(100, sub / FREE * 100) + '%';
        $('#shMsg', body).textContent = sub >= FREE ? '已達免運' : `再 ${nt(FREE - sub)} 免運`;
      };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const i = +b.dataset.i; q[i] = Math.max(0, q[i] + (+b.dataset.d)); sync(); });
      sync();
      let k = 0;
      every(idx, 2200, () => { k += 1; if (k % 5 === 0) { q[0] = 1; q[1] = 0; q[2] = 0; } else q[k % 3] += 1; sync(); }, true);
    },
    web(body, idx) {
      body.classList.add('ap-web');
      const tabs = [['首頁', 'top'], ['商品', 'center'], ['門市', 'bottom']];
      body.innerHTML = `<div class="ap-tabs">${tabs.map((t, i) => `<button type="button" data-p="${i}">${t[0]}</button>`).join('')}</div>
        <div class="ap-card ap-site"><img src="img/work-coffee.webp" alt="品牌官網示範畫面"><span>示範</span></div>`;
      let p = 0;
      const sync = () => { body.querySelectorAll('[data-p]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === p))); $('img', body).style.objectPosition = tabs[p][1]; };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { p = +b.dataset.p; sync(); } });
      sync();
      every(idx, 3000, () => { p = (p + 1) % tabs.length; sync(); }, true);
    },
    line(body, idx) {
      body.classList.add('ap-line');
      const reply = {
        服務: '網站、LINE 預約、店家系統、自動化小工具。', 作品: '預約、購物、品牌官網三個示範站，都能直接點開試。',
        我要報價: '回答三題，就回你做不做、起價和交期。', 聯絡: '直接在這裡留言就可以。',
      };
      const keys = Object.keys(reply);
      body.innerHTML = `<div class="ap-card ap-chat"><header>諾豪資訊</header>
          <div class="ap-bub" id="bub"><p>您好，點下面選單就能看服務、作品，或直接問價格。</p></div>
          <div class="ap-menu">${keys.map((k) => `<button type="button" data-q="${k}">${k}</button>`).join('')}</div></div>`;
      const bub = $('#bub', body);
      const add = (t, me) => { bub.appendChild(el('p', me ? 'me' : '', t)); while (bub.children.length > 4) bub.firstChild.remove(); };
      const ask = (k) => { add(k, true); setTimeout(() => add(reply[k]), 420); };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) ask(b.dataset.q); });
      let k = 0;
      every(idx, 3400, () => ask(keys[k++ % keys.length]), true);
    },
    legacy(body, idx) {
      body.classList.add('ap-leg');
      const rows = [['SO-1042', '軸承座', 40, '待出貨'], ['SO-1043', '傳動軸', 30, '已出貨'], ['SO-1044', '密封環', 120, '待出貨'], ['SO-1045', '軸承座', 50, '缺料']];
      const code = { 待出貨: '1', 已出貨: '2', 缺料: '9' };
      const old = ['ORD_NO   ITM_CD  QTY  ST', '-------- ------- ---- --'].concat(rows.map((r, i) => `000${1042 + i}  AX-0${i + 1}   ${String(r[2]).padStart(4, '0')} ${code[r[3]].padStart(2, '0')}`)).concat(['', 'F1=查詢 F5=列印 ESC=離開']).join('\n');
      body.innerHTML = `<div class="ap-seg"><button type="button" data-v="old">舊畫面</button><button type="button" data-v="new">新畫面</button></div>
        <div class="ap-oldui" data-p="old"><header>ORDMNT01 訂單維護作業</header><pre>${old}</pre></div>
        <div class="ap-newui" data-p="new">${rows.map((r) => `<div class="ap-card ap-row"><code>${r[0]}</code><b>${r[1]}</b><span class="ap-num">×${r[2]}</span><em class="ap-st${r[3] === '已出貨' ? ' is-done' : ''}" style="font-style:normal">${r[3]}</em></div>`).join('')}</div>`;
      let v = 'old';
      const sync = () => { body.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); body.querySelectorAll('[data-p]').forEach((p) => { p.hidden = p.dataset.p !== v; }); };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { v = b.dataset.v; sync(); } });
      sync();
      every(idx, 2600, () => { v = v === 'old' ? 'new' : 'old'; sync(); }, true);
    },
  };
  const LABEL = { erp: '示範', legacy: '示範', pos: '示範', pay: '我們做的系統', hub: '示範', auto: '自己每天在用', book: '示範', shop: '示範', web: '示範', line: '示範' };
  const TNAME = { auto: '內部自動化' };
  const TAGS = [
    ['ERP進銷存', 'erp'], ['POS店務', 'pos'], ['預約', 'book'], ['網站維運監控', 'hub'], ['內部自動化', 'auto'],
  ];
  const PRI = ['pos', 'hub', 'auto', 'book', 'erp'];
  const frame = $('#frame'), tags = $('#tags'), thumbs = $('#thumbs'), store = el('div'); store.hidden = true; d.body.appendChild(store);
  cur = -1;
  const idxOf = (id) => W.findIndex((w) => w.id === id);
  window.NH = { el, $, nt, countTo, every };
  (window.NH_APPS || []).forEach((f) => f(APPS, window.NH));
  const bodies = W.map((w, i) => { const b = el('div', 'ar-body'); store.appendChild(b); APPS[w.id](b, i); return b; });
  frame.addEventListener('pointerdown', () => { touched = true; });
  const slots = [0, 1, 2].map(() => {
    const t = el('div', 'aw-tile');
    t.innerHTML = '<header><strong></strong><em data-t="dim"></em></header><div class="aw-view" inert><div class="aw-scale"></div></div><button class="aw-open" type="button"><span>放大 →</span></button>';
    thumbs.appendChild(t);
    const o = { t, view: $('.aw-view', t), scale: $('.aw-scale', t), id: null };
    $('.aw-open', t).addEventListener('click', () => showDemo(o.id));
    return o;
  });
  const fit = () => {
    const W0 = innerWidth < 900 ? 320 : 420;
    slots.forEach((o) => {
      const k = o.view.clientWidth / W0; if (!k) return;
      o.scale.style.width = W0 + 'px'; o.scale.style.height = (o.view.clientHeight / k) + 'px'; o.scale.style.transform = `scale(${k})`;
    });
  };
  addEventListener('resize', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe($('#cd'));
  const showDemo = (id) => {
    const i = idxOf(id); if (i < 0 || i === cur) return;
    cur = i; touched = false; vis.clear(); vis.add(i);
    bodies.forEach((b) => store.appendChild(b));
    frame.appendChild(bodies[i]);
    const w = W[i];
    $('#url').textContent = w.url;
    $('#cap').innerHTML = `${TNAME[id] ? TNAME[id] + '：' : ''}${w.name}<em data-t="dim">${LABEL[id]}</em>`;
    Array.from(tags.children).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    PRI.filter((x) => x !== id).slice(0, 3).forEach((x, k) => {
      const o = slots[k], j = idxOf(x);
      o.id = x; o.scale.appendChild(bodies[j]); vis.add(j);
      $('strong', o.t).textContent = TNAME[x] || W[j].short; $('em', o.t).textContent = LABEL[x];
      $('.aw-open', o.t).setAttribute('aria-label', '放大：' + (TNAME[x] || W[j].name));
    });
    fit();
  };
  TAGS.forEach(([t, id]) => {
    const SHORT = { erp: 'ERP', legacy: '舊系統', auto: '自動化', pos: 'POS', hub: '監控', pay: '結帳', book: '預約', shop: '購物', web: '官網', line: 'LINE' };
    const b = el('button', '', `<span class="tg-l">#${t}</span><span class="tg-s">${SHORT[id] || t}</span>`); b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-label', t);
    b.addEventListener('click', () => showDemo(id)); tags.appendChild(b);
  });
  showDemo(new URLSearchParams(location.search).get('demo') || 'erp');
  window.NH_showDemo = showDemo;
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fit);
})();
