# 新首頁（home-v2）

2026-12-28 起，根目錄首頁改成一頁式：主張＋可操作試用版，下面一層「把需求丟過來」。原本的首頁整頁搬到 `/about/`。

README 裡寫「`index.html` 是手寫的中文原稿」的地方，現在指的是 `about/index.html`（README 當時有別人未提交的修改，沒有一起改）。

## 哪個檔案從哪裡來

| 網址／檔案 | 來源 | 怎麼改 |
|---|---|---|
| `/`（`index.html`、`home/`） | 草圖 `nuohao-site-redesign\samples\card-150\` | 改草圖，重跑 `py -X utf8 tools/build_home.py`；不要手動改產出 |
| 首頁的 title、description、結構化資料、頁尾連結、追蹤事件 | `tools/build_home.py` | 改腳本再重跑 |
| `/about/`（`about/index.html`） | 手寫，搬自原本的首頁 | 直接改。服務、作品、流程、維運、退款、客服資訊、隱私說明都在這裡 |
| 服務頁、作品頁、`/shop/`（下架中）、`sitemap.xml` | `tools/pages_content.py`＋`tools/build_pages.py` | 照舊；連到段落一律是 `/about/#…` |

- 首頁的公司資料（JSON-LD）從 `about/index.html` 讀，去掉價格、作品清單與個人姓名；改了 `/about/` 的公司資料要重跑 `build_home.py`。
- `build_home.py` 會拿掉草圖 JS 的註解（裡面有內部備註），草圖結構和預期不同時會報錯停下，不寫檔。
- `/about/#privacy`、`/about/#terms` 會直接打開對應的彈窗。
- 舊首頁的段落連結（`/#portfolio` 等）會自動轉到 `/about/#…`，名單由 `build_home.py` 依 `/about/` 的 id 產生；`#need`、`#more` 是新首頁自己的，不轉。
- 泰文、日文版仍然隱藏，來源改成 `about/index.html`，要加回來時會產生在 `about/th/`、`about/ja/`。新首頁只有中文。
- 後端網址 `window.NH_INTAKE_API` 沒有設定，需求單在瀏覽器裡用關鍵字挑題（題庫 `home/need-bank.js`），再用 LINE 對話框連結送出。接上後端那天要改隱私條文，見下面。

## 驗證

```
py -X utf8 tools/build_home.py
py -X utf8 tools/build_pages.py
py -X utf8 tools/check_home.py
```

`check_home.py` 要顯示 ALL PASS 才能上線；截圖在 `docs/home-v2-shots/`。

## 官網不先報價

首頁、`/about/`、服務頁、案例頁的文字與結構化資料都不寫金額，`check_home.py` 會擋。例外只有 `/about/` 的退款條款彈窗（條款本文）。

## 接上後端（window.NH_INTAKE_API）那天要同步改的隱私條文

現在沒有後端，`about/index.html` 隱私說明寫的「內容只留在你的瀏覽器裡，本站不另外儲存」是事實，不要提前改。設定 `window.NH_INTAKE_API` 的同一次上線，把「需求單」那一條換成下面這段：

```
<li><strong>需求單：</strong>按下「開始問我」時，你寫的那句話會送到本站的後端，再交給 Anthropic 的 AI 服務，用來挑選接下來要問的問題；我們不會要求你在這裡填姓名或電話，也請不要寫進去。按下「用 LINE 送出需求單」時，會先請你用 LINE 登入，需求單的內容再送到諾豪的 LINE 官方帳號。</li>
```

貼上前要先跟後端的實際行為對一次：

- 那句話和需求單在後端存不存、存多久，寫進條文。
- LINE 登入會拿到哪些資料（例如 LINE 顯示名稱、使用者識別碼），寫進條文。
- 後端連不上時會退回瀏覽器挑題＋LINE 對話框，這時內容不經過後端。
- `tools/build_home.py` 的 `BANNED` 擋了 `NH_INTAKE_API=`，`tools/check_home.py` 也檢查它沒有值、首頁沒有對外請求，三處要一起改。

## 恢復購買頁

2026-12-28 起 `/shop/` 下架，只剩轉回首頁的轉址頁。購買頁的內容（`tools/pages_content.py` 的 `SHOP`）與版面（`tools/build_pages.py` 的 `build_shop`）都還在。

1. `tools/site_config.py` 的 `SHOP_LIVE` 改成 `True`。
2. `py -X utf8 tools/build_pages.py`：`/shop/`、各頁頁尾的「線上購買」、`sitemap.xml` 會一起回來。
3. `/about/` 是手寫的，三個入口要手動補：服務區「流程診斷報告」卡、付款方式那段的「線上購買流程診斷」、頁尾「服務說明」。原文用 `git show fff0be4:about/index.html` 找 `../shop/`。
4. `llms.txt` 要列標價的話，補回流程診斷報告的 NT$1,500。
5. 跑 `py -X utf8 tools/check_home.py`。

注意：2026-12-28 已定案不用 TapPay、不在官網收錢，付款只寫匯款。`SHOP` 裡的付款文字還是舊的信用卡版本，恢復前要先改寫，否則 `check_home.py` 會擋。

## 回滾

合併時用 `git merge --no-ff home-v2`，整批就是一個合併提交，回滾只要：

```
git revert -m 1 <合併提交>
git push
```

`/about/` 會跟著消失，其他頁的連結會一起改回首頁錨點。

## 2026-12-28 已接上後端

- `tools/site_config.py` 的 `INTAKE_API` 指向 Worker `nuohao-need`；清空就退回瀏覽器關鍵字挑題。
- 後端只認 `https://nuohao.tw` 的來源，本機預覽一律退回瀏覽器挑題（主控台會有 CORS 訊息，正常）。`check_home.py` 用假回應代替後端。
- 客人打的那句話存在 Worker 的 KV（`log:` 開頭，180 天，不含 IP）。每週匯出：`py -X utf8 side-business/line-oa-kit/need-worker/tools/export_asks.py`，輸出到 `side-business/data/need-asks/`。
- 隱私說明（`about/index.html`）「需求單」一條已照實改寫；LINE 登入連動還沒開，開的那天要再補登入會拿到的資料。
