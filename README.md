# AI 实时热点监控

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)
![License](https://img.shields.io/badge/license-MIT-orange)

> HAHN 专属的 AI 热点监控系统，第一时间获取 AI 大模型更新等热点信息。

## 功能特性

- 🔍 **关键词监控** - 添加关键词，自动搜索匹配内容，AI 判断真伪
- 🔥 **热点发现** - 自动搜集多源热点，AI 分类聚合
- 📡 **实时通知** - WebSocket 实时推送 + 浏览器桌面通知
- 🤖 **Agent API** - 提供 RESTful 接口，供其他 AI 调用

## 技术栈

- **前端**: 原生 HTML/CSS/JS (Glassmorphism 毛玻璃风格)
- **后端**: Node.js + Express
- **AI**: OpenRouter API (Qwen/Claude/GPT)
- **数据源**: 网页爬虫 + Twitter API (twitterapi.io)
- **通知**: WebSocket + Browser Notification

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

创建 `.env` 文件：

```env
# 端口配置
PORT=3000

# OpenRouter API (必需)
# 获取地址: https://openrouter.ai/keys
OPENROUTER_API_KEY=your_openrouter_api_key

# Twitter API (twitterapi.io)
# 获取地址: https://twitterapi.io/
TWITTER_API_KEY=your_twitter_api_key
```

### 3. 启动服务

```bash
npm start
```

访问 http://localhost:3000

## 使用说明

### 关键词监控

1. 在输入框输入要监控的关键词（如 "GPT-5"、"Llama 4"）
2. 选择分类（AI/编程/科技/其他）
3. 点击"添加"按钮
4. 系统会自动搜索相关内容，AI 判断相关性后推送通知

### 热点发现

- 左侧面板展示热点话题列表
- 点击分类标签筛选
- 点击刷新按钮手动更新热点

### Agent API

系统提供 RESTful API 供其他 AI 调用：

```bash
# 获取热点列表
curl http://localhost:3000/api/agent/hot-topics

# 添加监控关键词
curl -X POST http://localhost:3000/api/agent/monitor \
  -H "Content-Type: application/json" \
  -d '{"keyword":"GPT-5","category":"AI"}'

# 获取系统状态
curl http://localhost:3000/api/agent/status
```

## API 文档

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/agent/hot-topics | 获取热点列表 |
| POST | /api/agent/monitor | 添加监控关键词 |
| GET | /api/agent/keywords | 获取监控关键词 |
| DELETE | /api/agent/keywords/:id | 删除关键词 |
| GET | /api/agent/status | 获取系统状态 |

## 配置说明

| 变量 | 默认值 | 说明 |
|------|--------|------|
| PORT | 3000 | 服务端口 |
| OPENROUTER_API_KEY | - | OpenRouter API Key |
| TWITTER_API_KEY | - | Twitter API Key |

## 目录结构

```
AI实时热点监控/
├── public/               # 前端静态文件
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── src/
│   ├── server.js         # 服务入口
│   ├── services/
│   │   ├── ai.js        # AI 服务
│   │   └── scraper.js   # 爬虫服务
│   └── storage/
│       └── db.json      # 数据存储
├── package.json
└── README.md
```

## 注意事项

1. 请确保 API Key 有效且有足够配额
2. 搜索频率过高可能导致被封禁，请合理设置
3. 首次启动会需要一些时间加载热点数据

## License

MIT License - HAHN
