# cf-workers-ai-openai-proxy

[English](#english) | [繁體中文](#繁體中文)

---

## English

A lightweight, single-file, zero-dependency **Cloudflare Worker** proxy that translates **Cloudflare Workers AI** (Text-to-Image, Chat Completions, and Text Embeddings) into standard **OpenAI API** compatible endpoints (`/v1/images/generations`, `/v1/chat/completions`, `/v1/embeddings`, `/v1/models`).

Designed specifically to solve compatibility issues when integrating Cloudflare Workers AI into **New API**, **One API**, and third-party frontends.

### ✨ Features

- **All-in-One Adaptive Translation**: Automatically routes and translates OpenAI SDK requests (`images/generations`, `chat/completions`, `embeddings`) to native `env.AI.run()` calls.
- **One-Click Model Sync (`/v1/models`)**: Dynamically fetches available models from Cloudflare's official catalog so you can use the "Fetch Models" button directly in New API / One API.
- **Smart Free-Tier Filtering (`ONLY_FREE_MODELS`)**: Enabled by default (`true`) to automatically filter out paid-only models (`paid: true`), protecting free-tier accounts from accidental errors.
- **Payload Sanitization**: Automatically strips non-standard OpenAI fields (such as `modalities`) sent by certain clients to prevent Cloudflare `400 Bad Input` errors.
- **Zero-Code Configuration**: All secrets and toggles are managed via Cloudflare Environment Variables.

### 🚀 Quick Deployment (3 Steps)

#### 1. Create & Deploy Worker
1. Log in to the [Cloudflare Dashboard](https://cloudflare.com) and navigate to **Workers & Pages** -> **Create application** -> **Start with Hello World!** -> **Create Worker**.
2. Name your worker (e.g., `cf-workers-ai-openai-proxy`) and click **Deploy**.
3. Click **Edit code**, replace all default code with [`worker.js`](./worker.js), and click **Deploy**.

#### 2. Configure Bindings & Environment Variables
Go to your Worker's **Settings** page:
1. **Bindings**: Click **Add** -> **Workers AI**, set the Variable name to `AI` (uppercase), and save.
2. **Variables and Secrets**: Add the following environment variables:

| Variable Name | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `API_KEY` | Required | `sk-your-secret-key` | Custom Bearer token used to authenticate requests from New API or your client. |
| `CF_ACCOUNT_ID` | Required | - | Your 32-character Cloudflare Account ID (required for dynamic `/v1/models` fetching). |
| `CF_API_TOKEN` | Required | - | Cloudflare API Token with `Workers AI: Read` permission (required for dynamic `/v1/models` fetching). |
| `ONLY_FREE_MODELS` | Optional | `true` | Set to `true` to filter out paid-only models; set to `false` to return the full catalog. |

*(Note: If `CF_ACCOUNT_ID` and `CF_API_TOKEN` are omitted, `/v1/models` will return a curated list of popular free models, while still allowing any `@cf/...` model ID to be called dynamically.)*

#### 3. Connect to New API / One API
1. Add a new channel in New API and select **OpenAI** as the Channel Type (do not select Cloudflare).
2. **Base URL**: Enter your Worker URL without `/v1` at the end (e.g., `https://cf-workers-ai-openai-proxy.<your-subdomain>.workers.dev`).
3. **Key**: Enter the `API_KEY` you configured in Step 2.
4. Click **Fetch Models** to automatically import all available models, then save.

### ⚠️ Known Limitations

- **Free-Tier API Catalog Behavior**: Cloudflare's `/ai/models/search` endpoint restricts the returned model list based on the account's subscription tier. Because this project was developed and tested on a Free Tier account, `ONLY_FREE_MODELS=false` could not be fully verified against a paid-tier catalog. Pull requests or feedback from paid-tier users are welcome!
- **Experimental Models**: Occasionally, newly released or beta models in Cloudflare's catalog may return HTTP `500` errors on Free Tier accounts even if not explicitly flagged with `paid: true`. Simply uncheck those specific models in your New API channel settings.

---

## 繁體中文

這是一個輕量級、單檔案、零外部依賴的 **Cloudflare Worker** 反向代理網關，能將 **Cloudflare Workers AI** 的圖片生成（FLUX 等）、文字對話與向量嵌入模型，全自動翻譯為標準 **OpenAI API** 格式（`/v1/images/generations`、`/v1/chat/completions`、`/v1/embeddings`、`/v1/models`）。

專為解決 **New API**、**One API** 及第三方前端串接 Cloudflare Workers AI 時，原生渠道不支援 FLUX 生圖、無法一鍵拉取模型以及多餘參數報錯等痛點而設計。

### ✨ 核心特色

- **全功能自適應翻譯**：自動根據請求路徑將標準 OpenAI 格式轉換為 Cloudflare 原生 `env.AI.run()` 呼叫，完美支援生圖與對話。
- **支援一鍵拉取模型（`/v1/models`）**：即時向 Cloudflare 官方目錄查詢最新模型，在 New API 後台直接點擊「獲取模型」即可匯入。
- **免費模型智慧過濾（`ONLY_FREE_MODELS`）**：預設開啟（`true`），自動排除標記為付費限定（`paid: true`）的模型，避免免綁卡帳號誤選報錯。
- **請求參數自動清洗**：自動過濾第三方前端夾帶的非標準欄位（如 `modalities`），解決 Cloudflare 回傳 `400 Bad Input` 的問題。
- **零改動程式碼配置**：所有密碼與開關皆透過 Cloudflare 環境變數控制，部署時無需修改原始碼。

### 🚀 快速部署步驟（3 步驟）

#### 1. 建立並部署 Worker
1. 登入 [Cloudflare 控制台](https://cloudflare.com)，前往 **Workers & Pages** -> **Create application** -> **Start with Hello World!** -> **Create Worker**。
2. 輸入名稱（例如 `cf-workers-ai-openai-proxy`）並點擊 **Deploy**。
3. 點擊 **Edit code**，清空預設程式碼並貼上本專案的 [`worker.js`](./worker.js)，點擊右上角 **Deploy**。

#### 2. 設定綁定與環境變數
進入該 Worker 的 **Settings（設定）** 頁面：
1. **Bindings（綁定）**：點擊 **Add** -> 選擇 **Workers AI**，Variable name 務必填寫大寫 **`AI`** 並儲存。
2. **Variables and Secrets（變數與密鑰）**：新增以下環境變數：

| 變數名稱 | 是否必填 | 預設值 | 說明 |
| :--- | :---: | :--- | :--- |
| `API_KEY` | 必填 | `sk-your-secret-key` | 自訂驗證密碼，填入 New API 渠道的金鑰欄位。 |
| `CF_ACCOUNT_ID` | 必填 | - | 你的 32 碼 Cloudflare Account ID（用於動態拉取 `/v1/models` 清單）。 |
| `CF_API_TOKEN` | 必填 | - | 具備 `Workers AI: Read` 權限的 API Token（需與 `CF_ACCOUNT_ID` 搭配使用）。 |
| `ONLY_FREE_MODELS` | 選填 | `true` | 設為 `true` 自動過濾付費限定模型；設為 `false` 則回傳完整官方模型列表。 |

*(註：若不填寫 `CF_ACCOUNT_ID` 與 `CF_API_TOKEN`，`/v1/models` 會回傳一組精選免費模型清單，但依然支援動態呼叫任何以 `@cf/` 開頭的模型。)*

#### 3. 接入 New API / One API
1. 在 New API 新增渠道，**渠道類型**請選擇 **OpenAI**（切勿選 Cloudflare）。
2. **代理 / Base URL**：填入你的 Worker 網址，結尾**不要**加 `/v1`（例如 `https://cf-workers-ai-openai-proxy.<你的子網域>.workers.dev`）。
3. **金鑰（Key）**：填入你在第 2 步設定的 `API_KEY`。
4. 點擊 **「獲取模型」** 按鈕一鍵匯入所有模型，儲存後即可使用。

### ⚠️ 已知限制與說明（Known Limitations）

- **免費帳號模型目錄限制**：Cloudflare 的 `/ai/models/search` 介面會依據帳號訂閱層級回傳對應清單。由於本專案是在免費層（Free Tier）帳號環境下開發與驗證，作者無法實測付費帳號下 `ONLY_FREE_MODELS=false` 的完整行為，歡迎擁有付費帳號的開發者協助測試並提交 PR！
- **部分測試版模型限制**：極少數新上架或處於 Beta 階段的模型，即便未在屬性中標記 `paid: true`，在免費帳號呼叫時仍可能回傳 HTTP `500` 錯誤，在 New API 渠道設定中取消勾選該模型即可。

## 🙏 Acknowledgments

Co-designed, debugged, and documented with the assistance of Google Gemini.

## 📄 License

[MIT License](./LICENSE)
