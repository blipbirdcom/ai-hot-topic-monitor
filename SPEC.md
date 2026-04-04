# AI 实时热点监控 - 技术规范文档

## 一、项目概述

### 1.1 项目背景

HAHN 是一位 AI 编程博主，需要第一时间获取 AI 大模型更新等热点信息。本项目旨在建立一个自动化的热点监控和发现系统，帮助用户走在吃瓜第一线。

### 1.2 核心功能

| 功能 | 描述 |
|------|------|
| **关键词监控** | 用户输入关键词，当相关内容出现时通过 AI 判断真伪并发送通知 |
| **热点发现** | 定时自动搜集指定范围内的热点，并展示给用户 |
| **Agent Skills** | 提供 RESTful API，供其他 AI 调用本系统的监控和发现功能 |

### 1.3 产品形态

- 响应式 Web 页面（PC/平板/手机兼容）
- RESTful API 接口（供 Agent 调用）

---

## 二、技术架构

### 2.1 技术栈

| 组件 | 技术选型 | 说明 |
|------|----------|------|
| **前端** | 原生 HTML/CSS/JavaScript | 无框架依赖，Glassmorphism 毛玻璃风格 |
| **后端** | Node.js + Express | 轻量级 Web 框架 |
| **AI 服务** | OpenRouter API | 对接多种 LLM 模型 |
| **热点数据** | 网页爬虫 + Twitter API (twitterapi.io) | 多源数据获取 |
| **实时通知** | WebSocket + Browser Notification API | 实时推送 |
| **数据存储** | 轻量级 JSON 文件存储 | 无需数据库 |

### 2.2 系统架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                        用户浏览器                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              Glassmorphism Web 界面                     │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌────────────┐  │   │
│  │  │ 关键词监控    │  │  热点发现     │  │ Agent API  │  │   │
│  │  │   面板        │  │    面板       │  │   文档     │  │   │
│  │  └───────────────┘  └───────────────┘  └────────────┘  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                     WebSocket 连接                               │
└──────────────────────────────┼──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Node.js 后端服务                            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Express Server                        │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │   │
│  │  │  RESTful    │  │  WebSocket  │  │  定时任务       │  │   │
│  │  │  API Routes │  │  Handler    │  │  Scheduler      │  │   │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ 关键词监控  │  │ AI 识别     │  │  热点搜集服务           │ │
│  │ 引擎       │  │ 服务        │  │ (爬虫 + Twitter API)    │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│                              │                                   │
│                              ▼                                   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              OpenRouter API (多模型)                     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 2.3 项目结构

```
AI实时热点监控/
├── public/                          # 前端静态资源
│   ├── index.html                  # 主页面
│   ├── css/
│   │   └── style.css               # Glassmorphism 样式
│   └── js/
│       └── app.js                  # 前端逻辑
├── src/
│   ├── server.js                   # 服务入口
│   ├── routes/
│   │   ├── api.js                  # RESTful API 路由
│   │   └── agent.js                # Agent Skills API
│   ├── services/
│   │   ├── ai.js                   # OpenRouter AI 服务
│   │   ├── monitor.js              # 关键词监控引擎
│   │   ├── hotTopics.js            # 热点搜集服务
│   │   └── scraper.js              # 网页爬虫服务
│   ├── notify/
│   │   └── websocket.js            # WebSocket 通知服务
│   └── storage/
│       └── db.json                 # 轻量级数据存储
├── package.json
└── README.md
```

---

## 三、功能规范

### 3.1 关键词监控

#### 功能描述
用户可以添加多个监控关键词，系统定时搜索匹配的内容，并通过 AI 判断内容是否真正与关键词相关（过滤假阳性）。

#### 核心流程
```
用户添加关键词 → 定时搜索(爬虫+Twitter) → AI判断相关性 → 推送通知
```

#### 技术实现
- **搜索频率**: 每 5-10 分钟执行一次搜索
- **AI 判断**: 使用 OpenRouter API 调用 Qwen 或 Claude 模型
- **判断标准**:
  1. 内容是否与关键词真正相关
  2. 是否为蹭热度/标题党/假冒内容
  3. 内容的重要性评分

#### API 接口
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/keywords | 获取所有监控关键词 |
| POST | /api/keywords | 添加监控关键词 |
| DELETE | /api/keywords/:id | 删除关键词 |

### 3.2 热点发现

#### 功能描述
定时自动搜集用户指定范围内的热点（如"AI编程"、"LLM"等），并进行分类聚合展示。

#### 数据源
1. **网页爬虫**: 抓取搜索引擎、新闻网站的热点
2. **Twitter API**: 从 twitterapi.io 获取 Twitter 上的热门讨论

#### 热点分类
- AI 大模型
- 编程技术
- 科技前沿
- 其他

#### 技术实现
- **更新频率**: 每 30 分钟更新一次
- **AI 聚合**: 使用 AI 对热点进行分类和去重

#### API 接口
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/hot-topics | 获取热点列表 |
| GET | /api/hot-topics/refresh | 手动刷新热点 |

### 3.3 通知系统

#### 通知方式
1. **WebSocket**: 实时推送匹配结果到前端
2. **Browser Notification**: 浏览器桌面通知

#### 通知内容
- 匹配的关键词
- 内容摘要
- 来源链接
- 相关性评分

### 3.4 Agent Skills API

#### 设计原则
提供简洁的 RESTful 接口，供其他 AI 系统调用。

#### 接口列表

| 方法 | 路径 | 说明 | 请求体/参数 |
|------|------|------|-------------|
| GET | /api/agent/hot-topics | 获取热点列表 | ?category=&limit= |
| POST | /api/agent/monitor | 添加监控关键词 | { "keyword": "", "category": "" } |
| GET | /api/agent/keywords | 获取监控关键词列表 | - |
| DELETE | /api/agent/keywords/:id | 删除监控关键词 | - |
| GET | /api/agent/status | 获取系统状态 | - |

#### 响应格式
```json
{
  "success": true,
  "data": {},
  "message": "操作成功"
}
```

---

## 四、API 对接规范

### 4.1 OpenRouter API

#### 基础信息
- **基础 URL**: `https://openrouter.ai/api/v1`
- **聊天完成接口**: `https://openrouter.ai/api/v1/chat/completions`
- **认证方式**: `Authorization: Bearer YOUR_API_KEY`

#### 请求示例 (JavaScript)
```javascript
const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
    "Content-Type": "application/json",
    "HTTP-Referer": "https://your-site.com",
    "X-Title": "AI-Hot-Topic-Monitor"
  },
  body: JSON.stringify({
    model: "qwen/qwen-2.5-72b-instruct",  // 使用免费模型
    messages: [
      { role: "user", content: "判断以下内容是否与关键词'AI'相关..." }
    ]
  })
});
```

#### 推荐模型
| 模型标识符 | 说明 |
|------------|------|
| `qwen/qwen-2.5-72b-instruct` | 阿里 Qwen，免费额度充足 |
| `anthropic/claude-3.5-sonnet` | Claude 3.5，付费 |

### 4.2 Twitter API (twitterapi.io)

#### 基础信息
- **基础 URL**: `https://api.twitterapi.io`
- **认证方式**: `x-api-key: YOUR_API_KEY`

#### 常用端点

**搜索推文**
```bash
curl --location 'https://api.twitterapi.io/twitter/tweets/search/stream?query=AI' \
--header 'x-api-key: YOUR_API_KEY'
```

**获取用户详情**
```bash
curl --location 'https://api.twitterapi.io/twitter/user/details?userName=用户名' \
--header 'x-api-key: YOUR_API_KEY'
```

#### Node.js 示例
```javascript
const axios = require('axios');

const searchTweets = async (query) => {
  const response = await axios.get(
    'https://api.twitterapi.io/twitter/tweets/search/stream',
    {
      headers: { 'x-api-key': process.env.TWITTER_API_KEY },
      params: { query }
    }
  );
  return response.data;
};
```

---

## 五、UI 设计规范

### 5.1 设计风格: Glassmorphism (毛玻璃)

#### 核心特征
- 半透明背景 (rgba + backdrop-filter: blur)
- 柔和阴影和边框
- 渐变装饰元素
- 霓虹/发光效果点缀

### 5.2 色彩方案

```css
:root {
  /* 主色调 */
  --primary: #6366f1;        /* 靛蓝 */
  --primary-light: #818cf8;
  --accent: #22d3ee;          /* 青色 */

  /* 背景色 */
  --bg-dark: #0f172a;
  --bg-card: rgba(255, 255, 255, 0.08);
  --bg-glass: rgba(255, 255, 255, 0.05);

  /* 文字色 */
  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;

  /* 状态色 */
  --success: #22c55e;
  --warning: #f59e0b;
  --error: #ef4444;
}
```

### 5.3 布局结构

```
┌─────────────────────────────────────────────────────────┐
│  Header: Logo + 标题 + 连接状态指示器                   │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────────────┐  ┌─────────────────────────┐ │
│  │                     │  │                         │ │
│  │   关键词监控面板     │  │    热点发现面板         │ │
│  │   - 添加关键词      │  │    - 分类列表           │ │
│  │   - 关键词列表      │  │    - 热度排序           │ │
│  │   - 匹配记录       │  │    - 刷新按钮           │ │
│  │                     │  │                         │ │
│  └─────────────────────┘  └─────────────────────────┘ │
│                                                         │
│  ┌─────────────────────────────────────────────────────┐
│  │              Agent API 文档面板                     │
│  │              (可折叠展示)                           │
│  └─────────────────────────────────────────────────────┘
│                                                         │
├─────────────────────────────────────────────────────────┤
│  Footer: 版本信息 + GitHub 链接                        │
└─────────────────────────────────────────────────────────┘
```

### 5.4 响应式断点

| 设备 | 断点 | 布局 |
|------|------|------|
| 移动端 | < 768px | 单列布局，卡片堆叠 |
| 平板 | 768px - 1024px | 双列布局 |
| 桌面 | > 1024px | 双列布局 + 侧边栏 |

### 5.5 交互规范

- **按钮悬停**: 发光效果 + 轻微上移
- **卡片悬停**: 边框发光 + 背景变亮
- **通知弹窗**: 右侧滑入 + 自动消失
- **加载状态**: 脉冲动画 + 渐变背景

---

## 六、配置规范

### 6.1 环境变量

```env
# 端口配置
PORT=3000

# OpenRouter API
OPENROUTER_API_KEY=your_openrouter_api_key

# Twitter API (twitterapi.io)
TWITTER_API_KEY=your_twitter_api_key

# 监控配置
SCAN_INTERVAL=600000        # 扫描间隔(毫秒)，默认10分钟
HOT_TOPICS_INTERVAL=1800000 # 热点更新间隔(毫秒)，默认30分钟
```

### 6.2 数据存储格式 (db.json)

```json
{
  "keywords": [
    {
      "id": "uuid",
      "keyword": "AI大模型",
      "category": "AI",
      "createdAt": "2024-01-01T00:00:00Z",
      "matchCount": 5
    }
  ],
  "hotTopics": [
    {
      "id": "uuid",
      "title": "GPT-5 发布",
      "source": "Twitter",
      "url": "https://...",
      "category": "AI",
      "hotness": 95,
      "discoveredAt": "2024-01-01T00:00:00Z"
    }
  ],
  "matches": [
    {
      "id": "uuid",
      "keywordId": "uuid",
      "title": "相关标题",
      "summary": "内容摘要",
      "url": "https://...",
      "relevance": 0.85,
      "matchedAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

## 七、开发计划

### Phase 1: 基础框架
- [ ] 项目初始化 (package.json, 目录结构)
- [ ] Express 服务搭建
- [ ] 数据存储模块

### Phase 2: 核心功能
- [ ] AI 服务接入 (OpenRouter)
- [ ] 关键词监控引擎
- [ ] 热点搜集服务
- [ ] WebSocket 通知

### Phase 3: 前端开发
- [ ] Glassmorphism UI 实现
- [ ] 关键词监控面板
- [ ] 热点发现面板
- [ ] Agent API 文档面板

### Phase 4: Agent Skills
- [ ] RESTful API 完善
- [ ] 接口文档整理
- [ ] 测试验证

---

## 八、注意事项

1. **API 限流**: 注意各 API 的调用频率限制
2. **数据源多样性**: 同时从多个源获取数据，避免单一源
3. **AI 判断准确性**: 需要精心设计 Prompt 提高判断准确率
4. **隐私安全**: 不存储敏感信息，注意 API Key 保护
