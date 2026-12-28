# -*- coding: utf-8 -*-
"""網站共用設定。換網域時用 `py tools/set_domain.py 新網域`，不要手動改。"""

# 網站根網址（不含結尾斜線）
SITE = "https://nuohao.tw"

# Umami 追蹤碼
UMAMI_ID = "61f8dd1d-a873-4ab9-80a0-dcf2a8809eeb"
UMAMI_DOMAINS = "nuohao.tw,tonyging.github.io"

# 對外的官方頁面（給搜尋引擎辨認同一個品牌）
SAME_AS = [
    "https://line.me/R/ti/p/@nuohao",
    "https://www.tasker.com.tw/workroom/nuohao",
    "https://www.linkedin.com/in/tony-chin-15b0aa38b",
    "https://www.pro360.com.tw/service/327978",
]

# 線上購買頁（/shop/）結帳按鈕連到的 TapPay 付款連結。
# 空字串＝按鈕是「LINE 下單」（預填訂購訊息，我們再把付款連結傳給客人）；
# 有值＝按鈕改成「前往結帳」，連到這個付款連結。填好後重跑 build_pages.py。
SHOP_PAY_URL = ""

# 線上購買頁要不要上架。False＝/shop/ 只轉回首頁，頁尾與 sitemap 都不列（2026-12-28 下架）。
# 恢復步驟見 docs/home-v2.md「恢復購買頁」。
SHOP_LIVE = False
# 需求層後端（Cloudflare Worker nuohao-need）：AI 挑題、記錄客人打的那句話。清空字串＝退回瀏覽器關鍵字挑題
INTAKE_API = "https://nuohao-need.knowhow.workers.dev"
