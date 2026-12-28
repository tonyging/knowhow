(() => {
  const NEEDS = [
    ['erp', '進銷存／庫存', [
      ['現在庫存是怎麼記的？', ['Excel', '手寫', '其他軟體', '還沒在記']],
      ['現在用的表，方便傳一份給我嗎？', ['有檔案可以傳', '要整理一下', '沒有檔案']],
      ['大概幾個人會用？', ['1～2 人', '3～10 人', '10 人以上', '不確定']],
    ]],
    ['book', '預約排班', [
      ['現在客人是怎麼預約的？', ['LINE 或電話', '紙本或 Excel', '別套系統', '還沒有']],
      ['服務項目或價目表，有檔案可以傳嗎？', ['有檔案可以傳', '要整理一下', '沒有']],
      ['大概幾位人員要排班？', ['只有我', '2～5 位', '6 位以上', '不確定']],
    ]],
    ['pos', '店務 POS', [
      ['現在結帳、記帳是怎麼做的？', ['紙本', 'Excel', '別套系統', '還沒有']],
      ['方便傳一下價目表嗎？', ['有檔案可以傳', '要整理一下', '還沒有']],
      ['店裡大概幾位員工？', ['只有我', '2～5 位', '6 位以上', '不確定']],
    ]],
    ['legacy', '舊系統翻新', [
      ['現在是用什麼在做？', ['自己開發的系統', '買的套裝軟體', 'Excel', '不清楚']],
      ['方便傳幾張現在的畫面給我嗎？', ['可以傳截圖', '要找一下', '不方便傳']],
      ['大概幾個人在用？', ['1～2 人', '3～10 人', '10 人以上', '不確定']],
    ]],
    ['hub', '上線後的維護監控', [
      ['網站或系統，現在是誰在顧？', ['我自己', '公司同事', '外面廠商', '沒人顧']],
      ['方便給我網址或畫面截圖嗎？', ['可以給網址', '可以傳截圖', '要找一下', '還沒上線']],
      ['大概幾個網站或系統要顧？', ['1 個', '2～3 個', '4 個以上', '不確定']],
    ]],
    ['auto', '重複工作自動化', [
      ['這件事現在用到哪些工具？', ['Excel', '紙本', '別套系統', '人工複製貼上']],
      ['方便傳一份範例檔給我嗎（敏感資料遮掉就好）？', ['有檔案可以傳', '要整理一下', '沒有檔案']],
      ['大概多久要做一次？', ['每天', '每週', '每個月', '不固定']],
    ]],
    ['shop', '購物網站', [
      ['現在是怎麼賣、怎麼接單的？', ['私訊接單', '現成購物平台', '自己的網站', '還沒開始賣']],
      ['商品照片和清單，有檔案可以傳嗎？', ['有檔案可以傳', '要整理一下', '沒有']],
      ['一個月大概出幾筆訂單？', ['30 筆以內', '30～200 筆', '200 筆以上', '還沒開始賣']],
    ]],
    ['web', '官網／LINE', [
      ['目前有官網或官方帳號嗎？', ['有官網', '有官方帳號', '兩個都有', '從零開始']],
      ['有沒有 Logo、照片，或喜歡的參考網站？', ['有，可以傳', '只有一部分', '要整理一下', '沒有']],
      ['產品或服務大約有幾項？', ['10 項以內', '10～50 項', '50 項以上', '不確定']],
    ]],
  ];
  const CONFIRM = {
    erp: '退貨和報廢怎麼記帳',
    book: '客人放鳥怎麼處理',
    pos: '儲值的本金和贈送要不要分開記',
    legacy: '新舊並行要跑多久',
    hub: '備份放哪、還原有沒有測過',
    auto: '哪一步一定要人按確認',
    shop: '金流開在誰的帳號',
    web: '之後內容誰來更新',
  };
  const HAS_DEMO = ['erp', 'pos', 'book', 'hub', 'auto'];
  const track = (name) => { try { window.umami && window.umami.track(name); } catch (_) {  } };
  let qaTracked = false;
  const trackDone = () => { if (!qaTracked && st.a.every((a) => a.trim())) { qaTracked = true; track('need-qa-done'); } };
  const OA = 'https://line.me/R/oaMessage/%40nuohao/?';
  const KEY = 'nh-need';
  const sec = document.getElementById('need');
  if (!sec) return;
  const $ = (s) => sec.querySelector(s);
  const opts = $('.nd-opts'), input = $('.nd-input'), list = $('.nd-asks'), rows = $('.nd-rows'), send = $('.nd-send'), resend = $('.nd-resend');
  const fails = sec.querySelectorAll('.nd-fail');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saved = {};
  let cur, st, busy = false, offline = false;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const btn = (cls, text, on) => {
    const b = el('button', cls, text);
    b.type = 'button'; b.addEventListener('click', on); return b;
  };
  const cut = (s, n) => s.slice(0, n);
  const data = () => ({
    kind: cut(cur[1], 40),
    note: cut(input.value.trim(), 300),
    qa: cur[2].slice(0, 5).map(([q], i) => ({ q: cut(q, 120), a: cut((st.a[i] || '').trim() || '待討論', 120) })),
    demo: cut(cur[0], 80),
  });
  const buildText = (d = data()) =>
    ['【需求單】', `想做：${d.kind}`, `補充：${d.note || '無'}`, ...d.qa.map((x, i) => `${i + 1}. ${x.q} → ${x.a}`)].join('\n');
  window.NH_buildText = buildText;
  const row = (k, v, empty) => {
    const d = el('div', 'nd-row');
    d.append(el('dt', '', k), el('dd', empty ? 'nd-empty' : '', v));
    return d;
  };
  const fill = (box, d, answered) => box.replaceChildren(
    row('想做', d.kind),
    row('補充', d.note || '無', !d.note),
    ...d.qa.map((x, i) => {
      const done = answered(i);
      const r = row(x.q, done ? x.a : '', !done || x.a === '待討論');
      r.classList.add('nd-qa');
      return r;
    }),
  );
  const sync = () => {
    const d = data();
    fill(rows, d, (i) => !!st.a[i].trim());
    const ours = row('我們看完會先確認的', CONFIRM[cur[0]]);
    ours.classList.add('nd-qa', 'nd-ours');
    rows.append(ours);
    send.href = resend.href = OA + encodeURIComponent(buildText(d));
    list.querySelectorAll('.nd-ans').forEach((n, i) => { n.textContent = st.a[i].trim(); });
  };
  const advance = (i, byKey) => {
    const next = [1, 2].map((k) => (i + k) % 3).find((k) => !st.a[k].trim());
    st.open = next === undefined ? -1 : next;
    trackDone();
    drawAsks(); sync();
    if (st.open >= 0) {
      if (byKey) list.children[st.open].querySelector('.nd-chip').focus();
    } else {
      if (byKey) send.focus({ preventScroll: true });
      if (innerWidth < 900) $('.nd-form').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    }
  };
  const drawAsks = () => {
    list.replaceChildren(...cur[2].map(([q, quick], i) => {
      const open = st.open === i;
      const li = el('li', open ? 'nd-ask nd-open' : 'nd-ask');
      const head = btn('nd-q', null, () => { st.open = i; drawAsks(); sync(); list.children[i].querySelector('.nd-q').focus({ preventScroll: true }); });
      head.setAttribute('aria-expanded', String(open));
      head.append(el('span', 'nd-num', i + 1), el('span', 'nd-qt', q), el('span', 'nd-ans', st.a[i]));
      li.appendChild(head);
      if (!open) return li;
      const body = el('div', 'nd-body');
      const chips = el('div', 'nd-chips');
      chips.append(...quick.map((t) => {
        const c = btn('nd-chip', t, (e) => { st.a[i] = t; advance(i, e.detail === 0); });
        c.setAttribute('aria-pressed', String(st.a[i] === t));
        return c;
      }));
      const form = el('div', 'nd-own');
      const own = el('input', 'nd-write');
      own.type = 'text'; own.maxLength = 100; own.placeholder = '自己打'; own.setAttribute('aria-label', q);
      if (!quick.includes(st.a[i]) && st.a[i] !== '待討論') own.value = st.a[i];
      own.addEventListener('input', () => {
        st.a[i] = own.value;
        chips.querySelectorAll('.nd-chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
        sync();
      });
      const ok = () => { if (own.value.trim()) advance(i, true); else own.focus(); };
      own.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); ok(); } });
      form.append(own, btn('nd-ok', '確定', ok));
      body.append(chips, form, btn('nd-skip', '先跳過', (e) => { st.a[i] = '待討論'; advance(i, e.detail === 0); }));
      li.appendChild(body);
      return li;
    }));
  };
  const pick = (need) => {
    cur = need;
    st = saved[need[0]] || (saved[need[0]] = { a: ['', '', ''], open: 0 });
    Array.from(opts.children).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === need[0])));
    drawAsks(); sync();
    $('.nd-try').hidden = !HAS_DEMO.includes(need[0]);
  };
  NEEDS.forEach((n) => {
    const b = btn('nd-opt', n[1], () => pick(n));
    b.dataset.id = n[0];
    b.dataset.track = 'need-kind-' + n[0];
    opts.appendChild(b);
  });
  input.addEventListener('input', sync);
  const idle = () => { busy = false; [send, resend].forEach((n) => n.removeAttribute('aria-busy')); };
  const submit = async (e) => {
    const link = e.currentTarget, d = data();
    trackDone();
    try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (_) {  }
    const api = (window.NH_INTAKE_API || '').replace(/\/+$/, '');
    if (!api || offline) return;
    e.preventDefault();
    if (busy) return;
    busy = true; link.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(api + '/need', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d),
        signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
      });
      if (!res.ok) throw new Error(res.status);
      const { id } = await res.json();
      if (!id) throw new Error('no id');
      location.href = api + '/line/start?id=' + encodeURIComponent(id);
    } catch (_) {
      offline = true; idle();
      fails.forEach((n) => { n.hidden = false; });
    }
  };
  send.addEventListener('click', submit);
  resend.addEventListener('click', (e) => { if (!resend.dataset.plain) submit(e); });
  addEventListener('pageshow', idle);
  $('.nd-try').addEventListener('click', () => {
    if (window.NH_showDemo) window.NH_showDemo(cur[0]);
    if (innerWidth < 900) document.getElementById('frame').scrollIntoView({ block: 'center' });
    else scrollTo({ top: 0 });
  });
  if (window.IntersectionObserver) {
    new IntersectionObserver(([e]) => document.body.classList.toggle('nd-on', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(sec);
  }
  pick(NEEDS[0]);
  const STATES = {
    1: ['需求單已送到', '諾豪的 LINE'],
    nofriend: ['還差一步：', '加入諾豪的 LINE 好友，', '需求單才收得到'],
    cancel: ['還沒送出'],
    error: ['沒送成功'],
  };
  const sent = new URLSearchParams(location.search).get('sent');
  if (Object.prototype.hasOwnProperty.call(STATES, sent)) {
    if (sent === '1') { if (document.readyState === 'complete') track('need-sent'); else addEventListener('load', () => track('need-sent')); }
    const done = $('.nd-done'), again = $('.nd-again'), retry = sent === 'cancel' || sent === 'error';
    let d = null, need = null;
    try {
      d = JSON.parse(sessionStorage.getItem(KEY));
      need = d && Array.isArray(d.qa) ? NEEDS.find((n) => n[0] === d.demo) : null;
    } catch (_) {  }
    if (need) {
      saved[need[0]] = { a: need[2].map((_, i) => { const a = d.qa[i] && d.qa[i].a; return a && a !== '待討論' ? a : ''; }), open: -1 };
      input.value = d.note || '';
      pick(need);
      fill($('.nd-sum'), d, () => true);
    } else $('.nd-sumbox').hidden = true;
    $('.nd-main').hidden = true; done.hidden = false;
    $('.nd-done-h').replaceChildren(...STATES[sent].map((t) => el('span', '', t)));
    $('.nd-friend').hidden = sent !== 'nofriend';
    if (sent === 'error') {
      resend.dataset.plain = '1';
      resend.textContent = '改用 LINE 對話框送出';
      if (!need) resend.href = OA;
    }
    resend.hidden = !(sent === 'error' || (sent === 'cancel' && need));
    again.textContent = retry && need ? '改內容' : '再填一張';
    again.addEventListener('click', () => {
      if (!(retry && need)) { Object.keys(saved).forEach((k) => delete saved[k]); input.value = ''; pick(NEEDS[0]); }
      done.hidden = true; $('.nd-main').hidden = false;
      history.replaceState(null, '', location.pathname);
      sec.scrollIntoView();
    });
    const go = () => sec.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (document.readyState === 'complete') go(); else addEventListener('load', () => setTimeout(go, 50));
  }
})();
