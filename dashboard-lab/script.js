const baseSeries = [
  42, 48, 45, 61, 68, 74, 71, 78, 84, 83, 91, 97, 93, 108, 114, 109, 121, 132,
  128, 137, 146, 141, 153, 158, 169, 176, 173, 181, 190, 197,
];

const campaigns = [
  { name: '春季新品首发', channel: 'paid', spend: 12800, conversion: 6.8, status: 'good' },
  { name: '内容 SEO 增长', channel: 'organic', spend: 3200, conversion: 4.9, status: 'good' },
  { name: '社区联合直播', channel: 'partner', spend: 7600, conversion: 3.1, status: 'watch' },
  { name: '再营销召回', channel: 'paid', spend: 9100, conversion: 5.4, status: 'good' },
  { name: '行业白皮书', channel: 'organic', spend: 4100, conversion: 2.2, status: 'risk' },
  { name: '渠道代理共创', channel: 'partner', spend: 6800, conversion: 4.1, status: 'watch' },
];

const channelNames = {
  organic: '自然流量',
  paid: '付费投放',
  partner: '合作伙伴',
};

let selectedRange = 7;

const kpisEl = document.querySelector('#kpis');
const chartEl = document.querySelector('#trend-chart');
const channelsEl = document.querySelector('#channels');
const campaignsEl = document.querySelector('#campaigns');
const rangeLabel = document.querySelector('#range-label');
const segmentSelect = document.querySelector('#segment');
const searchInput = document.querySelector('#campaign-search');

function money(value) {
  return `¥${Math.round(value).toLocaleString('zh-CN')}`;
}

function filteredCampaigns() {
  const segment = segmentSelect.value;
  const keyword = searchInput.value.trim().toLowerCase();
  return campaigns.filter((item) => {
    const matchSegment = segment === 'all' || item.channel === segment;
    const matchKeyword = !keyword || item.name.toLowerCase().includes(keyword);
    return matchSegment && matchKeyword;
  });
}

function renderKpis(data, list) {
  const revenue = data.reduce((sum, value) => sum + value * 116, 0);
  const spend = list.reduce((sum, item) => sum + item.spend, 0);
  const avgConversion = list.length
    ? list.reduce((sum, item) => sum + item.conversion, 0) / list.length
    : 0;
  const roi = spend ? revenue / spend : 0;

  const items = [
    ['收入', money(revenue), '+12.4%'],
    ['花费', money(spend), '-3.2%'],
    ['平均转化', `${avgConversion.toFixed(1)}%`, '+0.8pt'],
    ['ROI', `${roi.toFixed(2)}x`, '+9.1%'],
  ];

  kpisEl.innerHTML = items
    .map(
      ([label, value, delta]) => `
        <article class="kpi">
          <p class="label">${label}</p>
          <strong>${value}</strong>
          <span>${delta}</span>
        </article>
      `
    )
    .join('');
}

function renderChart(data) {
  const max = Math.max(...data);
  chartEl.innerHTML = data
    .map((value) => {
      const height = Math.max(8, (value / max) * 100);
      return `<div class="bar" data-value="${value}" style="height:${height}%"></div>`;
    })
    .join('');
}

function renderChannels(list) {
  const totals = list.reduce((acc, item) => {
    acc[item.channel] = (acc[item.channel] || 0) + item.spend;
    return acc;
  }, {});
  const max = Math.max(1, ...Object.values(totals));

  channelsEl.innerHTML = Object.entries(channelNames)
    .map(([key, label]) => {
      const value = totals[key] || 0;
      const percent = Math.round((value / max) * 100);
      return `
        <div class="channel-row">
          <strong>${label}</strong>
          <div class="meter"><span style="width:${percent}%"></span></div>
          <span>${percent}%</span>
        </div>
      `;
    })
    .join('');
}

function renderCampaigns(list) {
  const statusText = { good: '健康', watch: '观察', risk: '风险' };
  campaignsEl.innerHTML = list
    .map(
      (item) => `
        <tr>
          <td>${item.name}</td>
          <td>${channelNames[item.channel]}</td>
          <td>${money(item.spend)}</td>
          <td>${item.conversion.toFixed(1)}%</td>
          <td><span class="status ${item.status}">${statusText[item.status]}</span></td>
        </tr>
      `
    )
    .join('');
}

function render() {
  const data = baseSeries.slice(-selectedRange);
  const list = filteredCampaigns();
  rangeLabel.textContent = `最近 ${selectedRange} 天`;
  renderKpis(data, list);
  renderChart(data);
  renderChannels(list);
  renderCampaigns(list);
}

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    selectedRange = Number(button.dataset.range);
    render();
  });
});

document.querySelector('#refresh').addEventListener('click', () => {
  baseSeries.push(baseSeries.at(-1) + Math.round(Math.random() * 18 - 5));
  if (baseSeries.length > 30) baseSeries.shift();
  render();
});

segmentSelect.addEventListener('change', render);
searchInput.addEventListener('input', render);

render();
