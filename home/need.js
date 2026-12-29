(() => {
  const BANK = window.NH_BANK;
  const OA = 'https://line.me/R/oaMessage/%40nuohao/?';
  const KEY = 'nh-need';
  const OFF503 = 'nh-need-503';
  // 手機與 App 內建瀏覽器不走 LINE 登入（叫不出 LINE 時會停在帳號密碼頁），直接走 LINE 對話框連結；登入只留給電腦
  const IN_APP = /Android|iPhone|iPad|iPod|Barcelona|Instagram|FBAN|FBAV|FB_IAB|Threads/i.test(navigator.userAgent);
  const sec = document.getElementById('need');
  if (!sec || !BANK) return;
  const KINDS = new Map(BANK.kinds.map((k) => [k.id, k]));
  const QS = new Map(BANK.questions.map((q) => [q.id, q]));
  const $ = (s) => sec.querySelector(s);
  const say = $('.nd-say'), go = $('.nd-go'), out = $('.nd-out'), list = $('.nd-asks'), rows = $('.nd-out .nd-rows'), send = $('.nd-main .nd-send'), resend = $('.nd-resend');
  const fails = sec.querySelectorAll('.nd-fail');
  const mobileUi = () => { if (!IN_APP) return; send.textContent = '開 LINE 傳送需求單'; const n = $('.nd-next'); if (n) n.hidden = false; };
  mobileUi();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const answers = {};
  const st = { text: '', kind: 'other', ids: [], open: -1, picking: false };
  let asking = false, busy = false, offline = false, qaTracked = false;
  try { offline = !!sessionStorage.getItem(OFF503); } catch (_) {  }
  const track = (name, extra) => { try { window.umami && (extra ? window.umami.track(name, extra) : window.umami.track(name)); } catch (_) {  } };
  const ans = (id) => (answers[id] || '').trim();
  const trackDone = () => { if (!qaTracked && st.ids.length && st.ids.every(ans)) { qaTracked = true; track('need-qa-done'); } };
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
    kind: cut(KINDS.get(st.kind).label, 40),
    note: cut(say.value.trim() || st.text, 200),
    qa: st.ids.slice(0, 5).map((id) => ({ q: cut(QS.get(id).q, 120), a: cut(ans(id) || '待討論', 120) })),
    demo: cut(st.kind, 80),
  });
  const buildText = (d = data()) =>
    ['【需求單】', `想做：${d.note}`, `歸類：${d.kind}`, ...d.qa.map((x, i) => `${i + 1}. ${x.q} → ${x.a}`)].join('\n');
  window.NH_buildText = buildText;
  const row = (k, v, empty) => {
    const d = el('div', 'nd-row');
    d.append(el('dt', '', k), el('dd', empty ? 'nd-empty' : '', v));
    return d;
  };
  const qaRows = (d, done) => d.qa.map((x, i) => {
    const r = row(x.q, done(i) ? x.a : '', !done(i) || x.a === '待討論');
    r.classList.add('nd-qa');
    return r;
  });
  const wantRow = (d) => {
    const r = row('想做', d.note);
    const dd = r.lastChild, line = el('div', 'nd-kind');
    const change = btn('nd-change', '改', () => { st.picking = !st.picking; sync(); rows.querySelector('.nd-change').focus({ preventScroll: true }); });
    change.setAttribute('aria-expanded', String(st.picking));
    change.setAttribute('aria-label', '改歸類');
    line.append(el('span', '', `歸類：${d.kind}`), change);
    dd.appendChild(line);
    if (st.picking) {
      const box = el('div', 'nd-picks');
      box.append(...BANK.kinds.map((k) => {
        const b = btn('nd-pick', k.label, () => { if (k.id === st.kind) { st.picking = false; sync(); } else use(k.id, firstOf(k.id)); rows.querySelector('.nd-change').focus({ preventScroll: true }); });
        b.dataset.id = k.id;
        b.setAttribute('aria-pressed', String(k.id === st.kind));
        return b;
      }));
      dd.appendChild(box);
    }
    return r;
  };
  const sync = () => {
    const d = data();
    const ours = row('我們看完會先確認的', KINDS.get(st.kind).confirm);
    ours.classList.add('nd-qa', 'nd-ours');
    rows.replaceChildren(wantRow(d), ...qaRows(d, (i) => !!ans(st.ids[i])), ours);
    send.href = resend.href = OA + encodeURIComponent(buildText(d));
    list.querySelectorAll('.nd-ans').forEach((n, i) => { n.textContent = ans(st.ids[i]); });
  };
  const advance = (i, byKey) => {
    const n = st.ids.length;
    const next = st.ids.map((_, k) => (i + 1 + k) % n).find((k) => !ans(st.ids[k]));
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
    list.replaceChildren(...st.ids.map((id, i) => {
      const { q, quick } = QS.get(id);
      const open = st.open === i;
      const li = el('li', open ? 'nd-ask nd-open' : 'nd-ask');
      const head = btn('nd-q', null, () => { st.open = i; drawAsks(); sync(); list.children[i].querySelector('.nd-q').focus({ preventScroll: true }); });
      head.setAttribute('aria-expanded', String(open));
      head.append(el('span', 'nd-num', i + 1), el('span', 'nd-qt', q), el('span', 'nd-ans', ans(id)));
      li.appendChild(head);
      if (!open) return li;
      const body = el('div', 'nd-body');
      const chips = el('div', 'nd-chips');
      chips.append(...quick.map((t) => {
        const c = btn('nd-chip', t, (e) => { answers[id] = t; advance(i, e.detail === 0); });
        c.setAttribute('aria-pressed', String(answers[id] === t));
        return c;
      }));
      const form = el('div', 'nd-own');
      const own = el('input', 'nd-write');
      own.type = 'text'; own.maxLength = 100; own.placeholder = '自己打'; own.setAttribute('aria-label', q);
      if (answers[id] && !quick.includes(answers[id]) && answers[id] !== '待討論') own.value = answers[id];
      own.addEventListener('input', () => {
        answers[id] = own.value;
        chips.querySelectorAll('.nd-chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
        sync();
      });
      const ok = () => { if (own.value.trim()) advance(i, true); else own.focus(); };
      own.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); ok(); } });
      form.append(own, btn('nd-ok', '確定', ok));
      body.append(chips, form, btn('nd-skip', '先跳過', (e) => { answers[id] = '待討論'; advance(i, e.detail === 0); }));
      li.appendChild(body);
      return li;
    }));
  };
  const use = (kind, ids) => {
    st.kind = kind; st.ids = ids; st.picking = false;
    st.open = ids.findIndex((id) => !ans(id));
    out.hidden = false; startBox.hidden = true; pre.replaceChildren();
    drawAsks(); sync();
    $('.nd-try').hidden = !KINDS.get(kind).demo;
  };
  const firstOf = (kind) => BANK.questions.filter((q) => q.kind === (kind === 'other' ? 'common' : kind)).slice(0, kind === 'other' ? 4 : 3).map((q) => q.id);
  const guess = (text) => {
    const t = text.toLowerCase();
    let best = 'other', top = 0;
    BANK.kinds.forEach((k) => {
      const n = k.keywords.filter((w) => t.includes(w.toLowerCase())).length;
      if (n > top) { best = k.id; top = n; }
    });
    return best;
  };
  const askAI = async (api, text) => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
    try {
      const res = await fetch(api + '/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: ctl.signal });
      if (res.status !== 200) return null;
      const r = await res.json();
      const ids = [...new Set(r.questions)].filter((id) => QS.has(id)).slice(0, 5);
      return KINDS.has(r.kind) && ids.length >= 3 ? { kind: r.kind, ids } : null;
    } catch (_) { return null; } finally { clearTimeout(timer); }
  };
  const apiBase = () => (window.NH_INTAKE_API || '').replace(/\/+$/, '');
  const grow = () => { say.style.height = 'auto'; say.style.height = `${say.scrollHeight + 2}px`; };
  const startBox = $('.nd-start'), pre = $('.nd-pre-rows'), exs = [...sec.querySelectorAll('.nd-ex')];
  const preview = (text, mine) => {
    const kind = guess(text);
    const ours = row('我們看完會先確認的', KINDS.get(kind).confirm);
    ours.classList.add('nd-qa', 'nd-ours');
    pre.replaceChildren(row('想做', text, !mine), ...firstOf(kind).map((id) => { const r = row(QS.get(id).q, '', true); r.classList.add('nd-qa'); return r; }), ours);
    exs.forEach((b) => b.classList.toggle('nd-on', !mine && b.textContent === text));
  };
  const typed = () => { const t = say.value.trim(); if (t) preview(t, true); else preview(exs[0].textContent, false); };
  exs.forEach((b) => {
    const peek = () => { if (!say.value.trim()) preview(b.textContent, false); };
    b.addEventListener('mouseenter', peek); b.addEventListener('focus', peek);
    b.addEventListener('click', () => { say.value = b.textContent; grow(); go.click(); });
  });
  typed();
  const start = async () => {
    const text = say.value.trim();
    if (asking) return;
    if (!text) { say.focus(); return; }
    const api = apiBase();
    let got = null;
    if (api) {
      asking = true; go.disabled = true; say.readOnly = true;
      const label = go.textContent;
      go.textContent = '正在看你的需求'; go.setAttribute('aria-busy', 'true');
      got = await askAI(api, cut(text, 200));
      asking = false; go.disabled = false; say.readOnly = false;
      go.textContent = label; go.removeAttribute('aria-busy');
    }
    const via = got ? 'ai' : 'local';
    if (!got) { const kind = guess(text); got = { kind, ids: firstOf(kind) }; }
    st.text = text;
    use(got.kind, got.ids);
    track('need-ask', { kind: got.kind, via });
    if (innerWidth < 900 || out.getBoundingClientRect().top > innerHeight * 0.6) out.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  };
  go.addEventListener('click', start);
  say.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); go.click(); }
  });
  say.addEventListener('input', () => { grow(); if (st.ids.length) sync(); else typed(); });
  addEventListener('resize', grow);
  const idle = () => { busy = false; [send, resend].forEach((n) => n.removeAttribute('aria-busy')); };
  const submit = async (e) => {
    const link = e.currentTarget, d = data();
    trackDone();
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...d, ids: st.ids })); } catch (_) {  }
    const api = apiBase();
    if (IN_APP) {
      // 手機：連結照常開 LINE 對話框；官網這頁換成「到 LINE 按傳送」的完成狀態，留一顆重新開啟
      setTimeout(() => {
        $('.nd-sum').replaceChildren(row('想做', d.note), row('歸類', d.kind), ...qaRows(d, () => true));
        $('.nd-main').hidden = true; $('.nd-done').hidden = false;
        $('.nd-done-h').replaceChildren(el('span', '', '到 LINE 按傳送，'), el('span', '', '我們就收到了'));
        $('.nd-friend').hidden = true;
        resend.dataset.plain = '1'; resend.href = OA + encodeURIComponent(buildText(d));
        resend.textContent = '重新開啟 LINE'; resend.hidden = false;
      }, 600);
      return;
    }
    if (!api || offline) return;
    e.preventDefault();
    if (busy) return;
    busy = true; link.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(api + '/need', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d),
        signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
      });
      if (res.status === 503) {
        offline = true; idle();
        try { sessionStorage.setItem(OFF503, '1'); } catch (_) {  }
        location.href = OA + encodeURIComponent(buildText(d));
        return;
      }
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
    if (window.NH_showDemo) window.NH_showDemo(KINDS.get(st.kind).demo);
    if (innerWidth < 900) document.getElementById('frame').scrollIntoView({ block: 'center' });
    else scrollTo({ top: 0 });
  });
  if (window.IntersectionObserver) {
    new IntersectionObserver(([e]) => document.body.classList.toggle('nd-on', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(sec);
  }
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
    let d = null, ok = false;
    try {
      d = JSON.parse(sessionStorage.getItem(KEY));
      ok = !!d && KINDS.has(d.demo) && Array.isArray(d.qa) && Array.isArray(d.ids) && d.ids.length === d.qa.length && d.ids.every((id) => QS.has(id));
    } catch (_) {  }
    if (ok) {
      d.ids.forEach((id, i) => { const a = d.qa[i].a; answers[id] = a && a !== '待討論' ? a : ''; });
      say.value = st.text = d.note || '';
      use(d.demo, d.ids);
      st.open = -1; drawAsks();
      $('.nd-sum').replaceChildren(row('想做', d.note), row('歸類', d.kind), ...qaRows(d, () => true));
    } else $('.nd-sumbox').hidden = true;
    $('.nd-main').hidden = true; done.hidden = false;
    $('.nd-done-h').replaceChildren(...STATES[sent].map((t) => el('span', '', t)));
    $('.nd-friend').hidden = sent !== 'nofriend';
    $('.nd-phone').hidden = sent !== '1';
    if (sent === 'error') {
      resend.dataset.plain = '1';
      resend.textContent = '改用 LINE 對話框送出';
      if (!ok) resend.href = OA;
    }
    resend.hidden = !(sent === 'error' || (sent === 'cancel' && ok));
    again.textContent = retry && ok ? '改內容' : '再填一張';
    again.addEventListener('click', () => {
      if (!(retry && ok)) { Object.keys(answers).forEach((k) => delete answers[k]); say.value = st.text = ''; st.ids = []; out.hidden = true; startBox.hidden = false; typed(); }
      done.hidden = true; $('.nd-main').hidden = false;
      history.replaceState(null, '', location.pathname);
      grow();
      sec.scrollIntoView();
    });
    const go = () => sec.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (document.readyState === 'complete') go(); else addEventListener('load', () => setTimeout(go, 50));
  }
})();
