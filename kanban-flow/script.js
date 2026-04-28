const columns = [
  { id: 'todo', title: '待处理' },
  { id: 'doing', title: '进行中' },
  { id: 'done', title: '已完成' },
];

const seedTasks = [
  { id: 't1', title: '梳理首页信息架构', priority: 'high', status: 'todo', owner: 'Design', due: '周一' },
  { id: 't2', title: '实现渠道转化图表', priority: 'medium', status: 'doing', owner: 'Data', due: '周二' },
  { id: 't3', title: '补移动端布局检查', priority: 'medium', status: 'todo', owner: 'QA', due: '周三' },
  { id: 't4', title: '整理发布说明', priority: 'low', status: 'done', owner: 'Ops', due: '周四' },
  { id: 't5', title: '压缩首屏静态资源', priority: 'high', status: 'doing', owner: 'FE', due: '周五' },
];

let tasks = loadTasks();
let filter = 'all';
let currentView = 'board';
let settings = loadSettings();

const board = document.querySelector('#board');
const search = document.querySelector('#search');
const form = document.querySelector('#quick-add');
const weekDays = ['周一', '周二', '周三', '周四', '周五'];

function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem('kanban-flow-tasks')) || seedTasks;
  } catch {
    return seedTasks;
  }
}

function saveTasks() {
  localStorage.setItem('kanban-flow-tasks', JSON.stringify(tasks));
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('kanban-flow-settings')) || {
      workspaceName: 'Product Sprint',
      defaultOwner: 'New',
    };
  } catch {
    return { workspaceName: 'Product Sprint', defaultOwner: 'New' };
  }
}

function saveSettings() {
  localStorage.setItem('kanban-flow-settings', JSON.stringify(settings));
}

function visibleTasks(status) {
  const keyword = search.value.trim().toLowerCase();
  return tasks.filter((task) => {
    const matchStatus = task.status === status;
    const matchFilter = filter === 'all' || task.priority === filter;
    const matchKeyword = !keyword || task.title.toLowerCase().includes(keyword);
    return matchStatus && matchFilter && matchKeyword;
  });
}

function priorityLabel(value) {
  return { high: '高', medium: '中', low: '低' }[value];
}

function statusLabel(value) {
  return { todo: '待处理', doing: '进行中', done: '已完成' }[value];
}

function render() {
  board.innerHTML = columns
    .map((column) => {
      const list = visibleTasks(column.id);
      const cards = list.length
        ? list
            .map(
              (task) => `
                <article class="card" draggable="true" data-id="${task.id}">
                  <h3>${task.title}</h3>
                  <div class="card-meta">
                    <span class="pill ${task.priority}">${priorityLabel(task.priority)}</span>
                    <span>${task.owner} · ${task.due || '未排期'}</span>
                  </div>
                </article>
              `
            )
            .join('')
        : '<div class="empty">没有匹配任务</div>';

      return `
        <section class="column" data-status="${column.id}">
          <div class="column-head">
            <h2>${column.title}</h2>
            <span class="count">${list.length}</span>
          </div>
          <div class="cards">${cards}</div>
        </section>
      `;
    })
    .join('');

  bindDrag();
  renderTimeline();
  renderReports();
  syncSettingsForm();
}

function bindDrag() {
  document.querySelectorAll('.card').forEach((card) => {
    card.addEventListener('dragstart', (event) => {
      card.classList.add('dragging');
      event.dataTransfer.setData('text/plain', card.dataset.id);
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });

  document.querySelectorAll('.column').forEach((column) => {
    column.addEventListener('dragover', (event) => {
      event.preventDefault();
      column.classList.add('drag-over');
    });
    column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
    column.addEventListener('drop', (event) => {
      event.preventDefault();
      column.classList.remove('drag-over');
      const id = event.dataTransfer.getData('text/plain');
      const task = tasks.find((item) => item.id === id);
      if (task) {
        task.status = column.dataset.status;
        saveTasks();
        render();
      }
    });
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = document.querySelector('#task-title').value.trim();
  const priority = document.querySelector('#task-priority').value;
  if (!title) return;

  tasks.unshift({
    id: `t${Date.now()}`,
    title,
    priority,
    status: 'todo',
    owner: settings.defaultOwner || 'New',
    due: weekDays[tasks.length % weekDays.length],
  });
  saveTasks();
  form.reset();
  document.querySelector('#task-priority').value = 'medium';
  render();
});

document.querySelectorAll('.segments button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.segments button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    filter = button.dataset.filter;
    render();
  });
});

search.addEventListener('input', render);

document.querySelectorAll('.view-tabs button').forEach((button) => {
  button.addEventListener('click', () => {
    currentView = button.dataset.view;
    document.querySelectorAll('.view-tabs button').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.view').forEach((view) => view.classList.remove('active'));
    button.classList.add('active');
    document.querySelector(`#view-${currentView}`).classList.add('active');
    render();
  });
});

function renderTimeline() {
  const timeline = document.querySelector('#timeline');
  const ordered = [...tasks].sort((a, b) => weekDays.indexOf(a.due) - weekDays.indexOf(b.due));
  document.querySelector('#timeline-count').textContent = `${ordered.length} 项任务`;

  timeline.innerHTML = ordered
    .map(
      (task) => `
        <article class="timeline-item">
          <div class="timeline-date">${task.due || '未排期'}</div>
          <div class="timeline-copy">
            <h3>${task.title}</h3>
            <p>${task.owner} 负责 · ${statusLabel(task.status)}</p>
          </div>
          <span class="pill ${task.priority}">${priorityLabel(task.priority)}</span>
        </article>
      `
    )
    .join('');
}

function countBy(field) {
  return tasks.reduce((acc, task) => {
    acc[task[field]] = (acc[task[field]] || 0) + 1;
    return acc;
  }, {});
}

function metricRows(items, labels, colorClass = '') {
  const max = Math.max(1, ...Object.values(items));
  return Object.entries(labels)
    .map(([key, label]) => {
      const count = items[key] || 0;
      const width = Math.round((count / max) * 100);
      return `
        <div class="metric-row ${colorClass}">
          <span>${label}</span>
          <div class="metric-track"><span class="metric-fill" style="width:${width}%"></span></div>
          <b>${count}</b>
        </div>
      `;
    })
    .join('');
}

function renderReports() {
  const byStatus = countBy('status');
  const byPriority = countBy('priority');
  const completed = byStatus.done || 0;
  const completion = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  document.querySelector('#report-summary').textContent = `${completion}% 完成`;
  document.querySelector('#status-report').innerHTML = metricRows(byStatus, {
    todo: '待处理',
    doing: '进行中',
    done: '已完成',
  });
  document.querySelector('#priority-report').innerHTML = metricRows(byPriority, {
    high: '高优先级',
    medium: '中优先级',
    low: '低优先级',
  });

  const owners = countBy('owner');
  document.querySelector('#owner-report').innerHTML = Object.entries(owners)
    .map(
      ([owner, count]) => `
        <article class="owner-tile">
          <span>${owner}</span>
          <strong>${count}</strong>
        </article>
      `
    )
    .join('');
}

function syncSettingsForm() {
  document.querySelector('#workspace-name').value = settings.workspaceName;
  document.querySelector('#default-owner').value = settings.defaultOwner;
  document.querySelector('h1').textContent = settings.workspaceName || 'Kanban Flow';
}

document.querySelector('#save-settings').addEventListener('click', () => {
  settings = {
    workspaceName: document.querySelector('#workspace-name').value.trim() || 'Kanban Flow',
    defaultOwner: document.querySelector('#default-owner').value.trim() || 'New',
  };
  saveSettings();
  syncSettingsForm();
});

document.querySelector('#reset-data').addEventListener('click', () => {
  tasks = seedTasks.map((task) => ({ ...task }));
  saveTasks();
  render();
});

render();
