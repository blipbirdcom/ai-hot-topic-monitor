// 手动加载 .env 文件
const path = require('path');
const fs = require('fs');
const envPath = path.join(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      process.env[match[1].trim()] = match[2].trim();
    }
  });
}

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// 初始化数据存储
const dbPath = path.join(__dirname, 'storage/db.json');
function initDB() {
  if (!fs.existsSync(path.join(__dirname, 'storage'))) {
    fs.mkdirSync(path.join(__dirname, 'storage'));
  }
  if (!fs.existsSync(dbPath)) {
    const initialData = {
      keywords: [],
      hotTopics: [],
      matches: []
    };
    fs.writeFileSync(dbPath, JSON.stringify(initialData, null, 2));
  }
}
initDB();

// 数据存储模块
const storage = {
  read() {
    try {
      return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
    } catch {
      return { keywords: [], hotTopics: [], matches: [] };
    }
  },

  write(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
  },

  getKeywords() {
    return this.read().keywords;
  },

  addKeyword(keyword, category) {
    const data = this.read();
    const id = require('crypto').randomUUID();
    const newKeyword = {
      id,
      keyword,
      category,
      createdAt: new Date().toISOString(),
      matchCount: 0
    };
    data.keywords.push(newKeyword);
    this.write(data);
    return newKeyword;
  },

  removeKeyword(id) {
    const data = this.read();
    data.keywords = data.keywords.filter(k => k.id !== id);
    this.write(data);
    return true;
  },

  getHotTopics() {
    return this.read().hotTopics;
  },

  setHotTopics(topics) {
    const data = this.read();
    data.hotTopics = topics;
    this.write(data);
    return topics;
  },

  addMatch(match) {
    const data = this.read();
    const id = require('crypto').randomUUID();
    const newMatch = { id, ...match, matchedAt: new Date().toISOString() };
    data.matches.unshift(newMatch);
    // 只保留最近100条
    if (data.matches.length > 100) {
      data.matches = data.matches.slice(0, 100);
    }
    this.write(data);
    return newMatch;
  },

  getMatches() {
    return this.read().matches.slice(0, 20);
  }
};

// WebSocket 服务
const WebSocket = require('ws');
const wss = new WebSocket.Server({ noServer: true });

// 广播到所有客户端
function broadcast(type, payload) {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({ type, payload }));
    }
  });
}

// HTTP 服务器升级为 WebSocket
const server = app.listen(PORT, () => {
  console.log(`🚀 服务已启动: http://localhost:${PORT}`);
});

server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', (ws) => {
  console.log('🔌 WebSocket 客户端已连接');

  ws.on('close', () => {
    console.log('🔌 WebSocket 客户端已断开');
  });
});

// ==================== API 路由 ====================

// 关键词管理
app.get('/api/keywords', (req, res) => {
  res.json({ success: true, data: storage.getKeywords() });
});

app.post('/api/keywords', async (req, res) => {
  const { keyword, category } = req.body;
  if (!keyword) {
    return res.json({ success: false, message: '关键词不能为空' });
  }

  const newKeyword = storage.addKeyword(keyword, category || '其他');
  broadcast('keywords_updated', storage.getKeywords());

  // 立即触发一次搜索
  if (monitorEngine) {
    monitorEngine.searchKeyword(newKeyword);
  }

  res.json({ success: true, data: newKeyword });
});

app.delete('/api/keywords/:id', (req, res) => {
  const { id } = req.params;
  storage.removeKeyword(id);
  broadcast('keywords_updated', storage.getKeywords());
  res.json({ success: true });
});

// 热点话题（支持排序和筛选）
app.get('/api/hot-topics', (req, res) => {
  const { source, category, minHotness, sortBy, timeRange } = req.query;
  let topics = storage.getHotTopics();

  // 筛选来源
  if (source && source !== 'all') {
    topics = topics.filter(t => t.source === source);
  }

  // 筛选分类
  if (category && category !== 'all') {
    topics = topics.filter(t => t.category === category);
  }

  // 筛选热度
  if (minHotness) {
    topics = topics.filter(t => t.hotness >= parseInt(minHotness));
  }

  // 筛选时间范围
  if (timeRange && timeRange !== 'all') {
    const now = Date.now();
    const hoursMap = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 };
    const hours = hoursMap[timeRange] || 24;
    const cutoff = now - hours * 60 * 60 * 1000;
    topics = topics.filter(t => !t.discoveredAt || new Date(t.discoveredAt).getTime() > cutoff);
  }

  // 排序
  const sortMode = sortBy || 'quality'; // quality | hotness | time
  topics = sortTopics(topics, sortMode);

  res.json({ success: true, data: topics });
});

// 排序函数
function sortTopics(topics, sortMode) {
  const now = Date.now();

  return topics.sort((a, b) => {
    if (sortMode === 'hotness') {
      return b.hotness - a.hotness;
    }

    if (sortMode === 'time') {
      const timeA = a.discoveredAt ? new Date(a.discoveredAt).getTime() : 0;
      const timeB = b.discoveredAt ? new Date(b.discoveredAt).getTime() : 0;
      return timeB - timeA;
    }

    // 质量优先模式：综合评分
    const scoreA = calculateQualityScore(a, now);
    const scoreB = calculateQualityScore(b, now);
    return scoreB - scoreA;
  });
}

// 计算综合质量分数
function calculateQualityScore(topic, now) {
  // 热度分 (40%)
  const hotnessScore = (topic.hotness || 0) / 100 * 40;

  // 时间分 (30%) - 假设数据是最近24小时的
  let timeScore = 30;
  if (topic.discoveredAt) {
    const hoursAgo = (now - new Date(topic.discoveredAt).getTime()) / (1000 * 60 * 60);
    timeScore = Math.max(0, 30 - hoursAgo * 1.5);
  }

  // 质量分 (20%) - 来源权重
  const sourceWeights = {
    '知乎': 10, '微博': 8, 'B站': 8, '百度': 7, '今日头条': 7,
    'Twitter': 8, 'Web': 6, 'TechCrunch': 9, '36kr': 8
  };
  const sourceScore = (sourceWeights[topic.source] || 5) / 10 * 20;

  // AI 评分 (10%)
  const aiScore = (topic.qualityScore || 0.5) * 10;

  return hotnessScore + timeScore + sourceScore + aiScore;
}

app.get('/api/hot-topics/refresh', async (req, res) => {
  try {
    await hotTopicsService.fetchHotTopics();
    res.json({ success: true, data: storage.getHotTopics() });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
});

// 匹配记录
app.get('/api/matches', (req, res) => {
  res.json({ success: true, data: storage.getMatches() });
});

// ==================== Agent Skills API ====================

app.get('/api/agent/hot-topics', (req, res) => {
  const { category, limit } = req.query;
  let topics = storage.getHotTopics();

  if (category && category !== 'all') {
    topics = topics.filter(t => t.category === category);
  }

  if (limit) {
    topics = topics.slice(0, parseInt(limit));
  }

  res.json({ success: true, data: topics });
});

app.post('/api/agent/monitor', (req, res) => {
  const { keyword, category } = req.body;
  if (!keyword) {
    return res.json({ success: false, message: '关键词不能为空' });
  }

  const newKeyword = storage.addKeyword(keyword, category || '其他');
  broadcast('keywords_updated', storage.getKeywords());

  res.json({ success: true, data: newKeyword, message: '关键词已添加' });
});

app.get('/api/agent/keywords', (req, res) => {
  res.json({ success: true, data: storage.getKeywords() });
});

app.delete('/api/agent/keywords/:id', (req, res) => {
  const { id } = req.params;
  storage.removeKeyword(id);
  broadcast('keywords_updated', storage.getKeywords());
  res.json({ success: true, message: '关键词已删除' });
});

app.get('/api/agent/status', (req, res) => {
  const keywords = storage.getKeywords();
  const topics = storage.getHotTopics();
  const matches = storage.getMatches();

  res.json({
    success: true,
    data: {
      keywordsCount: keywords.length,
      hotTopicsCount: topics.length,
      matchesCount: matches.length,
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    }
  });
});

// ==================== AI 服务 ====================
const aiService = require('./services/ai');

// 判断内容是否与关键词相关
async function checkRelevance(keyword, content) {
  const prompt = `请判断以下内容是否与关键词"${keyword}"真正相关。

内容标题: ${content.title}
内容摘要: ${content.summary || '无'}

请从以下维度分析：
1. 内容是否与关键词真正相关（不是标题党或蹭热度）？
2. 相关性评分（0-1）？
3. 如果相关，给出简短理由；如果不相关，说明原因。

请以JSON格式返回：
{
  "relevant": true/false,
  "score": 0.0-1.0,
  "reason": "简短理由"
}`;

  try {
    const result = await aiService.chat(prompt);

    // 尝试解析 JSON，处理 markdown 代码块格式
    let jsonStr = result.trim();
    if (jsonStr.startsWith('```')) {
      // 移除 ```json 和 ```
      jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(jsonStr);
    return parsed;
  } catch (error) {
    console.error('AI判断失败:', error.message);
    // 出错时默认返回相关
    return { relevant: true, score: 0.5, reason: 'AI判断超时，默认通过' };
  }
}

// ==================== 监控引擎 ====================
const monitorEngine = {
  async searchKeyword(keywordData) {
    const { keyword, id } = keywordData;

    console.log(`🔍 搜索关键词: ${keyword}`);

    // 使用新的全平台搜索
    let results = [];

    try {
      results = await scraper.searchAll(keyword);
    } catch (e) {
      console.error('全平台搜索失败:', e.message);
    }

    // 如果全平台搜索失败，回退到原来的方式
    if (results.length === 0) {
      try {
        const webResults = await scraper.searchWeb(keyword);
        results.push(...webResults);
      } catch (e) {
        console.error('Web搜索失败:', e.message);
      }

      try {
        const twitterResults = await scraper.searchTwitter(keyword);
        results.push(...twitterResults);
      } catch (e) {
        console.error('Twitter搜索失败:', e.message);
      }
    }

    // AI 判断相关性
    for (const result of results) {
      const relevance = await checkRelevance(keyword, result);

      if (relevance.relevant && relevance.score > 0.6) {
        const match = {
          keywordId: id,
          keyword,
          title: result.title,
          summary: result.summary,
          url: result.url,
          source: result.source,
          relevance: relevance.score
        };

        const savedMatch = storage.addMatch(match);

        // 广播给前端
        broadcast('new_match', savedMatch);

        console.log(`✅ 匹配成功: ${keyword} - ${result.title}`);
      }
    }
  },

  async run() {
    const keywords = storage.getKeywords();
    for (const keyword of keywords) {
      await this.searchKeyword(keyword);
    }
  }
};

// ==================== 热点搜集服务 ====================
const hotTopicsService = {
  async fetchHotTopics() {
    console.log('📡 正在获取热点...');

    // 使用新的统一获取函数（多平台）
    const allTopics = await scraper.getAllTrends();

    console.log(`📊 获取到原始数据 ${allTopics.length} 条`);

    // 打印各平台数据统计
    const sourceStats = {};
    for (const topic of allTopics) {
      const source = topic.source || 'unknown';
      sourceStats[source] = (sourceStats[source] || 0) + 1;
    }
    console.log('📊 数据来源统计:', sourceStats);

    // AI 分类
    const categorizedTopics = await Promise.all(
      allTopics.map(async (topic) => {
        const category = await aiService.categorize(topic.title);
        return {
          ...topic,
          category,
          source: topic.source || 'Web', // 确保 source 字段有值
          discoveredAt: topic.discoveredAt || new Date().toISOString()
        };
      })
    );

    // 按质量排序
    categorizedTopics.sort((a, b) => b.hotness - a.hotness);

    storage.setHotTopics(categorizedTopics);
    broadcast('hot_topics_updated', categorizedTopics);

    console.log(`📊 获取到 ${categorizedTopics.length} 条热点`);

    return categorizedTopics;
  }
};

// ==================== 爬虫服务 ====================
const scraper = require('./services/scraper');

// ==================== 定时任务 ====================

// 每10分钟执行一次关键词搜索
setInterval(() => {
  console.log('⏰ 执行定时关键词搜索...');
  monitorEngine.run();
}, 10 * 60 * 1000);

// 每30分钟更新一次热点
setInterval(() => {
  console.log('⏰ 更新热点话题...');
  hotTopicsService.fetchHotTopics();
}, 30 * 60 * 1000);

// 启动时执行一次
setTimeout(() => {
  hotTopicsService.fetchHotTopics();
  monitorEngine.run();
}, 3000);

// 错误处理
process.on('uncaughtException', (err) => {
  console.error('未捕获的错误:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('未处理的Promise拒绝:', reason);
});
