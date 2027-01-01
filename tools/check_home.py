# -*- coding: utf-8 -*-
"""上線前自檢：新首頁（/）、/about/ 與全站連結。

用法（在 repo 根目錄）：  py -X utf8 tools/check_home.py
自己開本機伺服器與無視窗的 Edge；不會真的開 LINE，也不會送出統計。截圖存 docs/home-v2-shots/。
全部通過 exit code 0，有問題列出來並 exit 1。
"""
import functools
import http.server
import json
import re
import sys
import threading
import urllib.parse
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_home as H  # noqa: E402
import build_pages as P  # noqa: E402
import site_config as S  # noqa: E402

SHOTS = ROOT / "docs" / "home-v2-shots"
# 下架後只剩轉址的舊網址（build_pages.REDIRECTS）不算頁面：不進 sitemap，也不能再有連結指過去
GONE = {f"/{rel}/": path + frag for rel, (path, frag) in P.REDIRECTS.items()}
PAGES = ["/", "/about/"] \
    + [f"/services/{p.parent.name}/" for p in sorted(ROOT.glob("services/*/index.html"))] \
    + [f"/work/{p.parent.name}/" for p in sorted(ROOT.glob("work/*/index.html"))] + (["/shop/"] if S.SHOP_LIVE else [])
PAGES = [p for p in PAGES if p not in GONE]
SIZES = [(1440, 900), (390, 844)]
ANCHORS = ["top", "work", "services", "flow", "process", "portfolio", "works", "care", "care-plans",
           "trust", "about", "refund", "contact", "privacy", "terms"]
IN_VIEW = "a=>{const r=document.getElementById(a).getBoundingClientRect();return r.height>0&&r.top<innerHeight&&r.bottom>0}"
# 試用版裡的假資料金額：檔案 → 寫死的字串（其他金額是程式跑出來的）
FAKE_MONEY = {"home/armory.js": ["NT$0", "NT$300", "NT$1,200"], "home/apps/pos.js": ["NT$0"]}
SAY = "我開美甲店，想讓客人線上預約"
OA = "https://line.me/R/oaMessage/%40nuohao/?"
ALLOWED = {"127.0.0.1", "cloud.umami.is", "fonts.googleapis.com", "fonts.gstatic.com", "nuohao-need.knowhow.workers.dev"}
fails, count = [], 0


def check(ok, msg):
    global count
    count += 1
    if not ok:
        fails.append(msg)
        print("  ✗", msg)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass  # 轉址時瀏覽器會中斷還沒下載完的檔案，屬正常


srv = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_address[1]}"


def watch(pg):
    """收集這個分頁的主控台錯誤與載入失敗的本站資源。"""
    log = {"err": [], "bad": []}
    pg.on("console", lambda m: log["err"].append(m.text) if m.type == "error" and "favicon" not in m.location.get("url", "") else None)
    pg.on("pageerror", lambda e: log["err"].append(str(e)))
    pg.on("response", lambda r: log["bad"].append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)
    pg.on("requestfailed", lambda r: log["bad"].append(f"失敗 {r.url}") if r.url.startswith(BASE) else None)
    return log


def overflow(pg):
    return pg.evaluate("document.documentElement.scrollWidth-innerWidth")


def local_path(url):
    """本站網址（含正式網域寫法）→ (路徑, 錨點)；外部網址回 None。"""
    for host in (BASE, S.SITE):
        if url == host or url.startswith((host + "/", host + "#")):
            u = urllib.parse.urlsplit(url)
            return u.path or "/", u.fragment
    return None


def pages_and_links(b):
    links, ids = {}, {}
    for w, h in SIZES:
        for path in PAGES:
            pg = b.new_page(viewport={"width": w, "height": h})
            log = watch(pg)
            r = pg.goto(BASE + path)
            pg.wait_for_timeout(700)
            check(r.status == 200, f"{path} HTTP {r.status}")
            check(not log["err"], f"{w} {path} 主控台錯誤 {log['err'][:3]}")
            check(not log["bad"], f"{w} {path} 資源載入失敗 {log['bad'][:3]}")
            check(overflow(pg) <= 0, f"{w} {path} 橫向溢出 {overflow(pg)}")
            links.setdefault(path, set()).update(pg.evaluate("[...document.querySelectorAll('a[href]')].map(a=>a.href)"))
            ids[path] = set(pg.evaluate("[...document.querySelectorAll('[id]')].map(e=>e.id)"))
            pg.close()

    # 結構化資料、llms.txt、sitemap.xml 裡的本站網址也一起查（@id 是代號，不是連結）
    for path in PAGES:
        text = (ROOT / path.strip("/") / "index.html").read_text(encoding="utf-8")
        for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
            links[path].update(re.findall(r'"(?:url|item|mainEntityOfPage)": "([^"]+)"', ld))
    links["llms.txt"] = set(re.findall(r"\]\((https?://[^)]+)\)", (ROOT / "llms.txt").read_text(encoding="utf-8")))
    locs = re.findall(r"<loc>([^<]+)", (ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    links["sitemap.xml"] = set(locs)
    check(sorted(locs) == sorted(S.SITE + p for p in PAGES), "sitemap.xml 的網址和實際頁面對不起來")

    n = 0
    for src, urls in links.items():
        for url in sorted(urls):
            hit = local_path(url)
            if not hit:
                continue
            n += 1
            path, frag = hit
            if not S.SHOP_LIVE:
                check(not path.startswith("/shop"), f"{src} 還有連到購買頁的連結 {url}")
            if path in ids:
                check(not frag or frag in ids[path], f"{src} 的連結 {path}#{frag} 找不到段落")
            else:
                check((ROOT / path.strip("/")).is_file(), f"{src} 有死連結 {url}")
    for a in ANCHORS:
        check(a in ids["/about/"], f"/about/ 少了 #{a}")
    print(f"頁面 {len(PAGES)} 個 × {len(SIZES)} 種寬度；站內連結 {n} 條")


def source():
    """產出的原始碼裡不能有報價與內部字樣。"""
    for p in [ROOT / "index.html", *sorted((ROOT / "home").rglob("*"))]:
        if p.suffix not in (".html", ".js", ".css"):
            continue
        rel, text = p.relative_to(ROOT).as_posix(), p.read_text(encoding="utf-8")
        money = [m for m in re.findall(r"NT\$\s*[\d,]+", text) if m not in FAKE_MONEY.get(rel, [])]
        check(not money, f"{rel} 有價格 {money}")
        for bad in H.BANNED:
            check(bad not in text, f"{rel} 有「{bad}」")

    # 2026-12-28 定案：不在官網收錢，付款只寫匯款。題庫的 keywords 是用來比對客人打的字，不會顯示，所以放過
    bank = (ROOT / "home" / "need-bank.js").read_text(encoding="utf-8")
    texts = {p: (ROOT / p.strip("/") / "index.html").read_text(encoding="utf-8") for p in dict.fromkeys(PAGES + ["/shop/"])}
    texts["llms.txt"] = (ROOT / "llms.txt").read_text(encoding="utf-8")
    texts["home/need-bank.js"] = re.sub(r'"keywords":\[[^\]]*\]', "", bank)
    texts.update({p.name: p.read_text(encoding="utf-8") for p in (ROOT / "home").rglob("*.js") if p.name != "need-bank.js"})
    for name, text in texts.items():
        for bad in ("TapPay", "信用卡", "刷卡", "Apple Pay"):
            check(bad.lower() not in text.lower(), f"{name} 還有「{bad}」")

    # 官網不先報價：各頁的文字、meta 與結構化資料都不能有客製專案的金額。放過三種（2027-01-01 定案）：
    # 1. /about/ 的退款條款彈窗（條款本文）
    # 2. 月費三檔與加購點數：固定價，只在 /about/ 與 llms.txt 寫
    # 3. 60 天維護方案的門檻 NT$30,000：是加值說明，不是報價
    monthly = ("NT$3,000", "NT$6,000", "NT$12,000", "NT$700")
    gift = "專案金額 NT$30,000 以上，上線後送 60 天維護方案"
    for path in PAGES[1:] + ["/shop/"]:
        text = (ROOT / path.strip("/") / "index.html").read_text(encoding="utf-8")
        text = re.sub(r"<style>.*?</style>", "", text, flags=re.S)
        allowed = {"NT$30,000"}
        if path == "/about/":
            text, n = re.subn(r'<dialog class="terms" id="terms".*?</dialog>', "", text, flags=re.S)
            check(n == 1, "/about/ 找不到退款條款彈窗")
            for m in monthly:
                check(m in text, f"/about/ 少了月費或加購點數的價格 {m}")
            text, n = re.subn(r'"priceSpecification": \{"@type": "UnitPriceSpecification", "price": \d+, "priceCurrency": "TWD", "unitText": "MON"\},', "", text)
            check(n == 3, f"/about/ 月費三檔的結構化資料價格應該是 3 筆，現在 {n} 筆")
            allowed |= set(monthly)
        if path == "/shop/" and S.SHOP_LIVE:
            continue
        if path == "/about/" or path.startswith("/services/"):
            check("NT$30,000" in text and "60 天維護" in text, f"{path} 沒寫 60 天維護方案的門檻")
        hit = [m for m in re.findall(r"NT\$[\d,]+", re.sub(r"NT\$\s+", "NT$", text)) if m not in allowed]
        check(not hit, f"{path} 還有價格字樣 {hit[:3]}")
        for pat in (r"[\d,]+\s*元起", r"起算價", r"服務與價格", r'"(?:price|minPrice|priceRange|priceSpecification)"'):
            hit = re.findall(pat, text)
            check(not hit, f"{path} 還有價格字樣 {hit[:3]}")
    llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
    for m in monthly:
        check(m in llms, f"llms.txt 少了月費或加購點數的價格 {m}")
    check(gift in llms, "llms.txt 沒寫 60 天維護方案的門檻")
    hit = [m for m in re.findall(r"NT\$[\d,]+", llms) if m not in set(monthly) | {"NT$30,000"}]
    check(not hit, f"llms.txt 還有價格字樣 {hit[:3]}")
    for word in ("保固", "一人公司", "您們"):
        for name in ["llms.txt"] + PAGES[1:]:
            body = llms if name == "llms.txt" else (ROOT / name.strip("/") / "index.html").read_text(encoding="utf-8")
            check(word not in body, f"{name} 有「{word}」")
    for path in PAGES[2:]:
        if path.startswith("/services/"):
            text = (ROOT / path.strip("/") / "index.html").read_text(encoding="utf-8")
            check(text.count('href="../../#need" data-track="svc-need-cta"') == 1, f"{path} 沒有「把需求丟過來」按鈕")
            check('"offers"' not in text, f"{path} 結構化資料還有 offers")


def services(b):
    """購買頁下架後的轉址，以及服務頁按鈕真的點得到、事件有送出。"""
    if not S.SHOP_LIVE:
        text = (ROOT / "shop" / "index.html").read_text(encoding="utf-8")
        check('content="noindex"' in text and f'rel="canonical" href="{S.SITE}/"' in text and 'http-equiv="refresh"' in text, "/shop/ 轉址頁的標籤不完整")
        for js in (True, False):
            ctx = b.new_context(java_script_enabled=js)
            pg = ctx.new_page()
            pg.goto(BASE + "/shop/", wait_until="commit")
            pg.wait_for_timeout(1500)
            check(pg.url == BASE + "/", f"/shop/ 沒轉到首頁（JS {js}）：{pg.url}")
            ctx.close()
    # 下架頁的舊網址（有沒有結尾斜線都要）：標籤完整，開了會到目標頁，網址上的來源標記要留著
    for old, to in GONE.items():
        text = (ROOT / old.strip("/") / "index.html").read_text(encoding="utf-8")
        canon = S.SITE + to.split("#")[0]
        check('content="noindex"' in text and f'rel="canonical" href="{canon}"' in text and 'http-equiv="refresh"' in text, f"{old} 轉址頁的標籤不完整")
        check(to.split("#")[0] in PAGES, f"{old} 轉去的 {to} 不是現有的頁")
        path, _, frag = to.partition("#")
        for js in (True, False):
            for frm, want in ((old, to), (old.rstrip("/"), to), (old + "?utm_source=tasker", f"{path}?utm_source=tasker{'#' + frag if frag else ''}")):
                if not js and "?" in frm:
                    continue  # 沒有 JS 時走 meta refresh，帶不了來源標記
                ctx = b.new_context(java_script_enabled=js)
                pg = ctx.new_page()
                pg.goto(BASE + frm, wait_until="commit")
                pg.wait_for_timeout(1500)
                check(pg.url == BASE + want, f"{frm} 沒轉到 {want}（JS {js}）：{pg.url}")
                ctx.close()
    for name in ("llms.txt", "sitemap.xml", *(p.strip("/") + "/index.html" for p in PAGES)):
        body = (ROOT / name.lstrip("/")).read_text(encoding="utf-8")
        for old in GONE:
            check(old.strip("/") not in body, f"{name} 還提到下架的 {old}")
    for path in PAGES:
        if not path.startswith("/services/"):
            continue
        for w, h in SIZES:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(BASE + path)
            pg.wait_for_timeout(900)
            if path == "/services/website/" and w == SIZES[0][0]:
                pg.screenshot(path=str(SHOTS / f"service-website-{w}.png"))
            pg.evaluate("window.umami={track:n=>sessionStorage.setItem('ev',(sessionStorage.getItem('ev')||'')+n+';')}")
            pg.click('[data-track="svc-need-cta"]')
            pg.wait_for_timeout(1500)
            check(pg.url == BASE + "/#need" and pg.evaluate(IN_VIEW, "need"), f"{w} {path} 按鈕沒到需求單：{pg.url}")
            check(pg.evaluate("sessionStorage.getItem('ev')") == "svc-need-cta;", f"{w} {path} 沒送出 svc-need-cta")
            pg.close()


def sent_text(pg):
    """送出按鈕的連結 → 會帶進 LINE 對話框的文字。"""
    href = pg.get_attribute(".nd-main .nd-send", "href")
    check(href.startswith(OA), f"送出按鈕不是 LINE 對話框連結：{href[:80]}")
    return urllib.parse.unquote(href[len(OA):])


def hub(b):
    """手機的維運監控試用版：四張卡的數字＋單位都要在卡片裡，連最寬的數值也要放得下。"""
    for w in (375, 390):
        pg = b.new_page(viewport={"width": w, "height": 812 if w == 375 else 844})
        pg.goto(BASE + "/")
        pg.wait_for_timeout(1200)
        pg.click('#tags button[data-id="hub"]')
        pg.wait_for_timeout(700)
        if w == 390:
            pg.screenshot(path=str(SHOTS / "home-390-hub.png"))
        for label, vals in (("原本的數值", None), ("最寬的數值", ["888", "ms"]), ("最寬的秒數", ["88.8", "秒"])):
            r = pg.evaluate("""v=>[...document.querySelectorAll('#frame .xh-hub .xh-src')].map(c=>{
              const s=c.querySelector('.xh-num strong'),u=c.querySelector('.xh-num small');
              if(v){s.textContent=v[0];u.textContent=v[1]}
              const b=c.getBoundingClientRect(),k=[s,u].map(n=>n.getBoundingClientRect());
              return Math.max(...k.map(x=>x.right))-b.right<=0&&Math.min(...k.map(x=>x.left))-b.left>=0&&k.every(x=>x.width>0&&x.bottom<=b.bottom)})""", vals)
            check(r == [True] * 4, f"{w} 監控卡{label}超出卡片 {r}")
        pg.close()


def home(b):
    about = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    want_id = re.search(r'data-website-id="([^"]+)"', about).group(1)
    for w, h in SIZES:
        pg = b.new_page(viewport={"width": w, "height": h})
        # 後端只認 https://nuohao.tw 的來源，本機測試用假回應代替：回空物件＝前端退回瀏覽器挑題，不花 AI 的錢
        pg.route(S.INTAKE_API + "/**", lambda r: r.fulfill(status=200, content_type="application/json", body="{}",
                 headers={"access-control-allow-origin": "*", "access-control-allow-headers": "content-type"}))
        log, hosts = watch(pg), set()
        pg.on("request", lambda r, hosts=hosts: hosts.add(urllib.parse.urlsplit(r.url).hostname) if r.url.startswith("http") else None)
        pg.goto(BASE + "/")
        pg.wait_for_timeout(1500)
        if w == SIZES[0][0]:
            check(pg.title() == H.TITLE, f"title 錯：{pg.title()}")
            check(pg.get_attribute('meta[name="description"]', "content") == H.DESC, "description 錯")
            check(pg.get_attribute('link[rel="canonical"]', "href") == S.SITE + "/", "canonical 錯")
            check(pg.get_attribute("html", "lang") == "zh-Hant-TW", "lang 錯")
            um = pg.locator('script[src="https://cloud.umami.is/script.js"]')
            check(um.count() == 1 and um.get_attribute("data-website-id") == want_id == S.UMAMI_ID
                  and um.get_attribute("data-domains") == S.UMAMI_DOMAINS and um.get_attribute("data-do-not-track") == "true", "Umami 標籤和 /about/ 不一致")
            ld = pg.evaluate("JSON.parse(document.querySelector('script[type=\"application/ld+json\"]').textContent)")
            org = next(x for x in ld["@graph"] if x["@type"] == "Organization")
            check(org["contactPoint"][0]["email"] == "hello@nuohao.tw" and "https://line.me/R/ti/p/@nuohao" in org["sameAs"], "JSON-LD 聯絡資料錯")
            check("price" not in json.dumps(ld).lower() and "NT$" not in json.dumps(ld), "首頁 JSON-LD 帶了價格")
            check(pg.evaluate("window.NH_INTAKE_API") == S.INTAKE_API, "NH_INTAKE_API 和 site_config 不一致")
            box = pg.evaluate("document.getElementById('cd').getBoundingClientRect().height")
            check(abs(box - h) < 1, f"首屏高 {box} != {h}")
        text = pg.evaluate("document.body.innerText")
        for bad in ("示範模式", "阿金", "一人公司"):
            check(bad not in text, f"首頁出現「{bad}」")
        check(not re.search(r"NT\$[\d,]+ ?(起|／月)", text), "首頁出現報價")

        # 五個試用版標籤
        tags = pg.locator("#tags button")
        check(tags.count() == 5, f"{w} 標籤 {tags.count()} 個")
        for i in range(tags.count()):
            tags.nth(i).click()
            pg.wait_for_timeout(350)
            name = tags.nth(i).get_attribute("aria-label")
            check(tags.nth(i).get_attribute("aria-pressed") == "true", f"{w} {name} 點不動")
            cut = pg.evaluate("(()=>{const b=document.querySelector('#frame .ar-body');return [b.scrollHeight-b.clientHeight,b.scrollWidth-b.clientWidth]})()")
            check(max(cut) <= 1, f"{w} {name} 內容被裁 {cut}")
        tags.first.click()

        # 需求層：一句話 → 3～5 題 → 逐題作答 → 送出連結帶原句。umami 換成記錄用的假物件，全程真的用滑鼠點
        pg.evaluate("window.__ev=[];window.umami={track:(n,x)=>__ev.push([n,x||null])};void 0")
        check(not pg.locator(".nd-out").is_visible(), f"{w} 還沒輸入就出現題目")
        pg.click(".nd-go")
        check(not pg.locator(".nd-out").is_visible(), f"{w} 空白也能開始")
        pg.evaluate("__ev.length=0")
        pg.fill(".nd-say", SAY)
        pg.click(".nd-go")
        pg.wait_for_timeout(900)
        qs, ans = pg.locator(".nd-qt").all_inner_texts(), []
        check(3 <= len(qs) <= 5, f"{w} 出了 {len(qs)} 題")
        check("歸類：預約排班" in pg.inner_text(".nd-main .nd-rows"), f"{w} 「{SAY}」沒有歸到預約排班")
        for n in range(len(qs)):
            check(pg.locator(".nd-open .nd-qt").inner_text() == qs[n], f"{w} 第 {n + 1} 題沒有接著打開")
            if n == 1:  # 第二題自己打
                ans.append("自己打的答案")
                pg.fill(".nd-open .nd-write", ans[-1])
                pg.click(".nd-open .nd-ok")
            else:
                c = pg.locator(".nd-open .nd-chip").first
                ans.append(c.inner_text())
                c.click()
            pg.wait_for_timeout(200)
        check(pg.locator(".nd-open").count() == 0, f"{w} 答完題目沒有收合")
        got = sent_text(pg)
        check(SAY in got and all(f"{q} → {a}" in got for q, a in zip(qs, ans)), f"{w} 送出連結沒帶到原句或答案：{got}")
        pg.evaluate("document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()});void 0")
        pg.click(".nd-main .nd-send")
        ev = pg.evaluate("__ev")
        for e in ("need-start", "need-ask", "need-send-line"):
            check([x[0] for x in ev].count(e) == 1, f"{w} 事件 {e} 不是剛好一次：{ev}")
        check(["need-ask", {"kind": "book", "via": "local"}] in ev, f"{w} need-ask 內容不對：{ev}")
        check(SAY not in json.dumps(ev, ensure_ascii=False) and "自己打的答案" not in json.dumps(ev, ensure_ascii=False), f"{w} 統計事件帶了客人寫的內容")

        # 亂打一句歸「其他」，仍然有題目可答
        pg.fill(".nd-say", "哈囉啊啊啊 zzz")
        pg.click(".nd-go")
        pg.wait_for_timeout(700)
        check("歸類：其他" in pg.inner_text(".nd-main .nd-rows") and 3 <= pg.locator(".nd-qt").count() <= 5, f"{w} 亂打一句沒有歸到其他")
        check("哈囉啊啊啊 zzz" in sent_text(pg) and SAY not in sent_text(pg), f"{w} 改句子後送出連結沒更新")

        # 其餘追蹤事件
        pg.evaluate("""()=>{__ev.length=0;
          for(const s of ['.cd-more','.cd-cta a','.ft nav a'])document.querySelectorAll(s).forEach(a=>a.click())}""")
        ev = [x[0] for x in pg.evaluate("__ev")]
        for e in ["hero-more", "hero-need-cta", *H.FOOT.values(), "footer-privacy"]:
            check(ev.count(e) == 1, f"{w} 事件 {e} 送了 {ev.count(e)} 次")
        check(not log["err"], f"{w} 首頁操作時主控台錯誤 {log['err'][:3]}")
        check(overflow(pg) <= 0, f"{w} 首頁操作後橫向溢出")
        check(not (hosts - ALLOWED), f"{w} 首頁對外部發了請求 {hosts - ALLOWED}")

        # 截圖：需求層停在已輸入一句、問到第 2 題
        pg.goto(BASE + "/")
        pg.wait_for_timeout(1500)
        if w == 390:
            pg.screenshot(path=str(SHOTS / "home-390-top.png"))
        pg.fill(".nd-say", SAY)
        pg.click(".nd-go")
        pg.wait_for_timeout(900)
        pg.locator(".nd-open .nd-chip").first.click()
        pg.evaluate("document.activeElement.blur();scrollTo({top:0,behavior:'instant'})")
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(SHOTS / f"home-{w}.png"), full_page=True)
        pg.close()

        # 頁尾入口：真的用滑鼠點（被別的東西蓋住就會失敗），而且要導到對的段落
        for anchor in [*H.FOOT, "privacy"]:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(BASE + "/")
            pg.wait_for_timeout(800)
            pg.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
            pg.wait_for_timeout(500)
            try:
                pg.click(f'.ft a[href="/about/#{anchor}"]', timeout=4000)
                pg.wait_for_url(f"{BASE}/about/#{anchor}", timeout=4000)
                pg.wait_for_timeout(1600)
                ok = pg.evaluate(IN_VIEW, anchor)
            except Exception as e:  # noqa: BLE001
                ok = False
                print("   ", str(e).splitlines()[0])
            check(ok, f"{w} 頁尾 #{anchor} 點了沒到正確位置")
            pg.close()

        # 舊首頁的段落連結轉到 /about/，首頁自己的錨點留在首頁
        for frm, to in [(f"/#{a}", f"/about/#{a}") for a in ANCHORS[1:]] \
                + [("/?utm_source=tasker#portfolio", "/about/?utm_source=tasker#portfolio")] \
                + [(x, x) for x in ("/#need", "/#more", "/#top", "/")]:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.goto(BASE + frm)
            pg.wait_for_timeout(500)
            check(pg.url == BASE + to, f"{w} {frm} 到了 {pg.url}")
            pg.close()


def about(b):
    text = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    for w, h in SIZES:
        ctx = b.new_context(viewport={"width": w, "height": h}, permissions=["clipboard-read", "clipboard-write"])
        pg = ctx.new_page()
        log = watch(pg)
        pg.goto(BASE + "/about/")
        pg.wait_for_timeout(1500)
        check(pg.get_attribute('link[rel="canonical"]', "href") == S.SITE + "/about/", "/about/ canonical 錯")
        check(pg.get_attribute('meta[property="og:url"]', "content") == S.SITE + "/about/", "/about/ og:url 錯")
        ld = pg.evaluate("JSON.parse(document.querySelector('script[type=\"application/ld+json\"]').textContent)")
        check(any(x.get("url") == S.SITE + "/about/" for x in ld["@graph"]), "/about/ JSON-LD 沒有本頁網址")
        pg.screenshot(path=str(SHOTS / f"about-{w}.png"))

        # 服務區與維運區也各拍一張：拿掉金額之後最容易留空洞的兩段
        for a in ("services", "care"):
            s = ctx.new_page()
            s.goto(f"{BASE}/about/#{a}")
            s.wait_for_timeout(3000)
            s.screenshot(path=str(SHOTS / f"about-{a}-{w}.png"))
            s.close()

        # 語言切換目前整個註解掉：有放出來才測
        langs = pg.locator("a[data-lang]")
        if langs.count():
            for code in ("th", "ja"):
                check((ROOT / "about" / code / "index.html").is_file(), f"語言切換連到不存在的 about/{code}/")
        else:
            check('data-lang="ja"' in text, "語言切換的還原點不見了")

        pg.evaluate("document.querySelector('[data-open=privacy]').click()")
        check(pg.locator("#privacy").is_visible(), f"{w} 隱私彈窗打不開")
        pg.click("#privacy [data-close]")
        check(not pg.locator("#privacy").is_visible(), f"{w} 隱私彈窗關不掉")
        pg.evaluate("document.querySelector('[data-open=terms]').click()")
        check(pg.locator("#terms").is_visible(), f"{w} 退款條款打不開")
        pg.keyboard.press("Escape")

        pg.click("#menuBtn")
        pg.wait_for_timeout(700)
        check(pg.evaluate("document.getElementById('menu').classList.contains('open')"), f"{w} 選單打不開")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(500)

        for i in range(1, 5):
            r = pg.evaluate(f"""(()=>{{const t=document.getElementById('pfb-t{i}');t.click();
              return [t.getAttribute('aria-selected'),[...document.querySelectorAll('[id^=pfb-p]')].filter(p=>!p.classList.contains('pfb-off')).map(p=>p.id).join()]}})()""")
            check(r == ["true", f"pfb-p{i}"], f"{w} 作品分頁 {i} 切換錯 {r}")

        pg.evaluate("document.querySelector('[data-copy]').click()")
        pg.wait_for_timeout(200)
        check(pg.evaluate("navigator.clipboard.readText()") == "@nuohao", f"{w} 複製 LINE ID 失敗")

        # 每個錨點直接開都要落在對的那一屏
        for a in ANCHORS[:-2]:
            pg.goto("about:blank")
            pg.goto(f"{BASE}/about/#{a}")
            pg.wait_for_timeout(1600)  # 手機版是平滑捲動
            ok = pg.evaluate(IN_VIEW, a)
            check(ok, f"{w} /about/#{a} 沒捲到該段落")
        check(not log["err"], f"{w} /about/ 操作時主控台錯誤 {log['err'][:3]}")

        pg.goto(BASE + "/about/")
        pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('.rail-brand').click()")
        pg.wait_for_timeout(800)
        check(pg.url == BASE + "/", f"{w} /about/ 的標誌沒回首頁：{pg.url}")
        ctx.close()


def main():
    SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", headless=True)
        source()
        pages_and_links(b)
        services(b)
        hub(b)
        home(b)
        about(b)
        b.close()
    srv.shutdown()
    print(f"檢查 {count} 項，失敗 {len(fails)} 項")
    if fails:
        print("\n".join("✗ " + f for f in fails))
        sys.exit(1)
    print("ALL PASS")


if __name__ == "__main__":
    main()
