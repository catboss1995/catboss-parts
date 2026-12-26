# 貓大的零件開發鋪

貓大自製軟體的下載站。純靜態網站：沒有建置步驟、沒有相依套件，**所有內容都寫在 `data/software.json`**。

```
index.html            首頁：軟體列表、分類、搜尋、排序
software.html         軟體介紹頁（software.html?id=<軟體 id>）
data/software.json    ← 唯一需要編輯的資料檔
assets/app.js         讀取資料檔並畫出頁面（通常不用改）
assets/style.css      樣式
assets/icons/         軟體圖示
assets/screenshots/   軟體截圖（介紹頁以輪播＋全螢幕燈箱顯示）
assets/gallery.js     截圖輪播與燈箱（可拖曳、觸控滑動、方向鍵、Esc）
assets/journey3d.js   首頁捲動 3D 動畫「拆開貓大」（捲到附近才載入）
assets/nomoney.js     會動的插畫「No Money, No Commission!」（骨架動畫；零件由 scripts/nomoney-layers.py 從原稿圖層切出）
screenshots-inbox/    放原始截圖的暫存區（不進 git）
release-assets/       要上傳到 GitHub Releases 的檔案（不進 git）
scripts/validate.mjs  檢查資料檔有沒有寫錯
scripts/sync-releases.mjs 從 GitHub Releases 同步最新版本
scripts/prerender.mjs 產生靜態頁、sitemap.xml、robots.txt、llms.txt（改完資料後要跑）
software-*.html       每個軟體的靜態頁（自動產生，網址 /software-<id>）
article-*.html        每篇知識文章的靜態頁（自動產生，網址 /article-<id>）
_headers              Cloudflare Pages 的 HTTP 標頭設定
```

## 本機預覽

網頁用 `fetch` 讀資料檔，直接雙擊 HTML 會讀不到，請開一個本機伺服器（擇一）：

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

```powershell
npx serve -l 8080
```

然後打開 <http://127.0.0.1:8080/>。

## 版本自動同步

`.github/workflows/sync-releases.yml` 每 15 分鐘檢查一次 GitHub Releases（GitHub 忙的時候會延遲或跳過，所以網頁打開時也會直接查一次最新版），有新版就更新版本號、日期、下載連結、檔案大小、SHA-256 和更新紀錄，重新產生靜態頁後提交，Cloudflare 會接著部署。想立刻更新：GitHub → Actions → 同步最新版本 → Run workflow。

- 預設找 `site.downloadRepo` 裡標籤為 `<軟體 id>-v版本號` 的發行版；放在別的倉庫就在軟體資料加 `release`（`repo`、`tagPrefix`、選填 `changelogUrl`），範例見靈光閣。
- 新版的檔名要和舊版一樣（只有版本號不同），缺檔時會保留舊版並在執行紀錄顯示警告。

## 動態效果

- 首屏右邊的「最新上架」自動取最近更新的軟體和它的第一張截圖。three.js 版本在 `index.html` 的 importmap 指定。
- 主視覺移出畫面或分頁切到背景時會暫停動畫；系統開啟「減少動態」時只顯示靜態畫面，淡入效果也會關閉。
- 跑馬燈下面的「拆開貓大」是捲動控制的 3D 動畫（`assets/journey3d.js`）：長角烏鴉轉近 → 炸開 → 穿過齒輪隧道 → 工作台。螢幕自動取最近更新的 4 個軟體的第一張截圖。捲動長度改 `style.css` 的 `.has-journey .journey` 的 `height`，文字在 `index.html` 的 `#journey`。減少動態、省流量或不支援 WebGL2 時整區不顯示。
- 首頁「OUR WORKS」區塊會從每個軟體取前兩張截圖，輪流排成環形輪播（推薦的軟體排前面），點中間那張進介紹頁。
- 右上角的月亮／太陽按鈕切換亮色與「星空暗色」皮膚（`assets/theme.js`）。選擇會記在瀏覽器裡；沒選過就跟著系統的深色模式。暗色時背景會畫閃爍的星星與流星，分頁切到背景時暫停。
- 內容區最寬 1440px（`style.css` 的 `--maxw`）。
- 截圖在頁內輪播，點圖片開全螢幕燈箱，不會開新分頁。截圖比例不限，建議寬度 1600px 以上、存成 WebP 或 PNG。

## 新增一個軟體

1. 把圖示放進 `assets/icons/`（建議 128×128 以上的正方形 PNG），截圖放進 `assets/screenshots/`。
2. 在 `data/software.json` 的 `software` 陣列加一筆（可以複製 Pinterest Ad Blocker 那筆來改）：

   | 欄位 | 必填 | 說明 |
   |---|---|---|
   | `id` | ✔ | 網址用的代號，小寫英數與 `-`，例如 `my-tool` → `software.html?id=my-tool` |
   | `name` | ✔ | 軟體名稱 |
   | `category` | ✔ | 對應 `categories` 裡的 `id`；要新分類就在 `categories` 加一筆，分類的 `icon` 填圖示名稱：`browser`、`monitor`、`terminal`、`phone`、`globe`、`box`、`grid`（定義在 `assets/app.js` 的 `ICONS`） |
   | `summary` | ✔ | 列表上顯示的一句話介紹 |
   | `version` | ✔ | 目前版本，例如 `1.2.0` |
   | `updated` | ✔ | 更新日期 `YYYY-MM-DD`，首頁預設依這個排序 |
   | `icon` | | 圖示路徑；沒填會用名稱第一個字當圖示 |
   | `license`、`platforms`、`tags`、`featured` | | 授權、支援平台、搜尋標籤、是否顯示「推薦」 |
   | `description` | | 詳細介紹，空一行（`\n\n`）分段 |
   | `features` | | 主要功能清單 |
   | `cover` | | 首頁卡片的封面圖；沒填就用第一張截圖 |
   | `homepage` | | 官方網站網址（https）；介紹頁下載區會多一顆「官網」按鈕，資訊欄也會顯示 |
   | `source` | | 原始碼網址（https），顯示為「原始碼 GitHub ↗」 |
   | `screenshots` | | `[{ "src": "assets/screenshots/xxx.png", "caption": "說明" }]`；`src` 留空會顯示「截圖準備中」 |
   | `requirements` | | 系統需求 `[{ "label": "作業系統", "value": "Windows 10 以上" }]` |
   | `install` | | 安裝步驟清單 |
   | `downloads` | | 下載檔，見下方 |
   | `changelog` | | 更新紀錄，**最新的放最前面** `[{ "version", "date", "notes": [] }]` |

3. 檢查有沒有寫錯：

   ```powershell
   node scripts/validate.mjs
   ```

4. 本機預覽確認沒問題後 commit、push，Cloudflare Pages 會自動重新部署。

### 下載檔（GitHub Releases）

下載檔放在**這個網站倉庫**的 GitHub Releases（倉庫需為公開，訪客才下載得到；軟體本身的原始碼倉庫可以維持私人）。每個軟體的每個版本用一個 tag，命名規則 `<軟體 id>-v<版本>`。

`downloads` 每一筆：

```json
{
  "label": "下載 v1.1.0（zip）",
  "file": "pinterest-adblock-1.1.0.zip",
  "tag": "pinterest-adblock-v1.1.0",
  "size": "24 KB",
  "sha256": "（選填，會顯示在頁面上讓使用者核對）",
  "note": "（選填，按鈕下方的小字）"
}
```

網站會自動組出下載網址 `https://github.com/<site.downloadRepo>/releases/download/<tag>/<file>`。檔案若放在別處，改填 `"url": "https://..."` 即可（就不需要 `tag`、`file`）。

上傳步驟（需已安裝並登入 `gh`）：

```powershell
gh release create pinterest-adblock-v1.1.0 release-assets/pinterest-adblock-1.1.0.zip --repo catboss1995/catboss-parts --title "Pinterest Ad Blocker v1.1.0" --notes "改善偵測、只隱藏不刪除、補齊版面空位"
```

取得檔案的 SHA-256（填進 `sha256`）：

```powershell
(Get-FileHash release-assets/pinterest-adblock-1.1.0.zip -Algorithm SHA256).Hash.ToLower()
```

### 檔案放在其他倉庫的軟體

像靈光閣的安裝檔在 `catboss1995/lumina-craft-releases`，`downloads` 直接填完整的 `url`，不需要複製檔案過來；`file` 與 `sha256` 只是給頁面顯示用。

### 發布新版本（既有軟體）

1. 打包新檔放進 `release-assets/`，用新 tag 執行 `gh release create`。
2. 在 `data/software.json` 更新該軟體的 `version`、`updated`、`downloads`，並在 `changelog` **最前面**加一筆。
3. `node scripts/validate.mjs`，commit、push。

## 部署到 Cloudflare Pages

1. 在 GitHub 建立**公開**倉庫 `catboss1995/catboss-parts`（名稱若不同，記得改 `data/software.json` 的 `site.downloadRepo`），把這個資料夾 push 上去：

   ```powershell
   git init -b main
   git add .
   git commit -m "Initial site"
   gh repo create catboss1995/catboss-parts --public --source . --push
   ```

2. 登入 Cloudflare 後台 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，選擇 `catboss-parts` 倉庫。
3. 建置設定：
   - Framework preset：**None**
   - Build command：**留空**
   - Build output directory：**`/`**
4. 按 **Save and Deploy**。完成後網址為 `https://<專案名稱>.pages.dev`，之後每次 push 到 `main` 都會自動更新。
5. （選用）在專案的 **Custom domains** 綁定自己的網域。

不想連 GitHub 也可以用 Wrangler 直接上傳：

```powershell
npx wrangler pages deploy . --project-name catboss-parts
```

> 注意：用 Wrangler 直接上傳時，`release-assets/` 也會被一起上傳，請先移開該資料夾，或只上傳網站需要的檔案。

Cloudflare Pages 會把 `software.html?id=x` 轉成 `/software?id=x`，查詢參數會保留，不影響使用。

## 推薦其他開發者的作品

首頁推薦區塊（好作品・好站・好工具）的資料在 `data/software.json` 最後的 `recommended`。新增一筆：

```json
{
  "group": "works",
  "name": "作品名稱",
  "author": "作者",
  "kind": "iOS／Android App",
  "summary": "一兩句介紹",
  "url": "https://點卡片會開的網址",
  "tags": ["獸圈", "社群"],
  "links": [{ "label": "官網", "url": "https://..." }],
  "hue": 150
}
```

- `group` 決定放在哪一組：`works`（好作品，預設）、`ai`（AI 專區）、`sites`（推薦站點）、`tools`（推薦工具）。
- `image`（選填）是卡片上方的預覽圖，放在 `assets/picks/`，建議 800×500 的 webp。沒填會顯示彩色字首。
- `logo`（選填）是圖片左下角方框裡的網站 Logo，放在 `assets/picks/logos/`（png 或 svg，128px 左右）。沒填會顯示彩色字首。
- `tags` 會變成 #標籤，訪客點標籤可以篩選。
- 卡片頭像用作品名稱第一個字自動產生，不放別人的 Logo；`hue`（0–360）可選，決定頭像與光暈的顏色。
- 網址只接受 `https://`。沒有任何一筆時，整個區塊會自動隱藏。

## 知識專區（寫文章）

選單的「知識專區」是 `knowledge.html`，文章放在 `data/knowledge.json` 的 `articles`。新增一篇：

```json
{
  "id": "my-article",
  "title": "文章標題",
  "category": "install",
  "summary": "列表卡片上的一兩句簡介",
  "updated": "2026-12-21",
  "tags": ["標籤"],
  "related": ["lumitranslate-ai"],
  "blocks": [
    { "p": "一段文字，可用 **粗體** 和 `程式碼`" },
    { "h": "小標題" },
    { "ol": ["步驟一", "步驟二"] },
    { "ul": ["重點一", "重點二"] },
    { "code": "可以一鍵複製的指令" },
    { "img": "assets/kb/圖.webp", "dark": "assets/kb/圖-dark.webp", "w": 1280, "h": 720, "caption": "圖說（dark 可省略）" },
    { "imgs": [{ "img": "assets/kb/a.webp", "caption": "並排兩到三張" }, { "img": "assets/kb/b.webp" }] },
    { "tip": "綠色的小提醒" },
    { "warn": "橘色的注意事項" },
    { "links": [{ "label": "按鈕文字", "url": "https://..." }] }
  ]
}
```

- `id` 會變成網址 `knowledge.html?a=my-article`，請用英文小寫和連字號。
- `category` 要對到 `categories` 裡的 `id`；想加新分類，就在 `categories` 多加一筆。
- `related` 填軟體的 `id`，文章右側會出現「相關軟體」。
- `cover` 是封面海報上的大字：`{ "word": "SHA-256", "sub": "CHECKSUM · VERIFY" }`。封面由程式自動畫，風格跟著分類的 `style` 走：`label`（黑白標籤）、`red`（紅灰海報）、`blue`（藍色網點）。
- 比較表用 `{ "table": { "head": ["欄"], "rows": [["值"]] } }`，資料來源用 `{ "sources": [{ "label": "名稱", "url": "https://..." }] }`。
- 新文章加在 `articles` 的**最後面**（編號才不會變），列表會自動依日期由新到舊排。
- 配圖用 `node scripts/kb-figs.mjs scripts/figs/<文章 id>.json` 產生。每日自動寫文章的規則在 `docs/daily-articles.md`。
- 內文不接受 HTML，只支援上面這些區塊；連結只能是 https 或站內網址。

## 改完資料之後：重新產生靜態頁（搜尋引擎、AI 助理才看得到）

網頁內容原本都靠 JavaScript 畫出來，搜尋引擎和 ChatGPT、Claude、Perplexity 這類 AI 助理常常讀不到。
`scripts/prerender.mjs` 會用瀏覽器把每一頁畫好，存成靜態 HTML，並更新 `sitemap.xml`、`robots.txt`、`llms.txt`。
改了 `data/software.json` 或 `data/knowledge.json` 之後：

```powershell
node scripts/validate.mjs
node scripts/prerender.mjs
```

也會順便產生手機用小張截圖（`assets/screenshots/sm/`）和社群分享縮圖（`assets/og/`）。

需要 Playwright 和 sharp。沒有全域安裝的話，先 `npm i -g playwright sharp`，或設定 `PLAYWRIGHT_FROM`、`SHARP_FROM` 指向任一個裝了它們的專案的 package.json。
產生的 `index.html`、`knowledge.html`、`404.html`、`software-*.html`、`article-*.html` 要一起提交。舊網址 `software.html?id=…`、`knowledge.html?a=…` 仍然可以用。
