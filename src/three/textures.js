import * as THREE from 'three';

const textureCache = new Map();

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function mixRgb(a, b, t) {
  return `rgb(${Math.round(a.r + (b.r - a.r) * t)}, ${Math.round(a.g + (b.g - a.g) * t)}, ${Math.round(a.b + (b.b - a.b) * t)})`;
}

/**
 * Generates high-detail procedural albedo & bump maps for realistic artisan pastry textures.
 */
export function getPastryTextures(type, primaryHex, secondaryHex) {
  const key = `${type}|${primaryHex}|${secondaryHex}`;
  if (textureCache.has(key)) {
    return textureCache.get(key);
  }

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const baseRgb = hexToRgb(primaryHex);
  const secRgb = hexToRgb(secondaryHex);
  const rand = seededRandom(key.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 17));

  cCtx.fillStyle = primaryHex;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (type === 'sponge') {
    // Rich moist artisan cake crumb with deep irregular pores & moist dark patches
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.5 + rand() * 7.5;
      const tone = rand();

      cCtx.fillStyle =
        tone > 0.45
          ? mixRgb(baseRgb, secRgb, 0.35 + rand() * 0.65)
          : mixRgb(baseRgb, { r: 165, g: 112, b: 74 }, 0.14 * rand());
      cCtx.globalAlpha = 0.4 + rand() * 0.5;
      cCtx.beginPath();
      cCtx.ellipse(x, y, r * (0.7 + rand() * 0.8), r * (0.6 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      const shade = tone > 0.52 ? Math.floor(22 + rand() * 48) : Math.floor(145 + rand() * 95);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.globalAlpha = 0.65;
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      bCtx.fill();
    }
    // Deep moist chocolate/baked crumbs pressed against the glass
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 4.0;
      cCtx.fillStyle = mixRgb(secRgb, { r: 12, g: 5, b: 2 }, 0.55);
      cCtx.globalAlpha = 0.65;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
    }
  } else if (type === 'cookie-dough' || type === 'cookie-dough-powdered') {
    // Realistic baked New York cookie crust: warm butter-caramel mottling, organic baked fissures & golden toasted pores
    const grad = cCtx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.62);
    grad.addColorStop(0, mixRgb(baseRgb, { r: 255, g: 244, b: 224 }, 0.14));
    grad.addColorStop(0.65, primaryHex);
    grad.addColorStop(1, mixRgb(baseRgb, secRgb, 0.55));
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    // Soft multi-scale golden baked mottling patches
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 8 + rand() * 34;
      const ry = 6 + rand() * 26;
      const tone = rand();
      cCtx.fillStyle =
        tone > 0.45
          ? mixRgb(baseRgb, secRgb, 0.22 + rand() * 0.58)
          : mixRgb(baseRgb, { r: 246, g: 224, b: 186 }, 0.18 + rand() * 0.22);
      cCtx.globalAlpha = 0.26 + rand() * 0.28;
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      const bVal = tone > 0.45 ? Math.floor(72 + rand() * 48) : Math.floor(148 + rand() * 78);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.globalAlpha = 0.34;
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.85, ry * 0.85, rand() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Organic toasted bakery cracks / fissures across the domed surface
    for (let i = 0; i < 62; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      let ang = rand() * Math.PI * 2;
      const segs = 4 + Math.floor(rand() * 5);
      const width = 1.6 + rand() * 3.4;

      cCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      for (let s = 0; s < segs; s++) {
        ang += (rand() - 0.5) * 1.15;
        cx += Math.cos(ang) * (10 + rand() * 18);
        cy += Math.sin(ang) * (10 + rand() * 18);
        cCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      cCtx.strokeStyle = mixRgb(secRgb, { r: 42, g: 20, b: 8 }, 0.48);
      cCtx.lineWidth = width;
      cCtx.lineCap = 'round';
      cCtx.globalAlpha = 0.38 + rand() * 0.28;
      cCtx.stroke();

      bCtx.strokeStyle = '#1d1d1d';
      bCtx.lineWidth = width * 1.45;
      bCtx.lineCap = 'round';
      bCtx.globalAlpha = 0.65;
      bCtx.stroke();
    }

    // Fine crispy granulated sugar & baked crumb micro-grain
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 2.4;
      const bright = rand() > 0.52;
      cCtx.fillStyle = bright
        ? mixRgb(baseRgb, { r: 255, g: 245, b: 222 }, 0.32)
        : mixRgb(baseRgb, secRgb, 0.55);
      cCtx.globalAlpha = 0.32 + rand() * 0.35;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = bright ? Math.floor(175 + rand() * 75) : Math.floor(45 + rand() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.5;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Delicate powdered-sugar dusting for Red Velvet & Lemon Pie
    if (type === 'cookie-dough-powdered') {
      for (let i = 0; i < 160; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rx = 6 + rand() * 24;
        const ry = 5 + rand() * 18;
        cCtx.fillStyle = '#FCF9F3';
        cCtx.globalAlpha = 0.08 + rand() * 0.14;
        cCtx.beginPath();
        cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        cCtx.fill();
      }
      for (let i = 0; i < 1400; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 0.6 + rand() * 1.9;
        cCtx.fillStyle = '#FFFFFF';
        cCtx.globalAlpha = 0.25 + rand() * 0.45;
        cCtx.beginPath();
        cCtx.arc(x, y, r, 0, Math.PI * 2);
        cCtx.fill();
      }
    }
  } else if (type === 'maicena') {
    // Velvety pale-ivory powdery maicena shortbread cookie (NO dark sponge spots!)
    cCtx.fillStyle = primaryHex;
    cCtx.fillRect(0, 0, size, size);

    // Subtle warm vanilla/butter clouding
    for (let i = 0; i < 220; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 14 + rand() * 44;
      const ry = 10 + rand() * 34;
      cCtx.fillStyle =
        rand() > 0.48
          ? mixRgb(baseRgb, secRgb, 0.18 + rand() * 0.25)
          : mixRgb(baseRgb, { r: 255, g: 252, b: 245 }, 0.28 + rand() * 0.22);
      cCtx.globalAlpha = 0.22;
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Ultra-fine matte cornstarch powder micro-texture
    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.6;
      const light = rand() > 0.45;
      cCtx.fillStyle = light
        ? mixRgb(baseRgb, { r: 255, g: 254, b: 250 }, 0.45)
        : mixRgb(baseRgb, secRgb, 0.3);
      cCtx.globalAlpha = 0.28 + rand() * 0.24;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = light ? Math.floor(136 + rand() * 42) : Math.floor(96 + rand() * 30);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.35;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (type === 'coconut-rim') {
    // Dense shredded coconut / pistachio rim coating over rich filling
    cCtx.fillStyle = primaryHex;
    cCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 2200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 6 + rand() * 18;
      const thick = 1.6 + rand() * 3.4;
      const angle = (rand() - 0.5) * Math.PI;
      const tone = rand();

      cCtx.save();
      cCtx.translate(x, y);
      cCtx.rotate(angle);
      cCtx.fillStyle =
        tone > 0.22
          ? mixRgb(secRgb, { r: 255, g: 253, b: 248 }, 0.35 + rand() * 0.5)
          : mixRgb(baseRgb, secRgb, 0.45);
      cCtx.globalAlpha = 0.72 + rand() * 0.25;
      cCtx.beginPath();
      cCtx.ellipse(0, 0, len * 0.5, thick * 0.5, 0, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();

      const bv = Math.floor(135 + rand() * 115);
      bCtx.save();
      bCtx.translate(x, y);
      bCtx.rotate(angle);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.78;
      bCtx.beginPath();
      bCtx.ellipse(0, 0, len * 0.5, thick * 0.5, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();
    }
  } else if (type === 'marble') {
    // Rich artisan marbled vanilla & dark chocolate pound cake swirl texture
    cCtx.fillStyle = primaryHex;
    cCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      const yBase = (i / 18) * size;
      cCtx.beginPath();
      cCtx.moveTo(0, yBase);
      for (let x = 0; x <= size; x += 24) {
        const wave = Math.sin(x * 0.025 + i * 1.1) * 34 + Math.cos(x * 0.055 - i * 0.7) * 16;
        cCtx.lineTo(x, yBase + wave);
      }
      cCtx.strokeStyle = mixRgb(secRgb, { r: 34, g: 16, b: 8 }, 0.32 * rand());
      cCtx.lineWidth = 14 + rand() * 24;
      cCtx.lineCap = 'round';
      cCtx.globalAlpha = 0.75 + rand() * 0.22;
      cCtx.stroke();
    }

    // Soft cake crumb pores
    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 3.5;
      cCtx.fillStyle = rand() > 0.5 ? mixRgb(baseRgb, { r: 255, g: 242, b: 215 }, 0.2) : mixRgb(secRgb, { r: 24, g: 10, b: 4 }, 0.4);
      cCtx.globalAlpha = 0.24;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = Math.floor(85 + rand() * 90);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.45;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (type === 'kraft') {
    // Authentic fibrous natural craft paper bowl texture
    cCtx.fillStyle = primaryHex;
    cCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 18;
      const angle = (rand() - 0.5) * 0.4;
      cCtx.save();
      cCtx.translate(x, y);
      cCtx.rotate(angle);
      cCtx.fillStyle = mixRgb(baseRgb, secRgb, rand());
      cCtx.globalAlpha = 0.16 + rand() * 0.22;
      cCtx.fillRect(-len / 2, -0.7, len, 1.4);
      cCtx.restore();

      const bv = Math.floor(110 + rand() * 38);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.3;
      bCtx.fillRect(x, y, len * 0.6, 1.4);
    }
  } else if (type === 'crumble') {
    // Coarse crunchy cookie / biscuit crumble
    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 4 + rand() * 14;
      const h = 3 + rand() * 10;
      const angle = rand() * Math.PI;
      const t = rand();

      cCtx.save();
      cCtx.translate(x, y);
      cCtx.rotate(angle);
      cCtx.fillStyle = mixRgb(baseRgb, secRgb, t);
      cCtx.globalAlpha = 0.78 + rand() * 0.22;
      cCtx.fillRect(-w / 2, -h / 2, w, h);
      cCtx.restore();

      const bVal = Math.floor(45 + t * 185);
      bCtx.save();
      bCtx.translate(x, y);
      bCtx.rotate(angle);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.globalAlpha = 0.82;
      bCtx.fillRect(-w / 2, -h / 2, w, h);
      bCtx.restore();
    }
  } else if (type === 'speckled') {
    // Velvety cream swirled gently against the glass + real pistachio / Oreo specks
    for (let i = 0; i < 80; i++) {
      const y = rand() * size;
      const h = 8 + rand() * 24;
      const grad = cCtx.createLinearGradient(0, y, size, y + h);
      grad.addColorStop(0, mixRgb(baseRgb, secRgb, 0.12));
      grad.addColorStop(0.5, mixRgb(baseRgb, { r: 255, g: 248, b: 236 }, 0.1));
      grad.addColorStop(1, mixRgb(baseRgb, secRgb, 0.15));
      cCtx.fillStyle = grad;
      cCtx.globalAlpha = 0.28;
      cCtx.fillRect(0, y, size, h);
    }

    for (let i = 0; i < 720; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 4.5;
      cCtx.fillStyle = mixRgb(secRgb, baseRgb, rand() * 0.35);
      cCtx.globalAlpha = 0.72 + rand() * 0.25;
      cCtx.beginPath();
      cCtx.ellipse(x, y, r * 1.3, r * 0.72, rand() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = '#c8c8c8';
      bCtx.globalAlpha = 0.55;
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // Rich silky mousse / truffle cream with subtle organic streaks pressed against cup wall
    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 28 + rand() * 95;
      const ry = 8 + rand() * 26;
      cCtx.fillStyle = rand() > 0.5 ? mixRgb(baseRgb, secRgb, 0.24) : mixRgb(baseRgb, { r: 255, g: 245, b: 232 }, 0.12);
      cCtx.globalAlpha = 0.24;
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
      cCtx.fill();

      const bVal = Math.floor(114 + rand() * 28);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.globalAlpha = 0.35;
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(2, 1);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);

  const pair = { map, bumpMap };
  textureCache.set(key, pair);
  return pair;
}

/**
 * Loads the official Giby's Cakes logo with the authentic white die-cut circular margin
 * seen on the real PET cups.
 */
export function createLogoStickerTexture(url = '/images/logo.jpeg') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = '#FDFBF7';
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, size, size);

    // Crisp white paper die-cut margin around the official circular emblem
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.482, 0, Math.PI * 2);
    ctx.fillStyle = '#FDFBF7';
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.422, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const inset = size * 0.056;
    ctx.drawImage(img, inset, inset, size - inset * 2, size - inset * 2);
    ctx.restore();

    // Subtle paper edge shadow
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.482, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(74, 43, 22, 0.14)';
    ctx.stroke();

    texture.needsUpdate = true;
  };
  img.src = url;

  return texture;
}

/**
 * Soft warm radial contact shadow beneath the cup.
 */
export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(55, 30, 14, 0.34)');
  grad.addColorStop(0.42, 'rgba(74, 43, 22, 0.15)');
  grad.addColorStop(0.75, 'rgba(155, 106, 67, 0.04)');
  grad.addColorStop(1, 'rgba(74, 43, 22, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft circular bokeh particle texture (eliminates blocky square points).
 */
export function createSoftParticleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
