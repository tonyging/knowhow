# 新首頁（home-v2）

2026-12-28 起，根目錄首頁改成一頁式：主張＋可操作試用版，下面一層「把需求丟過來」。原本的首頁整頁搬到 `/about/`。

README 裡寫「`index.html` 是手寫的中文原稿」的地方，現在指的是 `about/index.html`（README 當時有別人未提交的修改，沒有一起改）。

## 哪個檔案從哪裡來

| 網址／檔案 | 來源 | 怎麼改 |
|---|---|---|
| `/`（`index.html`、`home/`） | 草圖 `nuohao-site-redesign\samples\card-150\` | 改草圖，重跑 `py -X utf8 tools/build_home.py`；不要手動改產出 |
| 首頁的 title、description、結構化資料、頁尾連結、追蹤事件 | `tools/build_home.py` | 改腳本再重跑 |
| `/about/`（`about/index.html`） | 手寫，搬自原本的首頁 | 直接改。服務、作品、流程、維運、退款、客服資訊、隱私說明都在這裡 |
| 服務頁、作品頁、`/shop/`、`sitemap.xml` | `tools/pages_content.py`＋`tools/build_pages.py` | 照舊；連到段落一律是 `/about/#…` |

- 首頁的公司資料（JSON-LD）從 `about/index.html` 讀，去掉價格、作品清單與個人姓名；改了 `/about/` 的公司資料要重跑 `build_home.py`。
- `build_home.py` 會拿掉草圖 JS 的註解（裡面有內部備註），草圖結構和預期不同時會報錯停下，不寫檔。
- `/about/#privacy`、`/about/#terms` 會直接打開對應的彈窗。
- 舊首頁的段落連結（`/#portfolio` 等）會自動轉到 `/about/#…`，名單由 `build_home.py` 依 `/about/` 的 id 產生；`#need`、`#more` 是新首頁自己的，不轉。
- 泰文、日文版仍然隱藏，來源改成 `about/index.html`，要加回來時會產生在 `about/th/`、`about/ja/`。新首頁只有中文。
- 後端網址 `window.NH_INTAKE_API` 沒有設定，需求單用 LINE 對話框連結送出。之後接上後端時，隱私說明的「本站不另外儲存」要跟著改。

## 驗證

```
py -X utf8 tools/build_home.py
py -X utf8 tools/build_pages.py
py -X utf8 tools/check_home.py
```

`check_home.py` 要顯示 ALL PASS 才能上線；截圖在 `docs/home-v2-shots/`。

## 回滾

合併時用 `git merge --no-ff home-v2`，整批就是一個合併提交，回滾只要：

```
git revert -m 1 <合併提交>
git push
```

`/about/` 會跟著消失，其他頁的連結會一起改回首頁錨點。
