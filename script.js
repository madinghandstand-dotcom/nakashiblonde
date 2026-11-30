(() => {
  'use strict';

  const portraits = {
    first: {
      name: 'PŮVODNÍ FOTKA',
      original: { src: 'image1-1_orig_0002_Original.png' },
      hair: { src: 'image1-1_orig_0001_Vlasy.png', x: 410, y: 46 },
      beard: { src: 'image1-1_orig_0000_Vousy.png', x: 429, y: 330 }
    },
    second: {
      name: 'NOVÝ PORTRÉT',
      original: { src: 'portrait-02-original.png' },
      hair: { src: 'portrait-02-hair.png', x: 335, y: 45 },
      beard: { src: 'portrait-02-beard.png', x: 342, y: 151 }
    }
  };

  const palette = [
    { name: 'Přírodní černá', color: '#302c29', light: false },
    { name: 'Espresso', color: '#493126', light: false },
    { name: 'Čokoládová', color: '#754832', light: false },
    { name: 'Kaštanová', color: '#92583b', light: false },
    { name: 'Měděná', color: '#b86442', light: false },
    { name: 'Mahagonová', color: '#823c3d', light: false },
    { name: 'Medová blond', color: '#c49c64', light: true },
    { name: 'Písková blond', color: '#d3bf9a', light: true },
    { name: 'Stříbrná', color: '#aeb0ac', light: true },
    { name: 'Vínová', color: '#783347', light: false },
    { name: 'Švestková', color: '#684668', light: false },
    { name: 'Safírová', color: '#426d91', light: false }
  ];

  const canvas = document.getElementById('colorCanvas');
  const ctx = canvas.getContext('2d');
  const statusBox = document.getElementById('imageStatus');
  const statusDetail = document.getElementById('statusDetail');
  const paletteNode = document.getElementById('palette');
  const selectedName = document.getElementById('selectedName');
  const selectedColor = document.getElementById('selectedColor');
  const strength = document.getElementById('strength');
  const strengthValue = document.getElementById('strengthValue');
  const compareButton = document.getElementById('compareButton');
  const compareBadge = document.getElementById('compareBadge');
  const customColor = document.getElementById('customColor');
  const tabs = [...document.querySelectorAll('.area-tab')];
  const portraitButtons = [...document.querySelectorAll('.portrait-choice')];
  const portraitName = document.getElementById('portraitName');

  let loaded = {};
  let loadGeneration = 0;
  const state = {
    activeArea: 'hair',
    colors: { hair: palette[2], beard: palette[2] },
    strength: Number(strength.value),
    comparing: false
  };

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(src));
      image.src = src;
    });
  }

  function setStatusError() {
    statusBox.classList.add('is-error');
    statusBox.querySelector('strong').textContent = 'Chybí exportované vrstvy z PSD';
    statusDetail.textContent = 'Zkontrolujte, že jsou PNG vrstvy obou portrétů ve stejné složce jako index.html.';
  }

  function makeTintedLayer(area, color, amount) {
    const source = loaded[area];
    const bitmap = document.createElement('canvas');
    bitmap.width = source.image.naturalWidth;
    bitmap.height = source.image.naturalHeight;
    const layerCtx = bitmap.getContext('2d');
    layerCtx.drawImage(source.image, 0, 0);

    // The Photoshop PNG carries the precise hair/beard alpha mask. The color blend
    // replaces hue and saturation while keeping the layer's original light and texture.
    layerCtx.globalAlpha = amount;
    layerCtx.globalCompositeOperation = 'color';
    layerCtx.fillStyle = color;
    layerCtx.fillRect(0, 0, bitmap.width, bitmap.height);

    // Keep every result pixel clipped to the original transparent Photoshop layer.
    layerCtx.globalAlpha = 1;
    layerCtx.globalCompositeOperation = 'destination-in';
    layerCtx.drawImage(source.image, 0, 0);
    return bitmap;
  }

  function render() {
    if (!loaded.original) return;
    const original = loaded.original.image;
    canvas.width = original.naturalWidth;
    canvas.height = original.naturalHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(original, 0, 0);

    if (!state.comparing) {
      for (const area of ['hair', 'beard']) {
        const layer = loaded[area];
        const amount = state.strength / 100;
        const tinted = makeTintedLayer(area, state.colors[area].color, amount);
        ctx.drawImage(tinted, layer.x, layer.y);
      }
    }
    canvas.classList.add('is-ready');
    document.getElementById('canvasSize').textContent = `${canvas.width} × ${canvas.height} px`;
    compareBadge.hidden = !state.comparing;
    compareButton.setAttribute('aria-pressed', String(state.comparing));
  }

  function updateSummary() {
    for (const area of ['hair', 'beard']) {
      const label = area === 'hair' ? 'hairSummary' : 'beardSummary';
      const swatch = area === 'hair' ? 'hairSummarySwatch' : 'beardSummarySwatch';
      document.getElementById(label).textContent = state.colors[area].name;
      document.getElementById(swatch).style.backgroundColor = state.colors[area].color;
    }
  }

  function updatePaletteSelection() {
    const selected = state.colors[state.activeArea];
    selectedName.textContent = selected.name;
    selectedColor.style.backgroundColor = selected.color;
    customColor.value = selected.color;
    [...paletteNode.children].forEach((button) => {
      const isSelected = button.dataset.color.toLowerCase() === selected.color.toLowerCase();
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    });
    updateSummary();
    render();
  }

  function chooseColor(entry) {
    state.colors[state.activeArea] = entry;
    updatePaletteSelection();
  }

  for (const entry of palette) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tone';
    button.style.backgroundColor = entry.color;
    button.dataset.color = entry.color;
    button.dataset.light = String(entry.light);
    button.title = entry.name;
    button.setAttribute('aria-label', entry.name);
    button.setAttribute('aria-pressed', 'false');
    const tip = document.createElement('span');
    tip.className = 'tone-tip';
    tip.textContent = entry.name;
    button.append(tip);
    button.addEventListener('click', () => chooseColor(entry));
    paletteNode.append(button);
  }

  async function selectPortrait(id) {
    const generation = ++loadGeneration;
    const portrait = portraits[id];
    portraitButtons.forEach((button) => {
      const active = button.dataset.portrait === id;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    portraitName.textContent = portrait.name;
    statusBox.hidden = false;
    statusBox.classList.remove('is-error');
    statusBox.querySelector('strong').textContent = 'Načítám portrét';
    statusDetail.textContent = 'Chvilku strpení…';
    canvas.classList.remove('is-ready');
    try {
      const entries = await Promise.all(Object.entries(portrait).filter(([key]) => key !== 'name').map(async ([name, info]) => {
        return [name, { image: await loadImage(info.src), x: info.x || 0, y: info.y || 0 }];
      }));
      if (generation !== loadGeneration) return;
      loaded = Object.fromEntries(entries);
      statusBox.hidden = true;
      updatePaletteSelection();
      render();
    } catch (error) {
      if (generation !== loadGeneration) return;
      console.error('Photoshop layer loading failed:', error.message);
      setStatusError();
    }
  }

  portraitButtons.forEach((button) => button.addEventListener('click', () => selectPortrait(button.dataset.portrait)));

  tabs.forEach((tab) => tab.addEventListener('click', () => {
    state.activeArea = tab.dataset.area;
    tabs.forEach((item) => {
      const active = item === tab;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', String(active));
    });
    updatePaletteSelection();
  }));

  customColor.addEventListener('input', () => {
    chooseColor({ name: 'Vlastní odstín', color: customColor.value, light: false });
  });

  strength.addEventListener('input', () => {
    state.strength = Number(strength.value);
    strengthValue.textContent = `${state.strength} %`;
    const progress = (state.strength - Number(strength.min)) / (Number(strength.max) - Number(strength.min)) * 100;
    strength.style.setProperty('--range-progress', `${progress}%`);
    render();
  });

  function setComparing(value) {
    state.comparing = value;
    render();
  }
  compareButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    setComparing(true);
  });
  window.addEventListener('pointerup', () => setComparing(false));
  compareButton.addEventListener('pointerleave', () => setComparing(false));
  compareButton.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') setComparing(true);
  });
  compareButton.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') setComparing(false);
  });
  compareButton.addEventListener('blur', () => setComparing(false));

  document.getElementById('resetButton').addEventListener('click', () => {
    state.colors = { hair: palette[2], beard: palette[2] };
    state.activeArea = 'hair';
    strength.value = '82';
    strength.dispatchEvent(new Event('input'));
    tabs.forEach((tab) => {
      const active = tab.dataset.area === 'hair';
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    updatePaletteSelection();
  });

  document.getElementById('downloadButton').addEventListener('click', () => {
    if (!loaded.original) return;
    render();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'odstin-nahled.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  });

  selectPortrait('first');

  const initialProgress = (state.strength - Number(strength.min)) / (Number(strength.max) - Number(strength.min)) * 100;
  strength.style.setProperty('--range-progress', `${initialProgress}%`);
  updateSummary();
})();
