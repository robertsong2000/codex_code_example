const startButton = document.querySelector('#start-button');
const scoreLabel = document.querySelector('#score');
const timerLabel = document.querySelector('#timer');
const holes = Array.from(document.querySelectorAll('.hole'));

let score = 0;
let timeLeft = 30;
let countdownInterval = null;
let moleInterval = null;
let currentMole = null;
let moleTimeout = null;

const MOLE_VISIBLE_MS = 900;
const MOLE_APPEAR_INTERVAL_MS = 950;

function resetBoard() {
  clearInterval(countdownInterval);
  clearInterval(moleInterval);
  clearTimeout(moleTimeout);
  removeMole();
  score = 0;
  timeLeft = 30;
  scoreLabel.textContent = score;
  timerLabel.textContent = timeLeft;
}

function startGame() {
  resetBoard();
  startButton.disabled = true;
  countdownInterval = setInterval(() => {
    timeLeft -= 1;
    timerLabel.textContent = timeLeft;
    if (timeLeft <= 0) {
      finishGame();
    }
  }, 1000);

  moleInterval = setInterval(spawnMole, MOLE_APPEAR_INTERVAL_MS);
  spawnMole();
}

function finishGame() {
  clearInterval(countdownInterval);
  clearInterval(moleInterval);
  clearTimeout(moleTimeout);
  countdownInterval = null;
  moleInterval = null;
  startButton.disabled = false;
  timerLabel.textContent = 0;
  removeMole();
}

function spawnMole() {
  removeMole();
  const availableHoles = holes.filter((hole) => hole !== currentMole);
  const selected = availableHoles[Math.floor(Math.random() * availableHoles.length)];
  currentMole = selected;
  selected.classList.add('active');

  let skin = selected.querySelector('.mole');
  if (!skin) {
    skin = createMoleElement();
    selected.appendChild(skin);
  }

  requestAnimationFrame(() => {
    skin.classList.remove('mole-hit');
  });

  moleTimeout = setTimeout(() => {
    if (selected === currentMole) {
      removeMole();
    }
  }, MOLE_VISIBLE_MS);
}

function removeMole() {
  if (!currentMole) return;
  currentMole.classList.remove('active');
  currentMole = null;
}

function handleHit(event) {
  const hole = event.currentTarget;
  if (hole !== currentMole) {
    shakeHole(hole);
    return;
  }

  score += 1;
  scoreLabel.textContent = score;

  const mole = hole.querySelector('.mole');
  if (mole) {
    mole.classList.add('mole-hit');
  }

  removeMole();
}

function shakeHole(hole) {
  hole.classList.add('miss');
  setTimeout(() => hole.classList.remove('miss'), 260);
}

function createMoleElement() {
  const wrapper = document.createElement('div');
  wrapper.className = 'mole';

  const body = document.createElement('div');
  body.className = 'mole-body';

  const nose = document.createElement('div');
  nose.className = 'mole-nose';
  body.appendChild(nose);
  wrapper.appendChild(body);
  return wrapper;
}

startButton.addEventListener('click', startGame);
holes.forEach((hole) => {
  hole.addEventListener('click', handleHit);
});
