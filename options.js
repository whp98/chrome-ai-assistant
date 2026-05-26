// 设置页面逻辑

let settings = {
  modelId: '',      // 模型 ID（唯一标识）
  apiKey: '',       // API Key
  baseURL: 'https://api.openai.com/v1',
  chatModel: 'gpt-4o-mini',  // Chat 模型名称（用于 API 调用）
  temperature: 0.7,
  maxTokens: 2000,
  timeout: 60,
  enableHistory: true
};

document.addEventListener('DOMContentLoaded', init);

async function init() {
  // 加载设置
  await loadSettings();

  // 绑定事件
  bindEvents();

  // 显示版本信息
  document.getElementById('version').textContent = 'v1.0.0';
}

// 加载设置
async function loadSettings() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    settings = { ...settings, ...response };

    // 填充表单
    document.getElementById('modelId').value = settings.modelId || '';
    document.getElementById('apiKey').value = settings.apiKey || '';
    document.getElementById('baseURL').value = settings.baseURL || 'https://api.openai.com/v1';
    document.getElementById('modelInput').value = settings.chatModel || '';
    document.getElementById('temperatureRange').value = settings.temperature;
    document.getElementById('tempValue').textContent = settings.temperature;
    document.getElementById('maxTokens').value = settings.maxTokens;
    document.getElementById('timeout').value = settings.timeout;
    document.getElementById('enableHistory').checked = settings.enableHistory;

    // 更新状态
    updateStatus('设置已加载');
  } catch (error) {
    console.error('加载设置失败:', error);
    updateStatus('无法加载设置', 'error');
  }
}

// 绑定事件
function bindEvents() {
  // Model ID 保存
  document.getElementById('saveModelBtn').addEventListener('click', saveModelConfig);

  // API Key 生成按钮
  document.getElementById('generateKeyBtn').addEventListener('click', generateNewKey);

  // 温度滑块
  const tempRange = document.getElementById('temperatureRange');
  tempRange.addEventListener('input', (e) => {
    settings.temperature = parseFloat(e.target.value);
    document.getElementById('tempValue').textContent = settings.temperature;
  });

  // 保存所有设置
  document.getElementById('saveAllBtn').addEventListener('click', saveAllSettings);

  // 重置设置
  document.getElementById('resetSettingsBtn').addEventListener('click', resetSettings);
}

// 保存模型配置（Model ID + API Key + Base URL）
async function saveModelConfig() {
  const modelId = document.getElementById('modelId').value.trim();

  if (!modelId) {
    updateStatus('请输入模型 ID', 'error');
    return;
  }

  try {
    await chrome.runtime.sendMessage({ action: 'saveModelConfig', config: {
      modelId,
      apiKey: document.getElementById('apiKey').value.trim(),
      baseURL: document.getElementById('baseURL').value.trim() || 'https://api.openai.com/v1'
    } });
    updateStatus('模型配置已保存 ✓');
  } catch (error) {
    updateStatus(`保存失败：${error.message}`, 'error');
  }
}

// 生成新的 API Key（提示用户去官网获取）
function generateNewKey() {
  const url = 'https://platform.openai.com/api-keys';
  window.open(url, '_blank');
  updateStatus('已打开 OpenAI API Keys 页面，请在该页面创建或复制你的 API Key');
}

// 保存所有设置
async function saveAllSettings() {
  // 收集当前值
  settings.chatModel = document.getElementById('modelInput').value.trim();
  settings.temperature = parseFloat(document.getElementById('temperatureRange').value);
  settings.maxTokens = parseInt(document.getElementById('maxTokens').value);
  settings.timeout = parseInt(document.getElementById('timeout').value);
  settings.enableHistory = document.getElementById('enableHistory').checked;

  // 保存到扩展存储
  try {
    await chrome.runtime.sendMessage({ action: 'saveSettings', settings });

    // 同时保存到本地 storage（持久化）
    chrome.storage.local.set(settings, () => {
      updateStatus('所有设置已保存 ✓');
    });
  } catch (error) {
    updateStatus(`保存失败：${error.message}`, 'error');
  }
}

// 重置设置
async function resetSettings() {
  if (!confirm('确定要重置所有设置为默认值吗？')) return;

  settings = {
    modelId: '',
    apiKey: '',
    baseURL: 'https://api.openai.com/v1',
    chatModel: 'gpt-4o-mini',
    temperature: 0.7,
    maxTokens: 2000,
    timeout: 60,
    enableHistory: true
  };

  // 清空表单
  document.getElementById('modelId').value = '';
  document.getElementById('apiKey').value = '';
  document.getElementById('baseURL').value = 'https://api.openai.com/v1';
  document.getElementById('modelInput').value = 'gpt-4o-mini';
  document.getElementById('temperatureRange').value = 0.7;
  document.getElementById('tempValue').textContent = '0.7';
  document.getElementById('maxTokens').value = 2000;
  document.getElementById('timeout').value = 60;
  document.getElementById('enableHistory').checked = true;

  updateStatus('设置已重置为默认值');
}

// 更新状态消息
function updateStatus(message, type = 'success') {
  const statusEl = document.getElementById('keyStatus');
  if (!statusEl) return;

  statusEl.textContent = message;
  statusEl.className = `status-message ${type}`;

  // 3 秒后清除
  setTimeout(() => {
    statusEl.textContent = '';
  }, 3000);
}

// 监听消息（其他页面请求获取设置）
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getSettings') {
    sendResponse({ settings });
    return true;
  }
});
