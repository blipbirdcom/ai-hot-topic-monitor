// ==================== State ====================
const state = {
  ws: null,
  keywords: [],
  hotTopics: [],
  categoryFilter: 'all',
  reconnectAttempts: 0,
  maxReconnectAttempts: 5,
  filters: {
    source: 'all',
    minHotness: 0,
    timeRange: 'all',
    sortBy: 'quality'
  }
};

// ==================== DOM Elements ====================
const elements = {
  connectionStatus: document.getElementById('connectionStatus'),
  keywordCount: document.getElementById('keywordCount'),
  matchCount: document.getElementById('matchCount'),
  hotCount: document.getElementById('hotCount'),
  keywordForm: document.getElementById('keywordForm'),
  keywordInput: document.getElementById('keywordInput'),
  categorySelect: document.getElementById('categorySelect'),
  keywordList: document.getElementById('keywordList'),
  matchList: document.getElementById('matchList'),
  hotTopicList: document.getElementById('hotTopicList'),
  categoryTabs: document.getElementById('categoryTabs'),
  refreshHotTopics: document.getElementById('refreshHotTopics'),
  notificationContainer: document.getElementById('notificationContainer'),
  apiToggle: document.getElementById('apiToggle'),
  apiPanel: document.getElementById('apiContent'),
  newMatchBadge: document.getElementById('newMatchBadge'),
  // 筛选控件
  sourceFilter: document.getElementById('sourceFilter'),
  hotnessFilter: document.getElementById('hotnessFilter'),
  timeFilter: document.getElementById('timeFilter'),
  sortFilter: document.getElementById('sortFilter')
};

// ==================== WebSocket ====================
function initWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}`;

  state.ws = new WebSocket(wsUrl);

  state.ws.onopen = () => {
    console.log('WebSocket connected');
    updateConnectionStatus('connected', '已连接');
    state.reconnectAttempts = 0;
  };

  state.ws.onclose = () => {
    updateConnectionStatus('', '连接中断');
    reconnectWebSocket();
  };

  state.ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    updateConnectionStatus('', '连接错误');
  };

  state.ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      handleWebSocketMessage(data);
    } catch (e) {
      console.error('Failed to parse message:', e);
    }
  };
}

function reconnectWebSocket() {
  if (state.reconnectAttempts < state.maxReconnectAttempts) {
    state.reconnectAttempts++;
    updateConnectionStatus('', `重连中 ${state.reconnectAttempts}/5...`);
    setTimeout(initWebSocket, 3000);
  } else {
    updateConnectionStatus('', '连接失败');
  }
}

function updateConnectionStatus(statusClass, text) {
  const dot = elements.connectionStatus.querySelector('.status-dot');
  const textEl = elements.connectionStatus.querySelector('.status-text');

  if (statusClass) dot.classList.add(statusClass);
  textEl.textContent = text;
}

function handleWebSocketMessage(data) {
  switch (data.type) {
    case 'new_match':
      handleNewMatch(data.payload);
      break;
    case 'hot_topics_updated':
      state.hotTopics = data.payload;
      renderHotTopics();
      updateStats();
      break;
    case 'keywords_updated':
      state.keywords = data.payload;
      renderKeywords();
      updateStats();
      break;
  }
}

// ==================== Keywords ====================
elements.keywordForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const keyword = elements.keywordInput.value.trim();
  const category = elements.categorySelect.value;

  if (!keyword) return;

  try {
    const response = await fetch('/api/keywords', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyword, category })
    });

    const result = await response.json();

    if (result.success) {
      elements.keywordInput.value = '';
      loadKeywords();
      showNotification('关键词已添加', `"${keyword}"`);
    }
  } catch (error) {
    console.error('Failed to add keyword:', error);
  }
});

async function loadKeywords() {
  try {
    const response = await fetch('/api/keywords');
    const result = await response.json();

    if (result.success) {
      state.keywords = result.data;
      renderKeywords();
      updateStats();
    }
  } catch (error) {
    console.error('Failed to load keywords:', error);
  }
}

function renderKeywords() {
  if (state.keywords.length === 0) {
    elements.keywordList.innerHTML = '<div class="empty-hint">暂无监控关键词</div>';
    return;
  }

  elements.keywordList.innerHTML = state.keywords.map(kw => `
    <div class="keyword-tag" data-id="${kw.id}">
      <span>${escapeHtml(kw.keyword)}</span>
      <span class="category">${escapeHtml(kw.category)}</span>
      <span class="delete-btn" onclick="deleteKeyword('${kw.id}')">&times;</span>
    </div>
  `).join('');
}

async function deleteKeyword(id) {
  try {
    const response = await fetch(`/api/keywords/${id}`, { method: 'DELETE' });
    const result = await response.json();

    if (result.success) {
      loadKeywords();
    }
  } catch (error) {
    console.error('Failed to delete keyword:', error);
  }
}

// ==================== Matches ====================
async function loadMatches() {
  try {
    const response = await fetch('/api/matches');
    const result = await response.json();

    if (result.success) {
      state.matches = result.data;
      renderMatches();
      updateStats();
    }
  } catch (error) {
    console.error('Failed to load matches:', error);
  }
}

function renderMatches() {
  if (state.matches.length === 0) {
    elements.matchList.innerHTML = '<div class="empty-hint">暂无匹配情报</div>';
    return;
  }

  elements.matchList.innerHTML = state.matches.slice(0, 20).map(match => `
    <div class="match-item" onclick="window.open('${escapeHtml(match.url || '#')}', '_blank')">
      <div class="keyword">关键词: ${escapeHtml(match.keyword)}</div>
      <div class="title">${escapeHtml(match.title)}</div>
      ${match.summary ? `<div class="summary">${escapeHtml(match.summary)}</div>` : ''}
      <div class="meta">
        <span class="source">${escapeHtml(match.source || 'Unknown')}</span>
        <span class="relevance">${Math.round(match.relevance * 100)}%</span>
        <span class="link-hint">访问 →</span>
      </div>
    </div>
  `).join('');
}

function handleNewMatch(match) {
  // Add to list at top
  state.matches.unshift(match);

  // Keep only last 50
  if (state.matches.length > 50) {
    state.matches = state.matches.slice(0, 50);
  }

  renderMatches();
  updateStats();

  // Show badge
  elements.newMatchBadge.style.display = 'inline';
  setTimeout(() => {
    elements.newMatchBadge.style.display = 'none';
  }, 5000);

  // Show notification
  showNotification(`匹配: ${match.keyword}`, match.title);

  // Browser notification
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(`匹配: ${match.keyword}`, {
      body: match.title,
      icon: '/favicon.ico'
    });
  }
}

// ==================== Hot Topics ====================
elements.categoryTabs.addEventListener('click', (e) => {
  if (e.target.classList.contains('tab')) {
    elements.categoryTabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    state.categoryFilter = e.target.dataset.category;
    renderHotTopics();
  }
});

elements.refreshHotTopics.addEventListener('click', async () => {
  elements.refreshHotTopics.classList.add('spinning');
  await loadHotTopics();
  setTimeout(() => elements.refreshHotTopics.classList.remove('spinning'), 1000);
});

// 筛选事件监听
elements.sourceFilter.addEventListener('change', (e) => {
  state.filters.source = e.target.value;
  loadHotTopics();
});

elements.hotnessFilter.addEventListener('change', (e) => {
  state.filters.minHotness = parseInt(e.target.value);
  loadHotTopics();
});

elements.timeFilter.addEventListener('change', (e) => {
  state.filters.timeRange = e.target.value;
  loadHotTopics();
});

elements.sortFilter.addEventListener('change', (e) => {
  state.filters.sortBy = e.target.value;
  loadHotTopics();
});

async function loadHotTopics() {
  try {
    elements.hotTopicList.innerHTML = `
      <div class="loading-spinner">
        <div class="spinner"></div>
        <span>加载热点中...</span>
      </div>
    `;

    // 构建查询参数
    const params = new URLSearchParams();
    if (state.filters.source !== 'all') params.append('source', state.filters.source);
    if (state.filters.minHotness > 0) params.append('minHotness', state.filters.minHotness);
    if (state.filters.timeRange !== 'all') params.append('timeRange', state.filters.timeRange);
    if (state.filters.sortBy !== 'quality') params.append('sortBy', state.filters.sortBy);
    if (state.categoryFilter !== 'all') params.append('category', state.categoryFilter);

    const response = await fetch(`/api/hot-topics?${params.toString()}`);
    const result = await response.json();

    if (result.success) {
      state.hotTopics = result.data;
      renderHotTopics();
      updateStats();
    }
  } catch (error) {
    console.error('Failed to load hot topics:', error);
    elements.hotTopicList.innerHTML = '<div class="empty-hint">加载失败</div>';
  }
}

function renderHotTopics() {
  let topics = state.hotTopics;

  if (state.categoryFilter !== 'all') {
    topics = topics.filter(t => t.category === state.categoryFilter);
  }

  if (topics.length === 0) {
    elements.hotTopicList.innerHTML = '<div class="empty-hint">暂无热点</div>';
    return;
  }

  elements.hotTopicList.innerHTML = topics.map((topic, index) => `
    <div class="hot-item" onclick="window.open('${escapeHtml(topic.url || '#')}', '_blank')">
      <div class="hot-rank">${index + 1}</div>
      <div class="hot-content">
        <div class="hot-title">${escapeHtml(topic.title)}</div>
        <div class="hot-meta">
          <span class="hot-source">${escapeHtml(topic.source || 'Web')}</span>
          <span class="hot-category">${escapeHtml(topic.category || '其他')}</span>
        </div>
        <div class="hot-bar">
          <div class="hot-bar-fill" style="width: ${topic.hotness || 50}%"></div>
        </div>
      </div>
    </div>
  `).join('');
}

// ==================== Stats ====================
function updateStats() {
  elements.keywordCount.textContent = state.keywords?.length || 0;
  elements.matchCount.textContent = state.matches?.length || 0;
  elements.hotCount.textContent = state.hotTopics?.length || 0;
}

// ==================== Notifications ====================
function showNotification(title, message) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.innerHTML = `
    <div class="title">${escapeHtml(title)}</div>
    <div class="message">${escapeHtml(message)}</div>
  `;

  elements.notificationContainer.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('removing');
    setTimeout(() => notification.remove(), 300);
  }, 5000);
}

// ==================== API Panel ====================
elements.apiToggle.addEventListener('click', () => {
  elements.apiToggle.parentElement.classList.toggle('collapsed');
});

// ==================== Utils ====================
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==================== Init ====================
async function init() {
  initWebSocket();
  await Promise.all([loadKeywords(), loadHotTopics(), loadMatches()]);

  // Request notification permission
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

document.addEventListener('DOMContentLoaded', init);
