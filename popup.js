// popup.js - 侧边栏/弹出页面逻辑

// 状态变量
let extractedData = null;
let messageHistory = [];
let isGenerating = false;

// DOM 元素
const elements = {
  chatContainer: document.getElementById('chatContainer'),
  userInput: document.getElementById('userInput'),
  sendBtn: document.getElementById('sendBtn'),
  extractBtn: document.getElementById('extractBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  quickActions: document.getElementById('quickActions')
};

// 初始化
async function init() {
  // 绑定事件
  elements.userInput.addEventListener('input', handleInputResize);
  elements.userInput.addEventListener('keydown', handleInputKeydown);
  elements.sendBtn.addEventListener('click', handleSend);
  elements.extractBtn.addEventListener('click', handleExtract);
  elements.settingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 绑定快捷按钮
  document.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = e.target.getAttribute('data-action');
      handleQuickAction(action);
    });
  });

  // 清空历史对话按钮
  elements.clearHistoryBtn.addEventListener('click', handleClearHistory);

  // 聚焦输入框
  elements.userInput.focus();
}

// 清空历史对话
function handleClearHistory() {
  console.log('清空 历史对话 !')
  if (isGenerating) return;
  // 确认对话框
  clearChatHistory();
}

// 清空聊天历史（简化版，直接使用 confirm）
function clearChatHistory() {
  // 清空消息记录
  messageHistory = [];

  // 清空聊天界面
  elements.chatContainer.innerHTML = `
    <div class="message assistant">
      <div class="avatar">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="css-i6dzq1"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line></svg>
      </div>
      <div class="message-content" style="opacity: 0.8; font-size: 1.4em;">
        <p>对话记录已清空。</p>
        <p>你可以直接向我提问，或者点击右上角的提取按钮获取当前网页内容，然后让我进行总结或翻译。</p>
      </div>
    </div>
  `;

  // 清空提取的数据
  extractedData = null;

  // 重置输入框状态
  elements.userInput.value = '';
  handleInputResize();

  console.log('Chat history cleared');
}

// 自动调整输入框高度
function handleInputResize() {
  const el = elements.userInput;
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight) + 'px';
  elements.sendBtn.disabled = el.value.trim().length === 0 || isGenerating;
}

// 处理回车发送 (Shift+Enter 换行)
function handleInputKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!elements.sendBtn.disabled) {
      handleSend();
    }
  }
}

// 提取当前网页内容
async function handleExtract() {
  if (isGenerating) return;
  
  try {
    const originalIcon = elements.extractBtn.innerHTML;
    elements.extractBtn.innerHTML = '⏳';
    
    const response = await chrome.runtime.sendMessage({ action: 'getTabContent' });
    if (response && response.success) {
      extractedData = response.data;
      appendSystemMessage('✅ 已成功提取当前网页内容，现在你可以让我总结或翻译它了！');
    } else {
      appendSystemMessage('❌ 提取失败: ' + (response?.error || '未知错误'));
    }
    
    elements.extractBtn.innerHTML = originalIcon;
  } catch (err) {
    console.error(err);
    appendSystemMessage('❌ 提取失败: ' + err.message);
    elements.extractBtn.innerHTML = '📄';
  }
}

// 处理快捷指令
async function handleQuickAction(action) {
  if (isGenerating) return;
  
  if (!extractedData) {
    await handleExtract();
  }
  
  if (!extractedData) return;
  
  let prompt = '';
  const content = extractedData.mainContent ? `网页内容:\n${extractedData.mainContent.substring(0, 100000)}` : '无法获取网页主要内容';
  
  if (action === 'summarize') {
    prompt = `请总结以下网页内容的要点（200-300 字）：\n\n${content}\n\n要求：用简洁的语言概括核心内容，保留关键信息。`;
  } else if (action === 'translate') {
    prompt = `请将以下网页内容翻译成简体中文，保持原文意思不变：\n\n${content}\n\n要求：翻译准确流畅，保留专业术语。`;
  } else if (action === 'explain') {
    prompt = `请用通俗易懂的语言解释以下网页内容的含义：\n\n${content}\n\n要求：使用简单的语言，帮助理解专业概念。`;
  }
  
  await sendPrompt(prompt, action === 'summarize' ? '总结当前网页' : (action === 'translate' ? '翻译当前网页' : '解释当前网页'));
}

// 处理发送按钮点击
async function handleSend() {
  if (isGenerating) return;
  
  const text = elements.userInput.value.trim();
  if (!text) return;
  
  elements.userInput.value = '';
  handleInputResize();
  
  // 检查是否需要上下文
  let prompt = text;
  if (extractedData && extractedData.mainContent) {
    // 简单判断用户是否在询问网页内容
    const keywords = ['这个网页', '这篇文章', '总结', '翻译', '解释', '网页里'];
    if (keywords.some(k => text.includes(k))) {
       prompt = `基于以下网页内容回答这个问题：\n\n问题：${text}\n\n网页内容:\n${extractedData.mainContent.substring(0, 5000)}`;
    }
  }
  
  await sendPrompt(prompt, text);
}

// 发送 Prompt 并处理流式响应
async function sendPrompt(systemPrompt, displayPrompt) {
  appendUserMessage(displayPrompt);
  
  messageHistory.push({ role: 'user', content: systemPrompt });
  
  // 截断历史记录 (保留最后 10 条)
  if (messageHistory.length > 10) {
    messageHistory = messageHistory.slice(messageHistory.length - 10);
  }
  
  isGenerating = true;
  elements.sendBtn.disabled = true;
  
  const msgEl = appendAssistantMessage('');
  const contentEl = msgEl.querySelector('.message-content');
  
  // 添加光标
  contentEl.innerHTML = '<span class="stream-cursor"></span>';
  let fullResponse = '';

  try {
    await callOpenAIStream(
      messageHistory, 
      (chunk) => {
        fullResponse += chunk;
        contentEl.innerHTML = formatMarkdown(fullResponse) + '<span class="stream-cursor"></span>';
        scrollToBottom();
      }, 
      () => {
        // 完成
        contentEl.innerHTML = formatMarkdown(fullResponse);
        messageHistory.push({ role: 'assistant', content: fullResponse });
        isGenerating = false;
        handleInputResize();
        scrollToBottom();
      },
      (err) => {
        contentEl.innerHTML = formatMarkdown(fullResponse) + `<br><br><span style="color:red">请求错误: ${err.message}</span>`;
        isGenerating = false;
        handleInputResize();
      }
    );
  } catch (err) {
    contentEl.innerHTML = `<span style="color:red">系统错误: ${err.message}</span>`;
    isGenerating = false;
    handleInputResize();
  }
}

// 流式调用 OpenAI API (通过后台服务避开 CORS)
async function callOpenAIStream(messages, onChunk, onDone, onError) {
  try {
    const port = chrome.runtime.connect({ name: 'stream-ai' });
    
    port.onMessage.addListener((msg) => {
      if (msg.error) {
        onError(new Error(msg.error));
      } else if (msg.chunk) {
        onChunk(msg.chunk);
      } else if (msg.done) {
        onDone();
      }
    });

    port.onDisconnect.addListener(() => {
      // 检查如果没有收到 done 并且有错误的情况（或意外断开）
      // 这里不做额外处理，因为 onDone 已经在上面发了
    });

    port.postMessage({ action: 'startStream', messages: messages });
  } catch (err) {
    onError(err);
  }
}

// 附加用户消息
function appendUserMessage(text) {
  const html = `
    <div class="message user">
      <div class="avatar">
        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="css-i6dzq1"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
      </div>
      <div class="message-content" style="opacity: 0.8; font-size: 1.4em;">
        <p>${escapeHtml(text)}</p>
      </div>
    </div>
  `;
  elements.chatContainer.insertAdjacentHTML('beforeend', html);
  scrollToBottom();
}

// 附加系统提示消息
function appendSystemMessage(text) {
  const html = `
    <div class="message assistant" style="opacity: 0.8; font-size: 1.4em;">
      <div class="avatar" style="background: transparent; color: inherit;">ℹ️</div>
      <div class="message-content">
        <p>${escapeHtml(text)}</p>
      </div>
    </div>
  `;
  elements.chatContainer.insertAdjacentHTML('beforeend', html);
  scrollToBottom();
}

// 附加助手消息 (返回 DOM 元素以便流式更新)
function appendAssistantMessage(text) {
  const div = document.createElement('div');
  div.className = 'message assistant';
  div.innerHTML = `
    <div class="avatar">
      <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="css-i6dzq1"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8" y2="16"></line><line x1="16" y1="16" x2="16" y2="16"></line></svg>
    </div>
    <div class="message-content" style="opacity: 0.8; font-size: 1.4em;"></div>
  `;
  elements.chatContainer.appendChild(div);
  scrollToBottom();
  return div;
}

// 滚动到底部
function scrollToBottom() {
  elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
}

// 简单的 Markdown 格式化
function formatMarkdown(text) {
  if (!text) return '';

  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 代码块 (简单支持)
  html = html.replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>');
  // 行内代码
  html = html.replace(/`([^`\n]+)`/gim, '<code>$1</code>');
  // 粗体
  html = html.replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>');
  // 斜体
  html = html.replace(/\*(.*?)\*/gim, '<em>$1</em>');
  // 换行
  html = html.replace(/\n/g, '<br>');

  return html;
}

// HTML 转义
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
// popup.js
// 1. 打开时先读缓存状态
document.addEventListener('DOMContentLoaded', async () => {
  const { lastActiveTab } = await chrome.storage.session.get('lastActiveTab');
  if (lastActiveTab) updateUI(lastActiveTab);
});

// 2. popup 保持打开时，实时接收消息
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'TAB_ACTIVATED' || message.type === 'TAB_UPDATED') {
    updateUI(message.tab);
  }
});

async function updateUI(tab) {
  console.log('update ui');
  
  await handleExtract();
}
// 启动
init();
