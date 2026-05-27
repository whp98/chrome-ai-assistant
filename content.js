// 内容脚本 - 用于获取网页信息并注入到 popup

let extractedData = null;
let currentUrl = ''; // 当前页面的 URL，用于检测页面切换

// 提取页面关键信息
function extractPageInfo() {
  console.log('[extractPageInfo] 开始提取页面信息');

  const mainContent = getMainContentSync();
  console.log('[extractPageInfo] 主要内容长度:', mainContent?.length || 0);

  const headings = extractHeadings();
  console.log('[extractPageInfo] 标题数量:', headings.length);

  const paragraphs = extractParagraphs();
  console.log('[extractPageInfo] 段落数量:', paragraphs.length);

  const lists = extractLists();
  console.log('[extractPageInfo] 列表数量:', lists.length);

  const images = extractImages();
  console.log('[extractPageInfo] 图片数量:', images.length);

  const pageData = {
    title: document.title,
    url: window.location.href,
    timestamp: new Date().toISOString(),
    // 尝试获取主要内容
    mainContent: mainContent,
    // 提取标题层级结构
    headings: headings,
    // 提取主要段落
    paragraphs: paragraphs,
    // 提取列表
    lists: lists,
    // 提取图片描述（alt 文本）
    images: images
  };

  console.log('[extractPageInfo] 提取完成:', pageData);
  return pageData;
}

function getMainContentSync() {
  console.log('[getMainContentSync] 开始获取主要内容');

  // 尝试从常见内容容器获取
  const containers = [
    'main',
    '.article',
    '.content',
    '#content',
    '#post-content',
    '.post-body',
    '.entry-content'
  ];

  for (const selector of containers) {
    const element = document.querySelector(selector);
    if (element && element.innerText.trim()) {
      const result = cleanText(element.innerText, 200000);
      console.log('[getMainContentSync] 从', selector, '获取成功，长度:', result.length);
      return result;
    }
  }

  // 如果找不到特定容器，使用 body 内容但排除导航和侧边栏
  const text = extractVisibleText();
  const result = cleanText(text, 300000);
  console.log('[getMainContentSync] 从 body 获取，长度:', result.length);

  return result;
}

function extractHeadings() {
  const headings = [];
  const headingElements = document.querySelectorAll('h1, h2, h3, h4, h5, h6');

  for (let i = 0; i < headingElements.length; i++) {
    const el = headingElements[i];
    const text = el.textContent?.trim();
    if (text && !isNavigationElement(el)) {
      headings.push({
        level: parseInt(el.tagName.replace('H', '')),
        text,
        order: i + 1
      });
    }
  }

  return headings;
}

function extractParagraphs() {
  const paragraphs = [];
  const paragraphElements = document.querySelectorAll('p');

  for (let i = 0; i < paragraphElements.length; i++) {
    const el = paragraphElements[i];
    const text = el.textContent?.trim();
    if (text && text.length > 20 && !isNavigationElement(el)) {
      paragraphs.push(text);
    }
  }

  return paragraphs.slice(0, 50); // 限制数量
}

function extractLists() {
  const lists = [];
  const listElements = document.querySelectorAll('ul, ol');

  for (let i = 0; i < listElements.length; i++) {
    const listEl = listElements[i];
    if (!isNavigationElement(listEl)) {
      const items = [];
      const children = listEl.children || listEl.getElementsByTagName('*');
      for (let j = 0; j < children.length; j++) {
        const itemText = children[j].textContent?.trim();
        if (itemText && itemText.length > 5) {
          items.push(itemText);
        }
      }
      if (items.length > 0) {
        lists.push({
          type: listEl.tagName === 'OL' ? 'ordered' : 'unordered',
          items: items.slice(0, 20)
        });
      }
    }
  }

  return lists;
}

function extractImages() {
  const images = [];
  const imgElements = document.querySelectorAll('img');

  for (let i = 0; i < imgElements.length; i++) {
    const img = imgElements[i];
    const alt = img.alt || '';
    if (alt.length > 5 && !isNavigationElement(img)) {
      images.push({
        src: img.src,
        alt,
        width: img.width,
        height: img.height
      });
    }
  }

  return images.slice(0, 20); // 限制数量
}

function cleanText(text, maxLength) {
  // 清理多余空白
  text = text.replace(/\s+/g, ' ').trim();

  // 如果超过最大长度，进行摘要
  if (text.length > maxLength) {
    const words = text.split(' ');
    // 尝试找到中间的分割点（在句号或段落边界）
    let mid = Math.floor(words.length / 2);
    while (mid > 0 && !/[.!?]\s*$/.test(text.substring(0, mid))) {
      mid--;
    }

    return text.substring(0, mid) + '... [内容过长，已截断] ...';
  }

  return text;
}

function extractVisibleText() {
  console.log('[extractVisibleText] 开始提取可见文本');
  let text = '';

  // 排除常见非内容区域
  const excludeSelectors = [
    'nav',
    'footer',
    '.sidebar',
    '.navigation',
    '#header',
    '#top-nav',
    '[role="navigation"]',
    '.ads',
    '.advertisement'
  ];

  console.log('[extractVisibleText] body 直接子元素数量:', document.body.children.length);

  document.querySelectorAll('body > *').forEach((el) => {
    // 检查是否在排除的区域中
    let inExcluded = false;
    for (const selector of excludeSelectors) {
      if (el.closest(selector)) {
        inExcluded = true;
        break;
      }
    }

    if (!inExcluded && el.nodeType === Node.ELEMENT_NODE) {
      const childText = el.textContent?.trim();
      if (childText && childText.length > 10) {
        text += childText + '\n';
      }
    }
  });

  console.log('[extractVisibleText] 提取完成，文本长度:', text.length);
  return text;
}

function isNavigationElement(el) {
  const navSelectors = [
    'nav',
    '[role="navigation"]',
    '.sidebar',
    '#sidebar',
    '.menu',
    '.navigation'
  ];

  for (const selector of navSelectors) {
    if (el.closest(selector)) return true;
  }

  // 检查是否是导航链接
  const allLinks = el.querySelectorAll('a');
  if (allLinks.length > el.childNodes.length * 0.5) {
    return true;
  }

  return false;
}

// 页面加载完成后提取信息
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const currentUrlValue = window.location.href;
    // 如果 URL 发生变化，重新提取内容
    if (currentUrlValue !== currentUrl) {
      console.log('[DOM] URL 变化或新页面加载:', currentUrlValue);
      extractedData = await extractPageInfo();
      currentUrl = currentUrlValue;
      // 通知其他标签页更新缓存数据
      chrome.runtime.sendMessage({ action: 'updateTabContent', data: extractedData }).catch(() => {});
    } else {
      console.log('[DOM] URL 未变化，使用已有数据');
    }
    console.log('网页内容提取完成:', extractedData);
  } catch (error) {
    console.error('提取网页内容失败:', error);
    extractedData = null;
  }
});

// 监听 URL 变化（包括 hash 变化和直接导航）
let urlChangeTimeout = null;
window.addEventListener('popstate', () => {
  // History API 导航（后退/前进按钮）
  const currentUrlValue = window.location.href;
  if (currentUrlValue !== currentUrl) {
    clearTimeout(urlChangeTimeout);
    urlChangeTimeout = setTimeout(async () => {
      console.log('[popstate] URL 变化:', currentUrlValue);
      extractedData = await extractPageInfo();
      currentUrl = currentUrlValue;
      chrome.runtime.sendMessage({ action: 'updateTabContent', data: extractedData }).catch(() => {});
    }, 500); // 延迟提取，避免与页面加载冲突
  }
});

// 监听可见性变化（标签页切换）
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible') {
    // 页面从隐藏变回可见时，重新提取内容以确保数据是最新的
    console.log('[visibility] 页面变为可见，重新提取内容');
    extractedData = await extractPageInfo();
    chrome.runtime.sendMessage({ action: 'updateTabContent', data: extractedData }).catch(() => {});
  }
});

// 监听 hashchange（用于带 URL fragment 的页面）
window.addEventListener('hashchange', () => {
  const currentUrlValue = window.location.href;
  if (currentUrlValue !== currentUrl) {
    console.log('[hashchange] URL 变化:', currentUrlValue);
    // 使用 setTimeout 包装 async 操作，避免事件监听器中的 await 问题
    setTimeout(async () => {
      extractedData = await extractPageInfo();
      currentUrl = currentUrlValue;
      chrome.runtime.sendMessage({ action: 'updateTabContent', data: extractedData }).catch(() => {});
    }, 0);
  }
});

// 向 popup 提供数据
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getPageInfo') {
    // 确保有最新数据
    if (!extractedData) {
      try {
        extractedData = extractPageInfo();
      } catch (e) {
        console.error('动态提取网页内容失败:', e);
      }
    }
    const info = {
      title: document.title,
      url: window.location.href,
      extractedData
    };
    sendResponse(info);
    return true;
  }

  if (message.action === 'injectPrompt') {
    // 将用户输入的提示词注入到聊天界面
    const chatContainer = document.querySelector('.chat-container');
    if (chatContainer) {
      const userMessageDiv = document.createElement('div');
      userMessageDiv.className = 'user-message';
      userMessageDiv.textContent = message.prompt;

      chatContainer.insertBefore(userMessageDiv, chatContainer.lastElementChild);
    }
  }
});

// 暴露函数供调试使用
window.chromeAiAssistant = {
  extractPageInfo,
  extractedData,
  updateExtractedData: (newData) => { extractedData = newData; }
};



// content.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TAB_ACTIVATED') {
    console.log('用户切换到了此 tab，URL:', message.url);
    handleTabActivated(message);
  }
  
  if (message.type === 'TAB_UPDATED') {
    console.log('页面加载完成:', message.url);
    handleTabUpdated(message);
  }
  
  sendResponse({ received: true });
});

function handleTabActivated(info) {
  // 通知侧边栏刷新、更新状态等
  console.log('handleTabActivated')
}

function handleTabUpdated(info){
  // 页面加载完成
  console.log('handleTabUpdated')
}