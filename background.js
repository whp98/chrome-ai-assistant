// OpenAI API 配置管理
let openAIApiKey = '';
let openAIBaseUrl = 'https://api.openai.com/v1';
let aiModel = 'gpt-4o-mini';
let modelId = '';      // 模型 ID（唯一标识）
let currentTabId = null;

// 初始加载配置 - 优先从统一的 modelConfig 读取，兼容旧存储键名
function loadConfig() {
  chrome.storage.local.get(['modelConfig', 'openAiApiKey', 'openAiBase', 'model'], (result) => {
    // 如果有新的 modelConfig 对象，使用它
    if (result.modelConfig && typeof result.modelConfig === 'object') {
      const config = result.modelConfig;
      openAIApiKey = config.apiKey || '';
      openAIBaseUrl = config.baseURL || 'https://api.openai.com/v1';
      modelId = config.modelId || '';
    } else {
      // 兼容旧存储键名
      openAIApiKey = result.openAiApiKey || '';
      openAIBaseUrl = result.openAiBase || 'https://api.openai.com/v1';
      modelId = result.model || '';
    }
    aiModel = result.model || 'gpt-4o-mini';
  });
}

// 初始加载配置
loadConfig();

// 初始化时从存储加载配置，并设置侧边栏点击打开
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
  loadConfig();
});

// 监听配置变化
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local') {
    // 处理统一的 modelConfig 对象
    if (changes.modelConfig && typeof changes.modelConfig.newValue === 'object') {
      const config = changes.modelConfig.newValue;
      openAIApiKey = config.apiKey || '';
      openAIBaseUrl = config.baseURL || 'https://api.openai.com/v1';
      modelId = config.modelId || '';
    } else {
      // 兼容旧存储键名
      if (changes.openAiApiKey) {
        openAIApiKey = changes.openAiApiKey.newValue;
      }
      if (changes.openAiBase) {
        openAIBaseUrl = changes.openAiBase.newValue || 'https://api.openai.com/v1';
      }
      if (changes.model) {
        modelId = changes.model.newValue || '';
        aiModel = changes.model.newValue || 'gpt-4o-mini';
      }
    }
  }
});

// 处理弹出页面消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'getApiKey':
      chrome.storage.local.get(['openAiApiKey'], (result) => {
        sendResponse({ apiKey: result.openAiApiKey || '' });
      });
      return true; // 异步响应

    case 'saveApiKey':
      chrome.storage.local.set({ openAiApiKey: message.apiKey }, () => {
        openAIApiKey = message.apiKey;
        sendResponse({ success: true });
      });
      return true;

    case 'saveBaseURL':
      if (message.baseURL) {
        chrome.storage.local.set({ openAiBase: message.baseURL }, () => {
          openAIBaseUrl = message.baseURL;
          sendResponse({ success: true });
        });
      } else {
        sendResponse({ success: false, error: '无效的 Base URL' });
      }
      return true;

    case 'getSettings':
      chrome.storage.local.get(['modelConfig', 'openAiApiKey', 'openAiBase', 'model', 'temperature', 'maxTokens', 'timeout', 'enableHistory'], (result) => {
        let response = {};

        // 如果有 modelConfig，从中读取模型相关配置
        if (result.modelConfig && typeof result.modelConfig === 'object') {
          const config = result.modelConfig;
          response.modelId = config.modelId || '';
          response.apiKey = config.apiKey || '';
          response.baseURL = config.baseURL || 'https://api.openai.com/v1';
        } else {
          // 兼容旧存储键名
          response.modelId = result.model || '';
          response.apiKey = result.openAiApiKey || '';
          response.baseURL = result.openAiBase || 'https://api.openai.com/v1';
        }

        // 添加其他设置
        response.chatModel = result.model || 'gpt-4o-mini';
        response.temperature = result.temperature || 0.7;
        response.maxTokens = result.maxTokens || 2000;
        response.timeout = result.timeout || 60;
        response.enableHistory = result.enableHistory !== undefined ? result.enableHistory : true;

        sendResponse(response);
      });
      return true;

    case 'saveModelConfig':
      // 保存统一的模型配置（modelId + apiKey + baseURL）
      if (message.config && typeof message.config === 'object') {
        chrome.storage.local.set({ modelConfig: message.config }, () => {
          openAIApiKey = message.config.apiKey || '';
          openAIBaseUrl = message.config.baseURL || 'https://api.openai.com/v1';
          modelId = message.config.modelId || '';
          sendResponse({ success: true });
        });
      } else {
        sendResponse({ success: false, error: '无效的模型配置' });
      }
      return true;

    case 'saveSettings':
      chrome.storage.local.set(message.settings, () => {
        // 更新内存中的配置
        aiModel = message.settings.chatModel || 'gpt-4o-mini';
        sendResponse({ success: true });
      });
      return true;

    case 'callOpenAI':
      callOpenAI(message)
        .then(response => {
          sendResponse({ success: true, data: response });
        })
        .catch(error => {
          sendResponse({ success: false, error: error.message });
        });
      return true;

    case 'getTabContent':
      getTabContent()
        .then(content => {
          sendResponse({ success: true, data: content });
        })
        .catch(error => {
          sendResponse({ success: false, error: error.message });
        });
      return true;

    case 'getTabTitle':
      chrome.tabs.get(sender.tab.id || currentTabId, (tab) => {
        sendResponse({ title: tab?.title || '', url: tab?.url || '' });
      });
      break;

    case 'updateTabContent':
      // 接收来自 content.js 的页面更新通知
      chrome.storage.local.set({
        lastUpdatedTabData: message.data,
        lastUpdatedTabId: sender.tab?.id || null,
        lastUpdatedUrl: message.data?.url || ''
      }).then(() => {
        console.log('[bg] 已更新页面数据缓存:', message.data?.url);
      }).catch(err => {
        console.error('[bg] 保存更新数据失败:', err);
      });
      sendResponse({ success: true, updatedUrl: message.data?.url || '' });
      return true;
  }
});

// 流式调用 OpenAI API (通过 Port 与 Popup 通信)
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'stream-ai') return;

  port.onMessage.addListener(async (msg) => {
    if (msg.action === 'startStream') {
      try {
        const [config, tempConfig] = await Promise.all([
          chrome.storage.local.get(['modelConfig']),  // 获取统一模型配置
          chrome.storage.local.get(['temperature'])   // 获取温度设置
        ]);

        const modelConfig = config.modelConfig;
        const apiKey = modelConfig?.apiKey || '';

        if (!apiKey) {
          port.postMessage({ error: '请先在设置中配置 API Key' });
          port.disconnect();
          return;
        }

        let base = (modelConfig?.baseURL || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const urlObj = new URL(base);
        if (!urlObj.pathname.endsWith('/v1') && urlObj.hostname === 'api.openai.com') {
            urlObj.pathname = '/v1';
            base = urlObj.toString().replace(/\/+$/, '');
        }
        const apiUrl = `${base}/chat/completions`;
        // 使用 modelId 作为模型名称（如果设置了的话）
        const model = modelConfig?.modelId || 'gpt-4o-mini';

        const bodyData = {
          model: model,
          messages: msg.messages,
          temperature: tempConfig.temperature || 0.7,
          stream: true
        };

        const headers = {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        };
        console.debug('ai-fetch',apiUrl, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify(bodyData)
        });
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify(bodyData)
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          port.postMessage({ error: (err.error && err.error.message) || `HTTP Error ${response.status}` });
          port.disconnect();
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let done = false;
        let buffer = '';

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) {
            buffer += decoder.decode(value, { stream: true });

            let boundary = buffer.indexOf('\n');
            while (boundary !== -1) {
              const line = buffer.substring(0, boundary).trim();
              buffer = buffer.substring(boundary + 1);
              boundary = buffer.indexOf('\n');

              if (!line) continue;

              if (line.includes('[DONE]')) {
                 done = true;
                 break;
              }

              if (line.startsWith('data: ')) {
                const dataStr = line.substring(6).trim();
                if (dataStr === '[DONE]') continue;
                try {
                  const data = JSON.parse(dataStr);
                  if (data.choices && data.choices[0].delta && data.choices[0].delta.content) {
                    port.postMessage({ chunk: data.choices[0].delta.content });
                  }
                } catch (e) {
                  // Ignore parse error
                }
              }
            }
          }
        }
        port.postMessage({ done: true });
        port.disconnect();
      } catch (err) {
        port.postMessage({ error: err.message });
        port.disconnect();
      }
    }
  });
});

// 老的非流式 API 调用，保留以兼容其他可能的地方
async function callOpenAI(message) {
  const apiKey = openAIApiKey;

  if (!apiKey) {
    throw new Error('未配置 OpenAI API Key，请在设置中配置');
  }

  // 构建完整的 API URL
  const apiPath = 'chat/completions';
  const apiUrl = `${openAIBaseUrl.replace(/\/+$/, '')}/${apiPath}`;

  const headers = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const bodyData = {
    model: message.model || aiModel || 'gpt-4o-mini',
    messages: message.messages,
    temperature: message.temperature || 0.7,
    max_tokens: message.maxTokens || 2000,
  };

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(bodyData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'API request failed' }));
    throw new Error(errorData.error?.message || `HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message;
}

// 获取当前标签页内容
async function getTabContent() {
  try {
    console.log('[getTabContent] 开始提取页面信息');

    // 先查询所有标签页，确保能获取到有效的 tab id
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tabs.length === 0) {
      throw new Error('无法获取当前标签页 - 没有可用的标签页');
    }

    let targetTab = tabs[0];
    // 如果没有 tab.id，尝试使用第一个有 id 的标签页
    if (!targetTab?.id) {
      const tabsWithId = await chrome.tabs.query({ active: true, currentWindow: true });
      targetTab = tabsWithId.find(t => t.id) || tabs[0];
    }

    const tabId = targetTab?.id;
    if (!tabId) {
      throw new Error('无法获取当前标签页 - tab.id 为空');
    }

    console.log('[getTabContent] 标签页 ID:', tabId);

    // 尝试通过 messaging 拿数据（从 content.js 的缓存中获取）
    try {
      const response = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, { action: 'getPageInfo' }, (res) => {
          if (chrome.runtime.lastError) {
            // 检查是否是特定的错误类型
            const errorMsg = chrome.runtime.lastError.message || 'Message send failed';

            // 如果是"无法连接到标签页"或"内容脚本未注入"，这是可恢复的错误
            if (errorMsg.includes('Cannot establish connection') ||
                errorMsg.includes('No such host') ||
                errorMsg.includes('has been unloaded')) {
              console.log('[getTabContent] 目标标签页不可用或 content.js 未注入，将尝试重新获取标签页列表');
              // 不拒绝，继续执行后续逻辑
              resolve(null);
            } else {
              reject(new Error(errorMsg));
            }
          } else if (res) {
            resolve(res);
          } else {
            // 返回 null 表示没有有效数据
            resolve(null);
          }
        });
      });

      // 检查返回的数据是否有效（包含 URL 字段）
      if (response && response.extractedData && response.extractedData.url) {
        console.log('[getTabContent] 通过消息机制成功获取缓存数据');
        console.log('[getTabContent] 当前页面 URL:', response.extractedData.url);
        return response.extractedData;
      } else if (response) {
        console.log('[getTabContent] content.js 返回但数据无效，需要重新提取');
      } else {
        console.log('[getTabContent] content.js 未响应或无数据，需要重新提取');
      }
    } catch(e) {
      // 忽略可恢复的错误，继续执行后续逻辑
      console.log('[getTabContent] 初次消息通信失败（可能是标签页切换），将尝试其他方法', e);
    }

    // 方法 2: 注入 content.js 避开 CSP unsafe-eval 限制
    console.log('[getTabContent] 注入 content.js');

    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content.js']
      });

      if (!result || result.length === 0 || result[0].error) {
        console.warn('[getTabContent] 注入 content.js 失败:', result?.[0]?.error);
        throw new Error('无法注入 content.js');
      }
    } catch (injectError) {
      console.warn('[getTabContent] 注入内容脚本出错:', injectError.message);
      // 某些情况下（如标签页已关闭）注入会失败，这种情况下返回一个默认的错误信息
      throw new Error('无法注入 content.js - ' + (injectError.message || '注入失败'));
    }

    // 等待一小段时间确保 content.js 初始化（包括 URL 变化后的重新提取）
    await new Promise(r => setTimeout(r, 500));

    // 再次尝试通过 messaging 拿数据
    try {
      const response2 = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, { action: 'getPageInfo' }, (res) => {
          if (chrome.runtime.lastError) {
            const errorMsg = chrome.runtime.lastError.message || 'Message send failed';

            // 如果是连接错误，返回 null 而不是拒绝
            if (errorMsg.includes('Cannot establish connection') ||
                errorMsg.includes('No such host') ||
                errorMsg.includes('has been unloaded')) {
              resolve(null);
            } else {
              reject(new Error(errorMsg));
            }
          } else if (res) {
            resolve(res);
          } else {
            resolve(null);
          }
        });
      });

      if (response2 && response2.extractedData && response2.extractedData.url) {
        console.log('[getTabContent] 注入后提取成功，页面 URL:', response2.extractedData.url);
        return response2.extractedData;
      }
    } catch(e) {
      // 忽略错误
    }

    throw new Error('提取页面信息失败 - 无法从 content.js 获取数据');
  } catch (error) {
    const errorMsg = `提取页面信息失败：${error.message}\n详情：${error.stack || error}`;
    console.error('[ERROR]', errorMsg);
    throw new Error(errorMsg);
  }
}

// 清理函数 - 用于 cleanText
function cleanText(text, maxLength) {
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length > maxLength) {
    let mid = Math.floor(text.split(' ').length / 2);
    while (mid > 0 && !/[.!?]\s*$/.test(text.substring(0, mid))) mid--;
    return text.substring(0, mid) + '... [内容过长，已截断] ...';
  }
  return text;
}

// 从 HTML 提取纯文本（备用方法）
function extractText(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // 移除脚本和样式
  doc.querySelectorAll('script, style, noscript').forEach(el => el.remove());

  return doc.body.innerText || '';
}

// 启动时通知页面更新配置
chrome.runtime.onStartup.addListener(() => {
  loadConfig();
});


// background.js
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  // 存到 storage，popup 打开时读取
  await chrome.storage.session.set({ 
    lastActiveTab: { tabId: activeInfo.tabId, url: tab.url } 
  });
  // 同时尝试发消息（popup 可能未打开）
  chrome.runtime.sendMessage({ type: 'TAB_ACTIVATED', tab }).catch(() => {});
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.active) {
    chrome.storage.session.set({ lastActiveTab: { tabId, url: tab.url } });
    chrome.runtime.sendMessage({ type: 'TAB_UPDATED', tab }).catch(() => {});
  }
});