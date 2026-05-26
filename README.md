# 网页 AI 助手 Chrome 扩展

基于 OpenAI API 的 Chrome 浏览器扩展，提供网页内容智能对话功能。

## ✨ 功能特性

- **总结网页内容**：一键生成简洁的网页摘要
- **翻译网页**：将网页翻译成简体中文或其他语言
- **提取主要信息**：结构化提取页面主题、观点、数据等
- **辅助阅读**：解释专业术语和复杂概念
- **智能问答**：基于网页内容回答你的问题

## 📦 安装方法

### 开发模式（推荐）

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启右上角"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择本项目的文件夹即可

### 打包发布

```bash
# 使用 manifest.json 配置发布到 Chrome Web Store
```

## 🚀 使用方法

1. **安装扩展**：将插件文件夹加载到 Chrome 浏览器
2. **配置 API Key**：点击工具栏图标 → 进入设置页面 → 输入 OpenAI API Key
3. **开始使用**：在任意网页上点击扩展图标，输入功能后按回车即可

### 功能输入方式

在弹出窗口中输入以下关键词（支持中文）：

| 输入内容 | 说明 |
|---------|------|
| `总结` / `总结网页` | 生成网页摘要 |
| `翻译` / `翻译网页` | 翻译成简体中文 |
| `提取信息` / `提取` | 提取关键信息 |
| `解释` / `解释内容` | 解释专业概念 |
| `问答` | 自定义问题（需额外输入问题） |

**示例：**
```
1. 输入"总结" → 按回车 → AI 生成网页摘要
2. 输入"翻译" → 按回车 → AI 翻译网页内容
3. 输入"提取信息" → 按回车 → AI 提取关键数据
4. 输入"问答" → 按回车 → 输入问题 → AI 回答问题
```

### 常用场景

```
1. 总结新闻文章
   - 打开新闻网站
   - 点击扩展图标
   - 选择"总结网页内容"

2. 翻译外文网页
   - 打开英文/日文等外语网页
   - 点击扩展图标
   - 选择"翻译网页"

3. 提取研究论文要点
   - 打开学术论文
   - 点击扩展图标
   - 选择"提取主要信息"

4. 学习专业文档
   - 打开技术文档或教程
   - 点击扩展图标
   - 选择"解释网页内容"
```

## ⚙️ 配置说明

### OpenAI API Key 获取

1. 访问 [OpenAI Platform](https://platform.openai.com/api-keys)
2. 登录/注册账号
3. 创建新的 Secret Key
4. 复制并保存到设置页面

### 使用本地模型（OLLAMA/LM Studio/vLLM）

插件支持对接各种本地部署的 AI 模型：

1. **配置 Base URL**：在设置中输入本地服务地址，例如：
   - OLLAMA: `http://localhost:11434/v1`
   - LM Studio: `http://127.0.0.1:1234/v1`
   - vLLM: `http://0.0.0.0:8000/v1`

2. **选择本地模型**：在下拉菜单中选择对应的模型名称，或自定义模型名

3. **确保服务运行**：启动你的本地 AI 服务（如 OLLAMA）

### 模型选择

| 类型 | 模型 | 适用场景 | 价格/成本 |
|------|------|---------|-----------|
| OpenAI | GPT-4o mini | 日常总结、翻译 | $0.015/千 token |
| OpenAI | GPT-4o | 复杂任务、高精度需求 | $0.06/千 token |
| OpenAI | GPT-3.5 Turbo | 快速响应、低成本 | $0.002/千 token |
| 本地 | Qwen/Llama/Yi | 隐私保护、离线使用 | 免费（硬件成本） |

### 支持的本地模型服务

- **OLLAMA** - [ollama.com](https://ollama.com)
- **LM Studio** - [lmstudio.ai](https://lmstudio.ai)
- **vLLM** - 高性能推理框架
- **Ollama API** - 兼容 OpenAI 格式的接口

## 🛠️ 技术架构

```
├── manifest.json      # 扩展配置文件 (Manifest V3)
├── background.js      # 后台服务脚本（API 调用、消息处理）
├── content.js         # 内容脚本（网页信息提取）
├── popup.html         # 弹出界面
├── popup.css          # 弹出界面样式
├── popup.js           # 弹出界面逻辑
├── options.html       # 设置页面
├── options.css        # 设置页面样式
├── options.js         # 设置页面逻辑
└── icons/             # 扩展图标
```

## 🔧 开发指南

### 添加新提示词模板

在 `popup.js` 中添加新的功能选项，并创建对应的提示词生成函数：

```javascript
case 'newFeature':
  userPrompt = generateNewFeaturePrompt();
  break;

function generateNewFeaturePrompt() {
  // 实现你的提示词逻辑
}
```

### 自定义网页提取规则

修改 `content.js` 中的 `extractPageInfo()` 函数来调整提取的内容。

## 📝 API 调用说明

插件通过以下消息通道与后台通信：

| 动作 | 描述 |
|------|------|
| `getApiKey` | 获取当前配置的 API Key |
| `saveApiKey` | 保存新的 API Key |
| `callOpenAI` | 调用 OpenAI API，传入 messages 数组 |
| `getTabContent` | 提取当前网页内容 |
| `getSettings` / `saveSettings` | 获取/保存扩展设置 |

## 🌐 支持的语言

- 中文（简体/繁体）
- 英语
- 日语
- 韩语
- 法语
- 西班牙语
- 及其他 OpenAI API 支持的 100+ 种语言

## ⚠️ 注意事项

1. **API Key 安全**：Key 仅保存在本地，不会上传到任何第三方服务器
2. **Token 限制**：免费额度有限，超出后需要充值
3. **隐私保护**：网页内容会发送到 OpenAI API，注意敏感信息
4. **网络要求**：需要稳定的互联网连接

## 📄 许可证

MIT License - 自由使用和修改

## 🔗 相关链接

- [OpenAI API 文档](https://platform.openai.com/docs/api-reference/chat)
- [Chrome Extensions 开发者指南](https://developer.chrome.com/docs/extensions/)
- [Manifest V3 迁移指南](https://developer.chrome.com/docs/extensions/mv3-migrate/)

---

**版本**: 1.0.0  
**更新日期**: 2026-05-26
