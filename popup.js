// popup.js

const DEFAULT_SYSTEM_PROMPT =
  'You are a professional translator. Translate the Chinese text to English. Output only the translated text, no explanations.';

const fields = {
  apiUrl: document.getElementById('apiUrl'),
  apiKey: document.getElementById('apiKey'),
  model: document.getElementById('model'),
  systemPrompt: document.getElementById('systemPrompt'),
};

const saveBtn = document.getElementById('saveBtn');
const testBtn = document.getElementById('testBtn');
const statusEl = document.getElementById('status');

// 加载已保存的配置
chrome.storage.sync.get({
  apiUrl: 'http://127.0.0.1:8000/v1',
  apiKey: '',
  model: 'Huihui-Qwen3.5-9B-abliterated-mlx-4bit',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
}, (data) => {
  fields.apiUrl.value = data.apiUrl;
  fields.apiKey.value = data.apiKey;
  fields.model.value = data.model;
  fields.systemPrompt.value = data.systemPrompt;
});

// 获取模型列表
function fetchModels() {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: 'GET_MODELS' },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (response && response.success) {
          resolve(response.models);
        } else {
          reject(new Error(response?.error || '获取模型失败'));
        }
      }
    );
  });
}

// 点击模型输入框时获取模型列表
fields.model.addEventListener('focus', async () => {
  // 创建 datalist 如果不存在
  let datalist = document.getElementById('modelList');
  if (!datalist) {
    datalist = document.createElement('datalist');
    datalist.id = 'modelList';
    document.body.appendChild(datalist);
    fields.model.setAttribute('list', 'modelList');
  }
  
  try {
    const models = await fetchModels();
    datalist.innerHTML = models.map(m => `<option value="${m}">`).join('');
  } catch (e) {
    console.log('获取模型列表失败:', e.message);
  }
});

// 保存配置
saveBtn.addEventListener('click', () => {
  const config = getFormValues();
  chrome.storage.sync.set(config, () => {
    showStatus('success', '✅ 设置已保存！');
  });
});

// 测试连接
testBtn.addEventListener('click', async () => {
  const config = getFormValues();

  if (!config.apiKey) {
    showStatus('error', '请先填写 API Key');
    return;
  }

  testBtn.disabled = true;
  testBtn.textContent = '测试中...';
  showStatus('', '');

  try {
    const apiUrl = (config.apiUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = config.model || 'gpt-3.5-turbo';
    const systemPrompt = config.systemPrompt || DEFAULT_SYSTEM_PROMPT;

    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: '你好，世界' }
        ],
        temperature: 0.3,
        max_tokens: 50,
      }),
    });

    if (!response.ok) {
      let errMsg = `请求失败 (${response.status})`;
      try {
        const errData = await response.json();
        errMsg = errData?.error?.message || errMsg;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const data = await response.json();
    const result = data?.choices?.[0]?.message?.content?.trim();
    showStatus('success', `✅ 连接成功！测试翻译："你好，世界" → "${result}"`);
  } catch (err) {
    showStatus('error', `❌ ${err.message}`);
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = '🔍 测试连接';
  }
});

function getFormValues() {
  return {
    apiUrl: fields.apiUrl.value.trim() || 'http://127.0.0.1:8000/v1',
    apiKey: fields.apiKey.value.trim(),
    model: fields.model.value.trim(),
    systemPrompt: fields.systemPrompt.value.trim() || DEFAULT_SYSTEM_PROMPT,
  };
}

function showStatus(type, msg) {
  statusEl.className = 'status' + (type ? ' ' + type : '');
  statusEl.textContent = msg;
  if (!type) statusEl.style.display = 'none';
}
