const baseInput = document.querySelector('#base-color');
const shiftInput = document.querySelector('#hue-shift');
const swatches = document.querySelector('#swatches');
const shiftLabel = document.querySelector('#shift-label');

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

function mix(hex, target, amount) {
  const a = hexToRgb(hex);
  const b = hexToRgb(target);
  return rgbToHex(
    a.r + (b.r - a.r) * amount,
    a.g + (b.g - a.g) * amount,
    a.b + (b.b - a.b) * amount
  );
}

function shiftHue(hex, deg) {
  const { r, g, b } = hexToRgb(hex);
  const angle = (deg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const nr = (0.213 + cos * 0.787 - sin * 0.213) * r + (0.715 - cos * 0.715 - sin * 0.715) * g + (0.072 - cos * 0.072 + sin * 0.928) * b;
  const ng = (0.213 - cos * 0.213 + sin * 0.143) * r + (0.715 + cos * 0.285 + sin * 0.14) * g + (0.072 - cos * 0.072 - sin * 0.283) * b;
  const nb = (0.213 - cos * 0.213 - sin * 0.787) * r + (0.715 - cos * 0.715 + sin * 0.715) * g + (0.072 + cos * 0.928 + sin * 0.072) * b;
  return rgbToHex(Math.max(0, Math.min(255, nr)), Math.max(0, Math.min(255, ng)), Math.max(0, Math.min(255, nb)));
}

function palette() {
  const shifted = shiftHue(baseInput.value, Number(shiftInput.value));
  return [
    mix(shifted, '#ffffff', 0.78),
    mix(shifted, '#ffffff', 0.52),
    shifted,
    mix(shifted, '#000000', 0.28),
    mix(shifted, '#000000', 0.48),
  ];
}

function render() {
  const colors = palette();
  const brand = colors[2];
  document.documentElement.style.setProperty('--brand', brand);
  shiftLabel.textContent = `${shiftInput.value}°`;
  swatches.innerHTML = colors
    .map(
      (color, index) => `
        <article class="swatch">
          <div class="swatch-color" style="background:${color}"></div>
          <button data-color="${color}">${index + 1} · ${color}</button>
        </article>
      `
    )
    .join('');

  document.querySelectorAll('.swatch button').forEach((button) => {
    button.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(button.dataset.color);
      button.textContent = `已复制 ${button.dataset.color}`;
    });
  });
}

document.querySelector('#randomize').addEventListener('click', () => {
  baseInput.value = rgbToHex(Math.random() * 210 + 20, Math.random() * 210 + 20, Math.random() * 210 + 20);
  shiftInput.value = Math.round(Math.random() * 80 - 40);
  render();
});

[baseInput, shiftInput].forEach((input) => input.addEventListener('input', render));
render();
