let tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
let moves = 0;
const board = document.querySelector('#board');
const movesEl = document.querySelector('#moves');
const statusEl = document.querySelector('#status');

function emptyIndex() {
  return tiles.indexOf(0);
}

function neighbors(index) {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return [
    row > 0 ? index - 3 : null,
    row < 2 ? index + 3 : null,
    col > 0 ? index - 1 : null,
    col < 2 ? index + 1 : null,
  ].filter((value) => value !== null);
}

function isSolved() {
  return tiles.every((tile, index) => tile === [1, 2, 3, 4, 5, 6, 7, 8, 0][index]);
}

function render() {
  const empty = emptyIndex();
  const movable = neighbors(empty);
  movesEl.textContent = moves;
  statusEl.textContent = isSolved() ? '完成' : '进行中';
  board.innerHTML = tiles
    .map(
      (tile, index) => `
        <button class="tile ${tile === 0 ? 'empty' : ''} ${movable.includes(index) ? 'movable' : ''}" data-index="${index}">
          ${tile || ''}
        </button>
      `
    )
    .join('');
}

function move(index) {
  const empty = emptyIndex();
  if (!neighbors(empty).includes(index) || isSolved()) return;
  [tiles[index], tiles[empty]] = [tiles[empty], tiles[index]];
  moves += 1;
  render();
}

function shuffle() {
  tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  moves = 0;
  for (let i = 0; i < 90; i += 1) {
    const options = neighbors(emptyIndex());
    const pick = options[Math.floor(Math.random() * options.length)];
    [tiles[pick], tiles[emptyIndex()]] = [tiles[emptyIndex()], tiles[pick]];
  }
  render();
}

board.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (tile) move(Number(tile.dataset.index));
});

document.querySelector('#shuffle').addEventListener('click', shuffle);
shuffle();
