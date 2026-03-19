// content.js - 注入到所有页面，监听三连空格触发翻译

(function () {
  'use strict';

  if (window.__translateExtensionLoaded) return;
  window.__translateExtensionLoaded = true;

  // ========== 常量 ==========

  const SPACE_THRESHOLD = 3;
  const SPACE_INTERVAL = 600;
  const TOAST_BASE_CSS = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    color: #fff;
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 14px;
    z-index: 2147483647;
    pointer-events: none;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  `;

  const langCodeMap = {
    'en': 'English', 'en-us': 'English', 'en-gb': 'English',
    'fr': 'French', 'es': 'Spanish', 'de': 'German',
    'it': 'Italian', 'pt': 'Portuguese', 'ja': 'Japanese',
    'jp': 'Japanese', 'ko': 'Korean', 'kr': 'Korean',
    'zh': 'Chinese', 'cn': 'Chinese', 'ru': 'Russian',
    'ar': 'Arabic', 'th': 'Thai', 'vi': 'Vietnamese',
    'nl': 'Dutch', 'pl': 'Polish', 'tr': 'Turkish',
    'id': 'Indonesian', 'ms': 'Malay', 'hi': 'Hindi',
    'sv': 'Swedish', 'no': 'Norwegian', 'da': 'Danish',
    'el': 'Greek',
  };

  const countryCodeToLang = {
    '+1': 'English', '+44': 'English', '+34': 'Spanish',
    '+33': 'French', '+49': 'German', '+39': 'Italian',
    '+55': 'Portuguese', '+52': 'Spanish', '+81': 'Japanese',
    '+82': 'Korean', '+86': 'Chinese', '+886': 'Chinese',
    '+852': 'Chinese', '+65': 'English', '+60': 'Malay',
    '+62': 'Indonesian', '+66': 'Thai', '+84': 'Vietnamese',
    '+91': 'Hindi', '+7': 'Russian', '+90': 'Turkish',
    '+971': 'Arabic', '+966': 'Arabic', '+20': 'Arabic',
    '+31': 'Dutch', '+46': 'Swedish', '+47': 'Norwegian',
    '+45': 'Danish', '+48': 'Polish', '+351': 'Portuguese',
    '+30': 'Greek',
  };

  // ========== 状态 ==========

  let spaceCount = 0;
  let spaceTimer = null;
  let isTranslating = false;

  // ========== 工具函数 ==========

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ========== DOM 工具 ==========

  function isEditable(el) {
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'input') {
      const type = (el.type || 'text').toLowerCase();
      return ['text', 'search', 'url', 'email', 'password', ''].includes(type);
    }
    if (tag === 'textarea') return true;
    return el.isContentEditable;
  }

  function getText(el) {
    if (el.isContentEditable) {
      // 对于 contentEditable，优先取 innerText（视觉可见文本）
      return el.innerText || el.textContent || '';
    }
    return el.value || '';
  }

  function hasChinese(text) {
    return /[\u4e00-\u9fff\u3400-\u4dbf\uff00-\uffef]/.test(text);
  }

  // ========== UI 提示 ==========

  function showLoading() {
    removeLoading();
    const el = document.createElement('div');
    el.id = '__translate_loading__';
    el.style.cssText = TOAST_BASE_CSS + 'background: rgba(0,0,0,0.75);';
    el.textContent = '⏳ 翻译中...';
    document.body.appendChild(el);
  }

  function removeLoading() {
    document.getElementById('__translate_loading__')?.remove();
  }

  function showError(msg) {
    removeLoading();
    const el = document.createElement('div');
    el.id = '__translate_error__';
    el.style.cssText = TOAST_BASE_CSS + 'background: #e53e3e;';
    el.textContent = '❌ ' + msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // ========== 语言检测 ==========

  function extractLangCommand(text) {
    const match = text.match(/^\/([a-z]{2}(?:-[a-z]{2})?)\s+/i);
    if (!match) return null;
    const code = match[1].toLowerCase();
    const lang = langCodeMap[code] || langCodeMap[code.split('-')[0]];
    if (!lang) return null;
    return { lang, text: text.slice(match[0].length) };
  }

  function getTargetLanguage(name) {
    if (!name) return 'English';
    const match = name.match(/\+(\d{1,3})/);
    if (match) {
      const code = '+' + match[1];
      if (countryCodeToLang[code]) return countryCodeToLang[code];
    }
    return 'English';
  }

  // ========== 智能文本替换（参考 kiss-translator）==========

  // 写入文本到可编辑元素，支持多种策略
  async function setText(el, text) {
    el.focus();
    await sleep(10);

    const isRichEditor = el.isContentEditable ||
      el.getAttribute?.('contenteditable') === 'true';

    // 步骤 1: 全选内容
    if (typeof el.select === 'function') {
      el.select();
    } else {
      try {
        document.execCommand('selectAll', false, null);
      } catch (_) {
        const sel = window.getSelection();
        sel.removeAllRanges();
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.addRange(range);
      }
    }
    await sleep(50);

    // 步骤 2: 富文本编辑器优先使用 ClipboardEvent paste
    if (isRichEditor) {
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        const pasteEvt = new ClipboardEvent('paste', {
          clipboardData: dt,
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window,
        });
        el.dispatchEvent(pasteEvt);
        await sleep(100);

        // 验证是否替换成功
        const currentText = (el.innerText || el.textContent || '').trim();
        if (currentText.includes(text.trim())) return;
      } catch (_) { /* paste 策略失败，继续尝试 */ }
    }

    // 步骤 3: execCommand insertText 策略
    try {
      const success = document.execCommand('insertText', false, text);
      if (success) {
        await sleep(20);
        if (isRichEditor) {
          const currentText = (el.innerText || el.textContent || '').trim();
          if (currentText.includes(text.trim())) return;
        } else {
          return; // input/textarea 直接返回
        }
      }
    } catch (_) { /* insertText 失败，继续尝试 */ }

    // 步骤 4: 直接赋值兜底（input/textarea）
    if (!isRichEditor) {
      const valueSetter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(el), 'value'
      )?.set;
      if (valueSetter) {
        valueSetter.call(el, text);
      } else {
        el.value = text;
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      // 富文本最终兜底：手动写入
      el.textContent = text;
      el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
    }
  }

  // ========== WhatsApp ==========

  function isWhatsApp() {
    return window.location.host.includes('whatsapp.com');
  }

  function getWhatsAppContactName() {
    try {
      const inputBox = document.querySelector(
        'div[contenteditable="true"][data-tab="10"][role="textbox"]'
      );
      if (inputBox) {
        const ariaLabel = inputBox.getAttribute('aria-label');
        if (ariaLabel?.includes('to ')) {
          const match = ariaLabel.match(/to\s+(.+)$/i);
          if (match?.[1]) return match[1].trim();
        }
      }
      const nameSpan = document.querySelector('header span[dir="auto"]');
      if (nameSpan) {
        const name = nameSpan.textContent?.trim();
        if (name && name.length > 0 && name.length < 100) return name;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  // ========== 翻译 API ==========

  function translateText(text, targetLang) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'TRANSLATE', text, targetLang },
        (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (response?.success) {
            resolve(response.translated);
          } else {
            reject(new Error(response?.error || '翻译失败'));
          }
        }
      );
    });
  }

  // ========== 主逻辑 ==========

  async function handleTranslate(element) {
    const el = element || document.activeElement;
    if (!isEditable(el)) return;

    let rawText = getText(el);
    // 移除末尾的触发空格和换行，保留文本内容
    let text = rawText.replace(/[\s\n\r]+$/, '').replace(/^[\s\n\r]+/, '');
    if (!text) { showError('输入框为空'); return; }

    let targetLang = 'English';
    let hasLangCommand = false;

    const langCommand = extractLangCommand(text);
    if (langCommand) {
      targetLang = langCommand.lang;
      text = langCommand.text;
      hasLangCommand = true;
    } else if (isWhatsApp()) {
      targetLang = getTargetLanguage(getWhatsAppContactName());
    }

    if (!text) { showError('输入框为空'); return; }
    // 如果用户指定了语言命令（如 /fr Hi），跳过中文检测，支持任意语言互译
    if (!hasLangCommand && !hasChinese(text)) { showError('未检测到中文内容'); return; }

    showLoading();
    isTranslating = true;

    try {
      const translated = await translateText(text, targetLang);
      removeLoading();
      await setText(el, translated);
    } catch (err) {
      showError(err.message || '翻译出错');
    } finally {
      isTranslating = false;
    }
  }

  // 监听三连空格
  document.addEventListener('keydown', (e) => {
    if (isTranslating) return;

    // 跳过 IME 输入法正在组合的按键（如拼音输入法用空格选字）
    if (e.isComposing || e.keyCode === 229) return;

    const el = document.activeElement;

    if (e.code === 'Space' && isEditable(el)) {
      spaceCount++;
      clearTimeout(spaceTimer);
      spaceTimer = setTimeout(() => { spaceCount = 0; }, SPACE_INTERVAL);

      if (spaceCount >= SPACE_THRESHOLD) {
        spaceCount = 0;
        clearTimeout(spaceTimer);
        e.preventDefault();
        e.stopPropagation();
        handleTranslate(el);
      }
    } else if (e.code !== 'Space') {
      spaceCount = 0;
      clearTimeout(spaceTimer);
    }
  }, true);

})();
