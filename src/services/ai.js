const axios = require('axios');

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

// 推荐使用免费或低成本的模型
const DEFAULT_MODEL = 'deepseek/deepseek-chat';
const FALLBACK_MODELS = [
  'google/gemini-2.0-flash-001',
  'meta-llama/llama-3.1-8b-instruct',
  'anthropic/claude-3-haiku'
];

async function chat(prompt, model = DEFAULT_MODEL) {
  try {
    const response = await axios.post(
      `${OPENROUTER_BASE_URL}/chat/completions`,
      {
        model,
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1000
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'AI-Hot-Topic-Monitor'
        },
        timeout: 30000
      }
    );

    return response.data.choices[0].message.content;
  } catch (error) {
    // 尝试备用模型
    if (error.response?.status === 429 || error.response?.status === 400) {
      for (const fallbackModel of FALLBACK_MODELS) {
        if (fallbackModel === model) continue;
        try {
          console.log(`🔄 尝试备用模型: ${fallbackModel}`);
          return await chat(prompt, fallbackModel);
        } catch {
          continue;
        }
      }
    }

    console.error('❌ AI 请求失败:', error.response?.data || error.message);
    throw error;
  }
}

// 对内容进行分类
async function categorize(title) {
  const prompt = `请将以下标题分类到一个最合适的类别中。

标题: ${title}

可选类别：AI、编程、科技、其他

请直接返回类别名称，不要返回其他内容。`;

  try {
    const result = await chat(prompt);
    const category = result.trim();

    // 确保返回的是有效类别
    if (['AI', '编程', '科技', '其他'].includes(category)) {
      return category;
    }

    // 尝试匹配关键词
    const lowerTitle = title.toLowerCase();
    if (lowerTitle.includes('ai') || lowerTitle.includes('llm') || lowerTitle.includes('gpt') || lowerTitle.includes('大模型')) {
      return 'AI';
    }
    if (lowerTitle.includes('code') || lowerTitle.includes('编程') || lowerTitle.includes('开发')) {
      return '编程';
    }
    if (lowerTitle.includes('tech') || lowerTitle.includes('科技')) {
      return '科技';
    }

    return '其他';
  } catch (error) {
    console.error('分类失败:', error.message);
    return '其他';
  }
}

// 总结内容
async function summarize(text) {
  const prompt = `请用一句话总结以下内容，不超过50字：

${text}`;

  try {
    const result = await chat(prompt);
    return result.trim();
  } catch (error) {
    console.error('总结失败:', error.message);
    return text.slice(0, 50);
  }
}

module.exports = {
  chat,
  categorize,
  summarize,
  DEFAULT_MODEL
};
