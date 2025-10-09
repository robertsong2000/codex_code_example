const Phase = {
  Idle: 'idle',
  Work: 'work',
  Short: 'short-break',
  Long: 'long-break',
};

const elements = {
  workInput: document.getElementById('work-duration'),
  shortBreakInput: document.getElementById('short-break'),
  longBreakInput: document.getElementById('long-break'),
  cycleInput: document.getElementById('cycles-before-long'),
  countdown: document.getElementById('countdown'),
  status: document.getElementById('phase-label'),
  progressBar: document.getElementById('progress-bar'),
  start: document.getElementById('start-btn'),
  pause: document.getElementById('pause-btn'),
  reset: document.getElementById('reset-btn'),
  pomodoroCount: document.getElementById('pomodoro-count'),
  cycleInfo: document.getElementById('cycle-info'),
  autoContinue: document.getElementById('auto-continue'),
};

const inputs = [
  elements.workInput,
  elements.shortBreakInput,
  elements.longBreakInput,
  elements.cycleInput,
];

const state = {
  phase: Phase.Idle,
  running: false,
  totalSeconds: 0,
  remainingSeconds: 0,
  intervalId: null,
  pomodoroCount: 0,
  cycleProgress: 0,
  cyclesBeforeLong: Number(elements.cycleInput.value),
  autoContinue: elements.autoContinue.checked,
};

function clampValue(el, min, max) {
  const parsed = parseInt(el.value, 10);
  let value = Number.isNaN(parsed) ? min : parsed;
  value = Math.min(Math.max(value, min), max);
  el.value = value;
  return value;
}

function collectSettings() {
  return {
    work: clampValue(elements.workInput, 5, 60) * 60,
    shortBreak: clampValue(elements.shortBreakInput, 1, 20) * 60,
    longBreak: clampValue(elements.longBreakInput, 5, 40) * 60,
    cyclesBeforeLong: clampValue(elements.cycleInput, 2, 8),
  };
}

function durationForPhase(phase, settings) {
  switch (phase) {
    case Phase.Work:
      return settings.work;
    case Phase.Short:
      return settings.shortBreak;
    case Phase.Long:
      return settings.longBreak;
    default:
      return settings.work;
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

function updateStatusLabel() {
  let text = '准备中';
  let background = 'rgba(148, 163, 184, 0.16)';
  let color = '#94a3b8';

  if (state.phase === Phase.Work) {
    text = '专注工作';
    background = 'rgba(239, 68, 68, 0.16)';
    color = '#ef4444';
  } else if (state.phase === Phase.Short) {
    text = '短休息';
    background = 'rgba(34, 197, 94, 0.14)';
    color = '#4ade80';
  } else if (state.phase === Phase.Long) {
    text = '长休息';
    background = 'rgba(56, 189, 248, 0.16)';
    color = '#38bdf8';
  }

  elements.status.textContent = text;
  elements.status.style.background = background;
  elements.status.style.color = color;
}

function updateCountdownDisplay() {
  elements.countdown.textContent = formatTime(state.remainingSeconds || state.totalSeconds);
  const ratio = state.totalSeconds ? 1 - state.remainingSeconds / state.totalSeconds : 0;
  elements.progressBar.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
}

function updateStats() {
  elements.pomodoroCount.textContent = state.pomodoroCount.toString();
  elements.cycleInfo.textContent = `${state.cycleProgress} / ${state.cyclesBeforeLong}`;
}

function updateControls() {
  elements.start.disabled = state.running;
  elements.pause.disabled = !state.running;
  elements.start.textContent = state.phase === Phase.Idle || state.remainingSeconds === state.totalSeconds ? '开始' : '继续';
  elements.pause.textContent = state.running ? '暂停' : '暂停';
}

function stopInterval() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.running = false;
}

function switchToPhase(phase, resetTimer = true) {
  const settings = collectSettings();
  state.phase = phase;
  state.cyclesBeforeLong = settings.cyclesBeforeLong;
  state.cycleProgress = Math.min(state.cycleProgress, state.cyclesBeforeLong);
  state.totalSeconds = durationForPhase(phase, settings);
  if (resetTimer || state.remainingSeconds > state.totalSeconds) {
    state.remainingSeconds = state.totalSeconds;
  }

  updateStatusLabel();
  updateCountdownDisplay();
  updateStats();
}

function startTicking() {
  stopInterval();
  state.running = true;
  state.intervalId = setInterval(() => {
    state.remainingSeconds -= 1;

    if (state.remainingSeconds <= 0) {
      state.remainingSeconds = 0;
      updateCountdownDisplay();
      completePhase();
      return;
    }

    updateCountdownDisplay();
  }, 1000);
}

function startTimer() {
  if (state.running) {
    return;
  }

  if (state.phase === Phase.Idle) {
    switchToPhase(Phase.Work, true);
  } else {
    switchToPhase(state.phase, false);
  }

  startTicking();
  updateControls();
}

function completePhase() {
  stopInterval();

  const previousPhase = state.phase;
  let nextPhase = Phase.Work;

  if (previousPhase === Phase.Work) {
    state.pomodoroCount += 1;
    state.cycleProgress += 1;
    state.cycleProgress = Math.min(state.cycleProgress, state.cyclesBeforeLong);

    if (state.cycleProgress >= state.cyclesBeforeLong) {
      nextPhase = Phase.Long;
    } else {
      nextPhase = Phase.Short;
    }
  } else if (previousPhase === Phase.Short) {
    nextPhase = Phase.Work;
  } else if (previousPhase === Phase.Long) {
    state.cycleProgress = 0;
    nextPhase = Phase.Work;
  }

  updateStats();

  switchToPhase(nextPhase, true);

  updateStats();
  updateControls();

  if (state.autoContinue) {
    startTicking();
    updateControls();
  }
}

function pauseTimer() {
  if (!state.running) {
    return;
  }
  stopInterval();
  updateControls();
}

function resetTimer() {
  stopInterval();
  const settings = collectSettings();
  state.phase = Phase.Idle;
  state.totalSeconds = settings.work;
  state.remainingSeconds = state.totalSeconds;
  state.cycleProgress = 0;
  updateStatusLabel();
  updateCountdownDisplay();
  updateStats();
  updateControls();
}

function handleSettingsChange() {
  const settings = collectSettings();
  state.cyclesBeforeLong = settings.cyclesBeforeLong;
  state.cycleProgress = Math.min(state.cycleProgress, state.cyclesBeforeLong);
  updateStats();

  const targetPhase = state.phase === Phase.Idle ? Phase.Work : state.phase;
  const newTotal = durationForPhase(targetPhase, settings);

  if (state.phase === Phase.Idle) {
    state.totalSeconds = newTotal;
    state.remainingSeconds = state.totalSeconds;
  } else {
    const previousTotal = state.totalSeconds || newTotal;
    const ratio = previousTotal ? state.remainingSeconds / previousTotal : 1;
    state.totalSeconds = newTotal;
    state.remainingSeconds = Math.round(state.totalSeconds * ratio);
    state.remainingSeconds = Math.min(state.remainingSeconds, state.totalSeconds);
    if (state.running) {
      state.remainingSeconds = Math.max(1, state.remainingSeconds);
    }
  }

  updateCountdownDisplay();
}

function init() {
  updateStatusLabel();
  const settings = collectSettings();
  state.totalSeconds = settings.work;
  state.remainingSeconds = state.totalSeconds;
  updateCountdownDisplay();
  updateStats();
  updateControls();

  elements.start.addEventListener('click', startTimer);
  elements.pause.addEventListener('click', pauseTimer);
  elements.reset.addEventListener('click', () => {
    state.pomodoroCount = 0;
    resetTimer();
  });

  inputs.forEach((input) => {
    input.addEventListener('change', handleSettingsChange);
    input.addEventListener('blur', handleSettingsChange);
  });

  elements.autoContinue.addEventListener('change', (event) => {
    state.autoContinue = event.target.checked;
  });

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (state.running) {
        pauseTimer();
      } else {
        startTimer();
      }
    }
  });
}

init();
