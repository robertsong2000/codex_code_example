const fileInput = document.querySelector('#csv-input');
const clearButton = document.querySelector('#clear-button');
const fileInfo = document.querySelector('#file-info');
const controlsSection = document.querySelector('#controls');
const statsSection = document.querySelector('#stats');
const statsContainer = document.querySelector('#stats-container');
const dataSection = document.querySelector('#data');
const messageSection = document.querySelector('#messages');
const messageContent = document.querySelector('#message-content');

const filterColumnSelect = document.querySelector('#filter-column');
const sortColumnSelect = document.querySelector('#sort-column');
const sortOrderSelect = document.querySelector('#sort-order');
const filterValuesContainer = document.querySelector('#filter-values');
const applyFiltersButton = document.querySelector('#apply-filters');
const resetFiltersButton = document.querySelector('#reset-filters');
const exportButton = document.querySelector('#export-button');

const state = {
  headers: [],
  rows: [],
  filteredRows: [],
  columnMeta: {},
};

fileInput.addEventListener('change', handleFileSelect);
clearButton.addEventListener('click', clearData);
filterColumnSelect.addEventListener('change', renderFilterInput);
applyFiltersButton.addEventListener('click', applyFiltersAndSort);
resetFiltersButton.addEventListener('click', resetFilters);
exportButton.addEventListener('click', exportFilteredData);

function handleFileSelect(event) {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = reader.result;
      const result = parseCSV(text);
      if (!result || !result.length) {
        throw new Error('文件为空或格式不正确');
      }

      const [headerRow, ...dataRows] = result;
      if (!headerRow || !headerRow.length) {
        throw new Error('未检测到表头');
      }

      state.headers = headerRow.map((label, index) => label || `列${index + 1}`);
      state.rows = dataRows
        .map((row) => mapRowToObject(row, state.headers))
        .filter((record) =>
          state.headers.some((header) => String(record[header] ?? '').trim() !== '')
        );
      state.filteredRows = [...state.rows];
      state.columnMeta = inferColumnMeta(state.rows, state.headers);

      fileInfo.textContent = `已导入：${file.name}，共 ${state.rows.length} 条记录。`;
      clearButton.disabled = false;

      populateControls();
      renderAll();
    } catch (error) {
      clearData(false);
      showMessage(error.message, true);
    }
  };
  reader.onerror = () => {
    clearData(false);
    showMessage('文件读取失败，请重试。', true);
  };

  reader.readAsText(file, 'utf-8');
}

function clearData(resetFileInput = true) {
  state.headers = [];
  state.rows = [];
  state.filteredRows = [];
  state.columnMeta = {};

  if (resetFileInput) {
    fileInput.value = '';
  }

  fileInfo.textContent = '尚未导入数据';
  clearButton.disabled = true;
  controlsSection.hidden = true;
  statsSection.hidden = true;
  dataSection.hidden = true;
  messageSection.hidden = true;
}

function mapRowToObject(row, headers) {
  const record = {};
  headers.forEach((header, index) => {
    record[header] = row[index] !== undefined ? row[index] : '';
  });
  return record;
}

function populateControls() {
  populateSelect(filterColumnSelect, state.headers);
  populateSelect(sortColumnSelect, ['不排序', ...state.headers]);

  filterColumnSelect.selectedIndex = 0;
  sortColumnSelect.selectedIndex = 0;
  sortOrderSelect.value = 'asc';

  renderFilterInput();
  controlsSection.hidden = false;
  exportButton.disabled = false;
}

function populateSelect(select, options) {
  select.innerHTML = '';
  options.forEach((option, index) => {
    const value = index === 0 && option === '不排序' ? '' : option;
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = option;
    select.appendChild(opt);
  });
}

function renderFilterInput() {
  const column = filterColumnSelect.value || state.headers[0];
  const meta = state.columnMeta[column];
  filterValuesContainer.innerHTML = '';

  if (!meta) return;

  const label = document.createElement('label');
  label.textContent = meta.type === 'number' ? '数值范围' : '关键字包含';
  filterValuesContainer.appendChild(label);

  if (meta.type === 'number') {
    const minInput = document.createElement('input');
    minInput.type = 'number';
    minInput.placeholder = '最小值';
    minInput.id = 'filter-min';

    const maxInput = document.createElement('input');
    maxInput.type = 'number';
    maxInput.placeholder = '最大值';
    maxInput.id = 'filter-max';

    filterValuesContainer.append(minInput, maxInput);
  } else {
    const keywordInput = document.createElement('input');
    keywordInput.type = 'text';
    keywordInput.placeholder = '关键词（支持部分匹配）';
    keywordInput.id = 'filter-keyword';

    filterValuesContainer.appendChild(keywordInput);
  }
}

function applyFiltersAndSort() {
  const column = filterColumnSelect.value || state.headers[0];
  const meta = state.columnMeta[column];
  if (!meta) return;

  let dataset = [...state.rows];

  if (meta.type === 'number') {
    const min = document.querySelector('#filter-min');
    const max = document.querySelector('#filter-max');
    const minValue = min && min.value !== '' ? Number(min.value) : Number.NEGATIVE_INFINITY;
    const maxValue = max && max.value !== '' ? Number(max.value) : Number.POSITIVE_INFINITY;

    dataset = dataset.filter((row) => {
      const numeric = parseNumber(row[column]);
      if (numeric === null) return false;
      return numeric >= minValue && numeric <= maxValue;
    });
  } else {
    const keywordInput = document.querySelector('#filter-keyword');
    const keyword = keywordInput ? keywordInput.value.trim().toLowerCase() : '';
    if (keyword) {
      dataset = dataset.filter((row) => String(row[column]).toLowerCase().includes(keyword));
    }
  }

  const sortColumn = sortColumnSelect.value;
  const sortOrder = sortOrderSelect.value;

  if (sortColumn) {
    const sortType = state.columnMeta[sortColumn]?.type;
    dataset.sort((a, b) => compareValues(a[sortColumn], b[sortColumn], sortType, sortOrder));
  }

  state.filteredRows = dataset;
  renderAll();
  showMessage(`已应用筛选，当前结果 ${dataset.length} 条记录。`);
}

function resetFilters() {
  state.filteredRows = [...state.rows];
  filterColumnSelect.selectedIndex = 0;
  sortColumnSelect.selectedIndex = 0;
  sortOrderSelect.value = 'asc';
  renderFilterInput();
  renderAll();
  showMessage('已恢复全部数据。');
}

function renderAll() {
  const dataset = state.filteredRows;

  if (!dataset.length) {
    dataSection.hidden = true;
    statsSection.hidden = true;
    messageSection.hidden = false;
    messageContent.textContent = '没有符合条件的数据，请调整筛选或重新导入。';
    messageContent.style.color = 'var(--muted)';
    return;
  }

  renderTable(dataset);
  renderStatistics(dataset);

  dataSection.hidden = false;
  statsSection.hidden = false;
  messageSection.hidden = true;
}

function renderTable(dataset) {
  const head = document.querySelector('#table-head');
  const body = document.querySelector('#table-body');

  head.innerHTML = '';
  body.innerHTML = '';

  const headerRow = document.createElement('tr');
  state.headers.forEach((header) => {
    const th = document.createElement('th');
    th.textContent = header;
    headerRow.appendChild(th);
  });
  head.appendChild(headerRow);

  dataset.forEach((row) => {
    const tr = document.createElement('tr');
    state.headers.forEach((header) => {
      const td = document.createElement('td');
      td.textContent = row[header];
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
}

function renderStatistics(dataset) {
  statsContainer.innerHTML = '';

  state.headers.forEach((header) => {
    const meta = state.columnMeta[header];
    if (!meta) return;

    const card = document.createElement('div');
    card.className = 'stat-card';

    const title = document.createElement('h3');
    title.textContent = header;
    card.appendChild(title);

    if (meta.type === 'number') {
      const numbers = dataset
        .map((row) => parseNumber(row[header]))
        .filter((value) => value !== null)
        .sort((a, b) => a - b);

      const mean = numbers.length ? (numbers.reduce((sum, value) => sum + value, 0) / numbers.length).toFixed(4) : '—';
      const min = numbers.length ? numbers[0] : '—';
      const max = numbers.length ? numbers[numbers.length - 1] : '—';
      const medianValue = numbers.length ? median(numbers) : '—';

      card.appendChild(statRow('平均值', mean));
      card.appendChild(statRow('最小值', min));
      card.appendChild(statRow('最大值', max));
      card.appendChild(statRow('中位数', medianValue));
    } else {
      const uniqueValues = new Set(
        dataset
          .map((row) => row[header])
          .filter((value) => value !== '' && value !== null && value !== undefined)
      );
      card.appendChild(statRow('去重计数', uniqueValues.size));
    }

    statsContainer.appendChild(card);
  });
}

function statRow(label, value) {
  const row = document.createElement('div');
  row.className = 'stat-row';

  const labelSpan = document.createElement('span');
  labelSpan.textContent = label;

  const valueSpan = document.createElement('span');
  valueSpan.textContent = value;

  row.append(labelSpan, valueSpan);
  return row;
}

function showMessage(message, isError = false) {
  messageSection.hidden = false;
  messageContent.textContent = message;
  messageContent.style.color = isError ? '#d92d20' : 'var(--muted)';
}

function parseCSV(text) {
  const rows = [];
  let current = [];
  let value = '';
  let inQuotes = false;

  const cleaned = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const nextChar = cleaned[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        value += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      current.push(value);
      value = '';
    } else if (char === '\n' && !inQuotes) {
      current.push(value);
      rows.push(current);
      current = [];
      value = '';
    } else {
      value += char;
    }
  }

  if (value.length || current.length) {
    current.push(value);
    rows.push(current);
  }

  if (rows[0] && rows[0][0] && rows[0][0].charCodeAt(0) === 0xfeff) {
    rows[0][0] = rows[0][0].substring(1);
  }

  return rows;
}

function parseNumber(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (trimmed === '') return null;

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

function inferColumnMeta(rows, headers) {
  const meta = {};

  headers.forEach((header) => {
    let isNumeric = true;
    for (const row of rows) {
      const value = row[header];
      if (value === '' || value === null || value === undefined) {
        continue;
      }
      if (parseNumber(value) === null) {
        isNumeric = false;
        break;
      }
    }
    meta[header] = { type: isNumeric ? 'number' : 'string' };
  });

  return meta;
}

function compareValues(a, b, type, order) {
  const direction = order === 'desc' ? -1 : 1;

  if (type === 'number') {
    const numA = parseNumber(a);
    const numB = parseNumber(b);
    if (numA === null && numB === null) return 0;
    if (numA === null) return 1;
    if (numB === null) return -1;
    return numA > numB ? direction : numA < numB ? -direction : 0;
  }

  const strA = String(a ?? '').toLowerCase();
  const strB = String(b ?? '').toLowerCase();
  if (strA > strB) return direction;
  if (strA < strB) return -direction;
  return 0;
}

function median(values) {
  const middle = Math.floor(values.length / 2);
  if (values.length % 2 === 0) {
    return ((values[middle - 1] + values[middle]) / 2).toFixed(4);
  }
  return values[middle];
}

function exportFilteredData() {
  if (!state.filteredRows.length) {
    showMessage('没有可导出的数据。', true);
    return;
  }

  const headerLine = state.headers.map(escapeCsvField).join(',');
  const bodyLines = state.filteredRows.map((row) =>
    state.headers.map((header) => escapeCsvField(row[header])).join(',')
  );

  const csvContent = [headerLine, ...bodyLines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'filtered-data.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showMessage('已导出筛选结果。');
}

function escapeCsvField(value) {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  if (stringValue.includes('"') || stringValue.includes(',') || stringValue.includes('\n')) {
    return '"' + stringValue.replace(/"/g, '""') + '"';
  }
  return stringValue;
}
