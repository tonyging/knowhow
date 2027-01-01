# -*- coding: utf-8 -*-
"""從草圖產生正式站首頁（根目錄 index.html ＋ home/）。

用法（在 repo 根目錄）：
    py -X utf8 tools/build_home.py                 用預設的草圖資料夾
    py -X utf8 tools/build_home.py <草圖資料夾>

草圖只讀不寫；草圖更新後重跑就會帶入最新版。index.html 與 home/ 都是產出，不要手動修改。
草圖結構和這支腳本預期的不一樣時會直接報錯停下，不會寫出半套。

補進正式站的東西：title／description／canonical／og／favicon／JSON-LD／Umami、data-track 送事件的腳本、
頁尾小入口改成站內的 /about/#…、隱私說明連結。
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import site_config as S  # noqa: E402

DRAFT = ROOT.parent.parent / "nuohao-site-redesign" / "samples" / "card-150"
OUT = "home"

TITLE = "諾豪資訊｜客製系統開發、官網、LINE 整合｜你沒講的，才是我們的工作"
DESC = "諾豪資訊做企業內部系統、官網與 LINE 整合，進銷存、預約、店務 POS 都能線上試用，也可以直接把需求送過來。"

# 頁尾小入口：草圖裡的舊錨點 → (站內網址, 事件名稱)
FOOT = {
    "portfolio": "footer-works",
    "services": "footer-services",
    "flow": "footer-flow",
    "refund": "footer-refund",
}

# 不能出現在公開檔案裡的字（草圖註解裡的內部備註）
BANNED = ["示範模式", "阿金", "879gqgah", "一人公司", "side-business", "來源：", "實際問過", "通用骨架"]

TRACK_JS = """<script>
/* 成效追蹤：點擊帶有 data-track 的元素時送出事件。分析腳本未載入時什麼都不會發生。 */
document.addEventListener("click",function(e){
  var el=e.target.closest&&e.target.closest("[data-track]"); if(!el) return;
  try{ if(window.umami&&typeof window.umami.track==="function") window.umami.track(el.getAttribute("data-track")); }catch(x){}
},true);
</script>"""


def need(ok, msg):
    if not ok:
        sys.exit(f"build_home：{msg}（草圖結構變了？沒有寫入任何檔案）")


def sub1(pattern, repl, text, what):
    out, n = re.subn(pattern, repl, text)
    need(n == 1, f"預期剛好一處「{what}」，實際 {n} 處")
    return out


def strip_js_comments(text):
    """拿掉草圖的註解（含內部備註）。只處理行首或空白後面的 /*…*/，與程式碼行尾的「 // 」。"""
    text = re.sub(r"(^|(?<=\s))/\*.*?\*/", "", text, flags=re.S | re.M)
    text = re.sub(r"(?m)(^|(?<=[,;\[\](){}]))[ \t]*// .*$", "", text)
    return re.sub(r"\n(?:[ \t]*\n)+", "\n", re.sub(r"(?m)[ \t]+$", "", text)).lstrip("\n")


def jsonld():
    """公司資料沿用 /about/ 的 Organization（同一個 @id），拿掉帶價格的服務清單、作品清單與個人姓名。"""
    about = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', about, re.S)
    graph = json.loads(m.group(1))["@graph"]
    org = next(n for n in graph if n["@type"] == "Organization")
    site = next(n for n in graph if n.get("@id") == S.SITE + "/#website")
    for k in ("hasOfferCatalog", "subjectOf", "founder"):
        org.pop(k, None)
    page = {
        "@type": "WebPage", "@id": S.SITE + "/#webpage", "url": S.SITE + "/", "name": TITLE, "description": DESC,
        "inLanguage": "zh-Hant-TW", "isPartOf": {"@id": S.SITE + "/#website"}, "about": {"@id": S.SITE + "/#org"},
    }
    return json.dumps({"@context": "https://schema.org", "@graph": [org, site, page]}, ensure_ascii=False, indent=2).replace("</", "<\\/")


def legacy_redirect(page):
    """舊首頁的段落錨點（/#portfolio…）轉到 /about/。名單取自 /about/ 實際的 id，扣掉新首頁自己有的。"""
    about = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    mine = set(re.findall(r'\sid="([^"]+)"', page)) | {"top"}
    ids = [i for i in re.findall(r'\sid="([a-z-]+)"', about) if i not in mine and i != "menu" and not i.endswith("-t")]
    need({"portfolio", "services", "flow", "refund", "contact", "privacy"} <= set(ids), "/about/ 少了舊首頁的段落")
    return ('<script>/* 舊首頁的段落連結轉到 /about/，保留網址上的來源標記 */\n'
            f'if(/^#({"|".join(ids)})$/.test(location.hash))location.replace("/about/"+location.search+location.hash)</script>\n')


def head_extra():
    t, d = html.escape(TITLE), html.escape(DESC)
    return f"""<title>{t}</title>
<meta name="description" content="{d}">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#0E7A55">
<link rel="canonical" href="{S.SITE}/">
<link rel="alternate" hreflang="zh-Hant-TW" href="{S.SITE}/">
<link rel="alternate" hreflang="x-default" href="{S.SITE}/">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="諾豪資訊 Knowhow">
<meta property="og:locale" content="zh_TW">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{S.SITE}/">
<meta property="og:image" content="{S.SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="諾豪資訊 Knowhow：把專業知識，變成可以直接使用的成品">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t}">
<meta name="twitter:description" content="{d}">
<meta name="twitter:image" content="{S.SITE}/og.png">
<link rel="icon" href="logo.png">
<script defer src="https://cloud.umami.is/script.js" data-website-id="{S.UMAMI_ID}" data-domains="{S.UMAMI_DOMAINS}" data-do-not-track="true"></script>
<script type="application/ld+json">
{jsonld()}
</script>"""


def main():
    draft = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DRAFT
    need((draft / "index.html").is_file(), f"找不到草圖 {draft}")
    page = (draft / "index.html").read_text(encoding="utf-8")
    files = {}  # 相對於 home/ 的路徑 → 內容（bytes）

    # 1) 引用的檔案：全部搬到 home/，同時改路徑
    def move(m):
        attr, ref = m.group(1), m.group(2)
        if re.match(r"[a-z][a-z0-9+.-]*:|[#/]", ref):
            return m.group(0)
        src = draft / ref
        need(src.is_file(), f"草圖引用了不存在的檔案 {ref}")
        if src.suffix in (".js", ".css"):
            text = src.read_text(encoding="utf-8")
            if src.suffix == ".js":
                text = strip_js_comments(text)
                if ref == "need-bank.js":
                    text = re.sub(r',\s*"src":\s*"[^"]*"', "", text)  # 題目出處是內部備註，頁面用不到
                    text = text.replace("要不要讓客人線上刷卡？", "要不要讓客人線上付款？")  # 全站不寫刷卡；關鍵字照留，客人會這樣打
                # JS 裡的圖片路徑是相對於頁面，正式站根目錄要有同名圖
                for img in re.findall(r'["\'(](img/[^"\')]+)', text):
                    need((ROOT / img).is_file(), f"{ref} 用到的 {img} 不在正式站 repo")
            files[ref] = text.encode("utf-8")
        else:
            files[ref] = src.read_bytes()
        return f'{attr}="{OUT}/{ref}"'

    page = re.sub(r'\b(href|src)="([^"]*)"', move, page)
    need(len(files) >= 10, f"只找到 {len(files)} 個引用檔案")

    if S.INTAKE_API:
        tag = f'<script src="{OUT}/need.js"></script>'
        need(page.count(tag) == 1, "找不到 need.js 的 script 標籤")
        page = page.replace(tag, f'<script>window.NH_INTAKE_API="{S.INTAKE_API.rstrip("/")}"</script>\n' + tag)
    order = [page.find(f'src="{OUT}/{n}"') for n in ("need-bank.js", "need.js")]
    need(0 < order[0] < order[1], "題庫 need-bank.js 必須在 need.js 之前載入")

    # 2) head
    page = sub1(r"<title>.*?</title>", lambda _: legacy_redirect(page) + head_extra(), page, "<title>")

    # 3) 頁尾小入口與首屏「作品與細節」
    for anchor, event in FOOT.items():
        page = sub1(rf'<a (?:data-track="[^"]*" )?href="https://nuohao\.tw/(?:about/)?#{anchor}"(?: data-track="[^"]*")?>',
                    f'<a href="/about/#{anchor}" data-track="{event}">', page, f"頁尾 #{anchor}")
    page = sub1(r'(data-track="footer-refund">[^<]*</a>)',
                r'\1' + '\n    <a href="/about/#privacy" data-track="footer-privacy">隱私說明</a>', page, "頁尾最後一個入口")
    page = sub1(r'<a class="cd-more" href="#more"(?: data-track="[^"]*")?>',
                '<a class="cd-more" href="#more" data-track="hero-more">', page, "作品與細節")

    # 4) 追蹤腳本、產生註記
    page = sub1(r"</body>", lambda _: TRACK_JS + "\n</body>", page, "</body>")
    page = sub1(r"<body>", "<body>\n<!-- 由 tools/build_home.py 產生，不要手動修改 -->", page, "<body>")

    # 首屏的點點底紋（.cd::before 是 fixed）會蓋在頁尾上，小入口點不到；草圖修好之後這行也無害
    page = sub1(r"</head>", "<style>.ft{position:relative}</style>\n</head>", page, "</head>")

    need('<html lang="zh-Hant-TW">' in page, "html lang 不是 zh-Hant-TW")
    texts = {"index.html": page, **{k: v.decode("utf-8") for k, v in files.items() if k.endswith((".js", ".css"))}}
    for name, text in texts.items():
        for w in BANNED:
            need(w not in text, f"{name} 出現「{w}」")

    # 5) 全部檢查過才寫檔
    shutil.rmtree(ROOT / OUT, ignore_errors=True)
    for rel, data in files.items():
        p = ROOT / OUT / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data.replace(b"\r\n", b"\n") if rel.endswith((".js", ".css")) else data)
    (ROOT / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"已產生 index.html 與 {OUT}/（{len(files)} 個檔案），來源 {draft}")


if __name__ == "__main__":
    main()
