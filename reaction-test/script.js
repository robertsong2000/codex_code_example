const arena = document.querySelector('#arena');
const stateEl = document.querySelector('#state');
const resultEl = document.querySelector('#result');
const startButton = document.querySelector('#start');
const lastEl = document.querySelector('#last');
const bestEl = document.querySelector('#best');
const countEl = document.querySelector('#count');

let mode = 'idle';
let readyAt = 0;
let timeout = null;
let best = Number(localStorage.getItem('reaction-best')) || null;
let count = 0;

function setArena(nextMode, text, result = '-- ms') {
  mode = nextMode;
  arena.className = `arena ${nextMode === 'idle' ? 'waiting' : nextMode}`;
  stateEl.textContent = text;
  resultEl.textContent = result;
}

function start() {
  clearTimeout(timeout);
  setArena('armed', '等待绿色信号');
  const delay = 1200 + Math.random() * 2600;
  timeout = setTimeout(() => {
    readyAt = performance.now();
    setArena('ready', '点击！');
  }, delay);
}

function finish() {
  if (mode === 'armed') {
    clearTimeout(timeout);
    setArena('early', '太早了', '重来');
    return;
  }
  if (mode !== 'ready') return;
  const score = Math.round(performance.now() - readyAt);
  count += 1;
  if (!best || score < best) {
    best = score;
    localStorage.setItem('reaction-best', String(best));
  }
  lastEl.textContent = `${score} ms`;
  bestEl.textContent = `${best} ms`;
  countEl.textContent = count;
  setArena('waiting', '本轮完成', `${score} ms`);
}

startButton.addEventListener('click', start);
arena.addEventListener('click', finish);
bestEl.textContent = best ? `${best} ms` : '--';
