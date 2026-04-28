const symbols = ['★', '◆', '●', '▲', '■', '✚', '☀', '☂'];
let deck = [];
let openCards = [];
let matched = 0;
let moves = 0;
let timer = null;
let seconds = 0;

const board = document.querySelector('#board');
const movesEl = document.querySelector('#moves');
const timeEl = document.querySelector('#time');
const pairsEl = document.querySelector('#pairs');
const message = document.querySelector('#message');

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function startTimer() {
  if (timer) return;
  timer = setInterval(() => {
    seconds += 1;
    timeEl.textContent = `${seconds}s`;
  }, 1000);
}

function reset() {
  deck = shuffle([...symbols, ...symbols]).map((symbol, index) => ({
    id: index,
    symbol,
    open: false,
    matched: false,
  }));
  openCards = [];
  matched = 0;
  moves = 0;
  seconds = 0;
  clearInterval(timer);
  timer = null;
  message.textContent = '';
  render();
}

function render() {
  movesEl.textContent = moves;
  timeEl.textContent = `${seconds}s`;
  pairsEl.textContent = `${matched}/8`;
  board.innerHTML = deck
    .map(
      (card) => `
        <button class="tile ${card.open ? 'open' : ''} ${card.matched ? 'matched' : ''}" data-id="${card.id}">
          ${card.open || card.matched ? card.symbol : '?'}
        </button>
      `
    )
    .join('');
}

function handlePick(id) {
  const card = deck.find((item) => item.id === id);
  if (!card || card.open || card.matched || openCards.length === 2) return;
  startTimer();
  card.open = true;
  openCards.push(card);
  if (openCards.length === 2) {
    moves += 1;
    const [first, second] = openCards;
    if (first.symbol === second.symbol) {
      first.matched = true;
      second.matched = true;
      matched += 1;
      openCards = [];
      if (matched === symbols.length) {
        clearInterval(timer);
        message.textContent = `完成：${moves} 步，${seconds} 秒。`;
      }
    } else {
      setTimeout(() => {
        first.open = false;
        second.open = false;
        openCards = [];
        render();
      }, 680);
    }
  }
  render();
}

board.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (tile) handlePick(Number(tile.dataset.id));
});

document.querySelector('#restart').addEventListener('click', reset);
reset();
