// background.js - Service Worker，负责调用翻译 API

const DEFAULT_API_URL = 'http://127.0.0.1:8000/v1';
const DEFAULT_MODEL = 'Huihui-Qwen3.5-9B-abliterated-mlx-4bit';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TRANSLATE') {
    handleTranslate(message.text, message.targetLang)
      .then(translated => sendResponse({ success: true, translated }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // 保持消息通道开放（异步响应必须）
  }
  
  if (message.type === 'GET_MODELS') {
    getModels()
      .then(models => sendResponse({ success: true, models }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function getModels() {
  const config = await getConfig();
  const apiUrl = (config.apiUrl || DEFAULT_API_URL).replace(/\/$/, '');
  
  const headers = {};
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }
  
  const response = await fetch(`${apiUrl}/models`, {
    method: 'GET',
    headers: headers,
  });

  if (!response.ok) {
    let errMsg = `获取模型列表失败 (${response.status})`;
    try {
      const errData = await response.json();
      errMsg = errData?.error?.message || errMsg;
    } catch (_) {}
    throw new Error(errMsg);
  }

  const data = await response.json();
  return data?.data?.map(m => m.id) || [];
}

async function handleTranslate(text, targetLang = 'English') {
  // 从 storage 读取配置
  const config = await getConfig();

  const apiUrl = (config.apiUrl || DEFAULT_API_URL).replace(/\/$/, '');
  const model = config.model || DEFAULT_MODEL;
  
  const systemPrompt = `You are a professional translator. Translate the Chinese text to ${targetLang}. Output only the translated text, no explanations.`;

  const headers = {
    'Content-Type': 'application/json',
  };
  
  // 如果有 API Key，添加到 header
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }

  const response = await fetch(`${apiUrl}/chat/completions`, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text }
      ],
      temperature: 0.3,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    let errMsg = `API 请求失败 (${response.status})`;
    try {
      const errData = await response.json();
      errMsg = errData?.error?.message || errMsg;
    } catch (_) {}
    throw new Error(errMsg);
  }

  const data = await response.json();
  const translated = data?.choices?.[0]?.message?.content?.trim();

  if (!translated) {
    throw new Error('API 返回内容为空');
  }

  return translated;
}

function getConfig() {
  return new Promise(resolve => {
    chrome.storage.sync.get({
      apiUrl: 'http://127.0.0.1:8000/v1',
      apiKey: '',
      model: '',
    }, resolve);
  });
}
