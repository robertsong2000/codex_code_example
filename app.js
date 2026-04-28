const appMeta = {
  'Dashboard Lab': ['data', '数据看板 kpi chart dashboard'],
  'Kanban Flow': ['tool', '看板 拖拽 workflow task'],
  'Finance Calculator': ['tool', '财务 预算 finance calculator'],
  'Travel Planner': ['life', '旅行 行程 travel planner'],
  'Recipe Studio': ['life', '菜谱 食材 recipe kitchen'],
  'Color System': ['design', '配色 色阶 color design'],
  'Memory Match': ['game', '翻牌 记忆 game'],
  'Reaction Test': ['game', '反应 速度 game'],
  'Sliding Puzzle': ['game', '拼图 数字 game'],
  'Mood Journal': ['life', '情绪 日记 journal'],
  'Habit Rings': ['life', '习惯 进度 habit'],
  'Pixel Art Board': ['design', '像素 画板 pixel art'],
  'Typing Trainer': ['tool', '打字 速度 typing'],
  'Quote Machine': ['design', '短句 海报 quote'],
  'Ambient Mixer': ['life', '音景 ambient mixer'],
  'Weather Station': ['data', '天气 weather station'],
  'Timeline Maker': ['tool', '时间线 项目 timeline'],
  'Invoice Preview': ['tool', '发票 invoice print'],
  'Breathing Room': ['life', '呼吸 breathing'],
  'CSV Analyzer': ['data', 'csv 分析 表格'],
  'Pomodoro Timer': ['tool', '番茄钟 时间 timer'],
  'Whack a Mole': ['game', '打地鼠 game'],
  'Rotating Box': ['visual', 'canvas 物理 可视化'],
  'Panda Cyclist': ['visual', 'svg 插画 panda'],
};

const labelMap = {
  all: '全部',
  tool: '工具',
  data: '数据',
  game: '小游戏',
  life: '生活',
  design: '设计',
  visual: '可视化',
  misc: '其他',
};

const cards = Array.from(document.querySelectorAll('.app-card'));
const searchInput = document.querySelector('#app-search');
const filterTabs = document.querySelector('#filter-tabs');
const visibleCount = document.querySelector('#visible-count');
const emptyState = document.querySelector('#empty-state');
const recentPanel = document.querySelector('#recent-panel');
const recentList = document.querySelector('#recent-list');
let activeCategory = 'all';

cards.forEach((card, index) => {
  const title = card.querySelector('h2')?.textContent.trim() || '';
  const [category = 'misc', keywords = ''] = appMeta[title] || [];
  card.dataset.category = category;
  card.dataset.keywords = `${title} ${keywords} ${card.textContent}`.toLowerCase();
  card.dataset.label = labelMap[category] || '其他';
  card.style.animationDelay = `${index * 28}ms`;
  card.classList.add('is-ready');
});

function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();
  let count = 0;

  cards.forEach((card) => {
    const matchCategory = activeCategory === 'all' || card.dataset.category === activeCategory;
    const matchQuery = !query || card.dataset.keywords.includes(query);
    const visible = matchCategory && matchQuery;
    card.hidden = !visible;
    if (visible) count += 1;
  });

  visibleCount.textContent = count;
  emptyState.hidden = count !== 0;
}

function loadRecent() {
  try {
    return JSON.parse(localStorage.getItem('lab-recent-apps')) || [];
  } catch {
    return [];
  }
}

function saveRecent(item) {
  const next = [item, ...loadRecent().filter((entry) => entry.href !== item.href)].slice(0, 6);
  localStorage.setItem('lab-recent-apps', JSON.stringify(next));
}

function renderRecent() {
  const recent = loadRecent();
  recentPanel.hidden = recent.length === 0;
  recentList.innerHTML = recent
    .map((item) => `<a href="${item.href}">${item.title}</a>`)
    .join('');
}

filterTabs.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  activeCategory = button.dataset.category;
  filterTabs.querySelectorAll('button').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  applyFilters();
});

searchInput.addEventListener('input', applyFilters);

cards.forEach((card) => {
  const link = card.querySelector('a');
  const title = card.querySelector('h2')?.textContent.trim() || 'Untitled';
  link?.addEventListener('click', () => {
    saveRecent({ title, href: link.getAttribute('href') });
  });
});

renderRecent();
applyFilters();
