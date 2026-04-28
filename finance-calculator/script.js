const fields = ['income', 'housing', 'living', 'lifestyle', 'yield', 'years'];
const colors = {
  housing: '#2f7d57',
  living: '#315d91',
  lifestyle: '#cc6351',
  surplus: '#bf8b2e',
};

function number(id) {
  return Math.max(0, Number(document.querySelector(`#${id}`).value) || 0);
}

function yuan(value) {
  return `¥${Math.round(value).toLocaleString('zh-CN')}`;
}

function calculateProjection(monthlySurplus, annualYield, years) {
  const rows = [];
  let balance = 0;
  const monthlyYield = annualYield / 100 / 12;
  for (let year = 1; year <= years; year += 1) {
    for (let month = 0; month < 12; month += 1) {
      balance = balance * (1 + monthlyYield) + monthlySurplus;
    }
    rows.push({ year, value: balance });
  }
  return rows;
}

function renderDonut(parts, total) {
  const entries = [
    ['housing', '居住', parts.housing],
    ['living', '生活', parts.living],
    ['lifestyle', '弹性消费', parts.lifestyle],
    ['surplus', '结余', parts.surplus],
  ];

  let cursor = 0;
  const stops = entries.map(([key, , value]) => {
    const angle = total ? (value / total) * 360 : 0;
    const segment = `${colors[key]} ${cursor}deg ${cursor + angle}deg`;
    cursor += angle;
    return segment;
  });

  document.querySelector('#donut').style.background = `conic-gradient(${stops.join(',')})`;
  document.querySelector('#legend').innerHTML = entries
    .map(
      ([key, label, value]) => `
        <div class="legend-row">
          <span class="swatch" style="background:${colors[key]}"></span>
          <span>${label}</span>
          <b>${yuan(value)}</b>
        </div>
      `
    )
    .join('');
}

function renderProjection(rows) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  document.querySelector('#projection').innerHTML = rows
    .map((row) => {
      const height = Math.max(6, (row.value / max) * 100);
      return `
        <div class="year-bar" style="height:${height}%">
          <span>${yuan(row.value)}</span>
          <b>${row.year}年</b>
        </div>
      `;
    })
    .join('');
}

function render() {
  const income = number('income');
  const housing = number('housing');
  const living = number('living');
  const lifestyle = number('lifestyle');
  const annualYield = number('yield');
  const years = Math.min(30, Math.max(1, Math.round(number('years'))));
  const spending = housing + living + lifestyle;
  const monthlySurplus = Math.max(0, income - spending);
  const savingRate = income ? (monthlySurplus / income) * 100 : 0;
  const rows = calculateProjection(monthlySurplus, annualYield, years);
  const futureValue = rows.at(-1)?.value || 0;

  document.querySelector('#monthly-surplus').textContent = yuan(monthlySurplus);
  document.querySelector('#saving-rate').textContent = `${savingRate.toFixed(1)}%`;
  document.querySelector('#annual-surplus').textContent = yuan(monthlySurplus * 12);
  document.querySelector('#future-value').textContent = yuan(futureValue);

  renderDonut({ housing, living, lifestyle, surplus: monthlySurplus }, income || spending || 1);
  renderProjection(rows);
}

fields.forEach((id) => {
  document.querySelector(`#${id}`).addEventListener('input', render);
});

render();
