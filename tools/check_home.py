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
import site_config as S  # noqa: E402

SHOTS = ROOT / "docs" / "home-v2-shots"
PAGES = ["/", "/about/"] \
    + [f"/services/{p.parent.name}/" for p in sorted(ROOT.glob("services/*/index.html"))] \
    + [f"/work/{p.parent.name}/" for p in sorted(ROOT.glob("work/*/index.html"))] + (["/shop/"] if S.SHOP_LIVE else [])
SIZES = [(1440, 900), (390, 844)]
ANCHORS = ["top", "work", "services", "flow", "process", "portfolio", "works", "care", "care-plans",
           "trust", "about", "refund", "contact", "privacy", "terms"]
IN_VIEW = "a=>{const r=document.getElementById(a).getBoundingClientRect();return r.height>0&&r.top<innerHeight&&r.bottom>0}"
# 試用版裡的假資料金額：檔案 → 寫死的字串（其他金額是程式跑出來的）
FAKE_MONEY = {"home/armory.js": ["NT$0", "NT$300", "NT$1,200"], "home/apps/pos.js": ["NT$0"]}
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

    # 官網不先報價：各頁的文字、meta 與結構化資料都不能有金額。只放過 /about/ 的退款條款彈窗（條款本文）
    for path in PAGES[1:] + ["/shop/"]:
        text = (ROOT / path.strip("/") / "index.html").read_text(encoding="utf-8")
        text = re.sub(r"<style>.*?</style>", "", text, flags=re.S)
        if path == "/about/":
            text, n = re.subn(r'<dialog class="terms" id="terms".*?</dialog>', "", text, flags=re.S)
            check(n == 1, "/about/ 找不到退款條款彈窗")
        if path == "/shop/" and S.SHOP_LIVE:
            continue
        for pat in (r"NT\$\s*[\d,]+", r"[\d,]+\s*元起", r"起算價", r"服務與價格", r'"(?:price|minPrice|priceRange|priceSpecification)"'):
            hit = re.findall(pat, text)
            check(not hit, f"{path} 還有價格字樣 {hit[:3]}")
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


def home(b):
    about = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    want_id = re.search(r'data-website-id="([^"]+)"', about).group(1)
    for w, h in SIZES:
        pg = b.new_page(viewport={"width": w, "height": h})
        log = watch(pg)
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
            check(pg.evaluate("window.NH_INTAKE_API===undefined"), "NH_INTAKE_API 不該有值")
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

        # 需求層：選類別 → 三題 → 送出連結帶到需求單
        pg.locator(".nd-opt").nth(1).click()
        kind = pg.locator(".nd-opt").nth(1).inner_text()
        qs, ans = pg.locator(".nd-qt").all_inner_texts(), []
        for _ in range(3):
            c = pg.locator(".nd-open .nd-chip").first
            ans.append(c.inner_text())
            c.click()
        href = pg.get_attribute(".nd-main .nd-send", "href")
        head = "https://line.me/R/oaMessage/%40nuohao/?"
        got = urllib.parse.unquote(href[len(head):])
        check(href.startswith(head) and kind in got and all(q in got and a in got for q, a in zip(qs, ans)), f"{w} 送出連結沒帶到需求單：{got}")

        # 追蹤事件：換掉 umami 之後逐一點，不離開本頁
        pg.evaluate("""()=>{window.__ev=[];window.umami={track:n=>__ev.push(n)};
          document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()});
          for(const s of ['.cd-more','.cd-cta a','.nd-opt[data-id=pos]','.nd-main .nd-send','.ft nav a'])document.querySelectorAll(s).forEach(a=>a.click())}""")
        ev = pg.evaluate("__ev")
        for e in ["hero-more", "hero-need-cta", "need-kind-pos", "need-send-line", *H.FOOT.values(), "footer-privacy"]:
            check(ev.count(e) == 1, f"{w} 事件 {e} 送了 {ev.count(e)} 次")
        check(not log["err"], f"{w} 首頁操作時主控台錯誤 {log['err'][:3]}")
        check(overflow(pg) <= 0, f"{w} 首頁操作後橫向溢出")

        pg.goto(BASE + "/")
        pg.wait_for_timeout(1500)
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
