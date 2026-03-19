# 🌐 Triple-Space Translate - Chrome Extension

Type Chinese in any input field on any webpage, **tap the spacebar 3 times quickly**, and it will be automatically translated to English. Works on WhatsApp, Telegram, Twitter, and all websites.

## ✨ Features

- ⌨️ **Triple-space trigger** — translate without leaving the input field
- 🌍 **Works everywhere** — WhatsApp Web, Telegram, Twitter/X, Gmail, and more
- 🔌 **OpenAI-compatible API** — supports OpenAI, DeepSeek, Moonshot, Ollama, etc.
- 📱 **WhatsApp smart detection** — auto-detects target language from contact's phone number
- 🎯 **Language commands** — type `/fr Hello` to translate to French, `/ja Hello` to Japanese
- 🔒 **Privacy-first** — data only goes to your own configured API endpoint

## 📦 Installation

1. Clone or download this project:
   ```bash
   git clone https://github.com/wsxw/chrome-translate-extension.git
   ```

2. Open Chrome and navigate to `chrome://extensions/`

3. Enable **Developer mode** (top-right toggle)

4. Click **Load unpacked** and select the project folder

5. The extension icon appears in your toolbar 🎉

## 🚀 Usage

### Basic

1. Type Chinese text in any input field
2. **Tap spacebar 3 times quickly**
3. The Chinese text is replaced with the English translation

### Language Commands

Prefix your input with `/lang-code` to translate to a specific language:

| Input | Result |
|-------|--------|
| `/fr 你好` | Bonjour |
| `/ja 你好` | こんにちは |
| `/ko 你好` | 안녕하세요 |
| `/es 你好` | Hola |
| `/fr Hello` | Bonjour |

Supported codes: `en` `fr` `es` `de` `it` `pt` `ja` `ko` `zh` `ru` `ar` `th` `vi` `nl` `pl` `tr` `id` `ms` `hi` `sv` `no` `da` `el`

### WhatsApp Smart Translation

On WhatsApp Web, the extension auto-detects the target language based on the contact's country code (e.g., `+81` → Japanese, `+33` → French).

## ⚙️ Configuration

Click the extension icon to open settings:

| Setting | Description | Example |
|---------|-------------|---------|
| **API URL** | OpenAI-compatible API base URL | `https://api.openai.com/v1` |
| **API Key** | Authentication key | `sk-...` |
| **Model** | Model name | `gpt-4o`, `deepseek-chat` |
| **System Prompt** | Custom prompt (optional) | Leave empty for default |

### Supported API Providers

- **OpenAI** — `https://api.openai.com/v1`
- **DeepSeek** — `https://api.deepseek.com/v1`
- **Moonshot (Kimi)** — `https://api.moonshot.cn/v1`
- **Ollama (local)** — `http://127.0.0.1:11434/v1`
- Any OpenAI Chat Completions compatible service

## 🏗️ Project Structure

```
chrome-translate-extension/
├── manifest.json      # Extension config (Manifest V3)
├── content.js         # Content script — triple-space listener & text replacement
├── background.js      # Service Worker — translation API calls
├── popup.html         # Settings popup UI
├── popup.js           # Settings popup logic
└── icons/             # Extension icons
```

## 📝 Technical Notes

- Built with **Manifest V3**
- Uses `ClipboardEvent paste` for text replacement — compatible with React-based `contentEditable` inputs (WhatsApp, etc.)
- `isComposing` detection prevents Chinese IME confirmation spaces from triggering translation
- Injected into all frames (`all_frames: true`) to support inputs inside iframes

## 📄 License

MIT
