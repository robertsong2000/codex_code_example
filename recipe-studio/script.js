const recipes = [
  {
    name: '番茄鸡蛋烩饭',
    style: 'quick',
    minutes: 18,
    ingredients: ['番茄', '鸡蛋', '米饭'],
    steps: '番茄炒出汁，加入鸡蛋和隔夜饭，小火收汁。',
  },
  {
    name: '牛肉土豆炖锅',
    style: 'comfort',
    minutes: 65,
    ingredients: ['牛肉', '土豆', '胡萝卜'],
    steps: '牛肉煎香后加蔬菜慢炖，最后用黑胡椒调味。',
  },
  {
    name: '柠檬虾仁沙拉',
    style: 'fresh',
    minutes: 22,
    ingredients: ['虾仁', '生菜', '柠檬'],
    steps: '虾仁煎熟，和生菜、柠檬汁、橄榄油拌匀。',
  },
  {
    name: '菌菇鸡汤面',
    style: 'comfort',
    minutes: 35,
    ingredients: ['鸡肉', '菌菇', '面条'],
    steps: '鸡肉和菌菇煮汤，另下面条后合并。',
  },
  {
    name: '青椒牛肉卷饼',
    style: 'quick',
    minutes: 28,
    ingredients: ['牛肉', '青椒', '饼皮'],
    steps: '牛肉快炒后卷入热饼皮，配酸奶酱。',
  },
  {
    name: '黄瓜豆腐冷盘',
    style: 'fresh',
    minutes: 12,
    ingredients: ['黄瓜', '豆腐', '芝麻'],
    steps: '豆腐切块，黄瓜拍碎，淋酱油醋和芝麻油。',
  },
];

const styleText = { quick: '快手', comfort: '家常', fresh: '清爽' };
const ingredientInput = document.querySelector('#ingredient');
const minutesInput = document.querySelector('#minutes');
const styleSelect = document.querySelector('#style');
const list = document.querySelector('#recipes');

function render() {
  const keyword = ingredientInput.value.trim().toLowerCase();
  const maxMinutes = Number(minutesInput.value);
  const style = styleSelect.value;
  document.querySelector('#minute-label').textContent = `${maxMinutes} 分钟`;

  const filtered = recipes.filter((recipe) => {
    const matchKeyword = !keyword || recipe.ingredients.some((item) => item.toLowerCase().includes(keyword));
    const matchTime = recipe.minutes <= maxMinutes;
    const matchStyle = style === 'all' || recipe.style === style;
    return matchKeyword && matchTime && matchStyle;
  });

  list.innerHTML = filtered.length
    ? filtered
        .map(
          (recipe) => `
            <article class="recipe">
              <div>
                <h2>${recipe.name}</h2>
                <p>${recipe.steps}</p>
              </div>
              <div class="meta">
                <span class="pill">${styleText[recipe.style]}</span>
                <span class="pill time">${recipe.minutes} 分钟</span>
                <span>${recipe.ingredients.join(' · ')}</span>
              </div>
            </article>
          `
        )
        .join('')
    : '<div class="empty">没有匹配的菜谱，放宽时间或换个食材试试。</div>';
}

[ingredientInput, minutesInput, styleSelect].forEach((el) => el.addEventListener('input', render));
render();
