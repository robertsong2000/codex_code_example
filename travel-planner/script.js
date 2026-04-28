const trips = {
  kyoto: {
    title: '京都慢行',
    days: 4,
    image: 'linear-gradient(135deg, #8b3d35, #d6a852)',
    note: '寺院、町屋、清晨散步和一顿认真安排的怀石料理。',
    schedule: [
      ['Day 1', '祇园入住', '花见小路散步，晚上预约小料理店。'],
      ['Day 2', '东山路线', '清水寺、二年坂、三年坂，下午茶休息。'],
      ['Day 3', '岚山', '竹林、渡月桥、保津川边轻徒步。'],
      ['Day 4', '锦市场', '采购伴手礼，午后返程。'],
    ],
    budget: { 住宿: 4800, 餐饮: 2600, 交通: 900, 体验: 1800 },
  },
  lisbon: {
    title: '里斯本坡道',
    days: 5,
    image: 'linear-gradient(135deg, #315f86, #e2a64b)',
    note: '电车、海风、瓷砖立面和傍晚的观景台。',
    schedule: [
      ['Day 1', 'Baixa', '入住市中心，步行熟悉街区。'],
      ['Day 2', 'Alfama', '老城坡道、城堡和 Fado 晚餐。'],
      ['Day 3', 'Belem', '修道院、蛋挞、河岸骑行。'],
      ['Day 4', 'Sintra', '一日往返辛特拉。'],
      ['Day 5', 'LX Factory', '独立店铺和返程整理。'],
    ],
    budget: { 住宿: 6200, 餐饮: 3100, 交通: 1200, 体验: 2400 },
  },
  seoul: {
    title: '首尔城市周末',
    days: 3,
    image: 'linear-gradient(135deg, #2f6651, #b95042)',
    note: '咖啡店、设计商店、夜景和高密度城市步行。',
    schedule: [
      ['Day 1', '汉南洞', '设计店、咖啡和晚间韩餐。'],
      ['Day 2', '景福宫', '传统路线加北村韩屋村。'],
      ['Day 3', '圣水洞', '买手店、展览和返程。'],
    ],
    budget: { 住宿: 3600, 餐饮: 2100, 交通: 700, 体验: 1300 },
  },
};

const poster = document.querySelector('#poster');
const days = document.querySelector('#days');
const budgetBars = document.querySelector('#budget-bars');

function money(value) {
  return `¥${value.toLocaleString('zh-CN')}`;
}

function render(city) {
  const trip = trips[city];
  const total = Object.values(trip.budget).reduce((sum, value) => sum + value, 0);
  document.querySelector('#city-title').textContent = trip.title;
  document.querySelector('#trip-days').textContent = `${trip.days} 天`;
  document.querySelector('#budget-total').textContent = money(total);
  poster.style.background = trip.image;
  poster.innerHTML = `<h2>${trip.title}</h2><p>${trip.note}</p>`;
  days.innerHTML = trip.schedule
    .map(([day, title, detail]) => `<article class="day"><strong>${day}</strong><div><b>${title}</b><p>${detail}</p></div></article>`)
    .join('');
  budgetBars.innerHTML = Object.entries(trip.budget)
    .map(([label, value]) => {
      const percent = Math.round((value / total) * 100);
      return `<div class="budget-row"><b>${label} · ${money(value)}</b><div><span style="width:${percent}%"></span></div></div>`;
    })
    .join('');
}

document.querySelectorAll('.controls button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.controls button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    render(button.dataset.city);
  });
});

render('kyoto');
