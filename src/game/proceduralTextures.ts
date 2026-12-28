import * as THREE from 'three';
import type { ProductSku } from './worldLayout';

export interface TextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for repeatable procedural textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createFloorTileTextures(anisotropy: number): TextureSet {
  const size = 512;
  const [cMap, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);
  const rand = mulberry32(4211);

  // Deep realistic grout base
  ctx.fillStyle = '#6c6860';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#262626';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);

  const tiles = 2;
  const tileSize = size / tiles;
  const grout = 6;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * tileSize + grout;
      const y = ty * tileSize + grout;
      const w = tileSize - grout * 2;
      const h = tileSize - grout * 2;

      const shade = 178 + Math.floor((rand() - 0.5) * 16);
      const r = shade;
      const g = shade - 3;
      const b = shade - 8;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, w, h);

      // Realistic terrazzo aggregate speckles
      for (let i = 0; i < 650; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h;
        const sr = 0.8 + rand() * 3.2;
        const pick = rand();
        if (pick < 0.45) {
          ctx.fillStyle = `rgba(110,106,98,${0.26 + rand() * 0.28})`;
        } else if (pick < 0.78) {
          ctx.fillStyle = `rgba(222,218,210,${0.28 + rand() * 0.28})`;
        } else {
          ctx.fillStyle = `rgba(74,72,68,${0.2 + rand() * 0.22})`;
        }
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft stone marbling sheen inside tile
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
      grad.addColorStop(1, 'rgba(255,255,255,0.06)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle inner bevel along grout edge
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Bump: flat elevated tile face
      bCtx.fillStyle = '#e0e0e0';
      bCtx.fillRect(x, y, w, h);

      // Roughness: polished porcelain contrast against matte grout
      const roughBase = 36 + Math.floor(rand() * 14);
      rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      rCtx.fillRect(x, y, w, h);
      for (let i = 0; i < 90; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h;
        const rw = 10 + rand() * 44;
        const rh = 1 + rand() * 2.5;
        rCtx.save();
        rCtx.translate(sx, sy);
        rCtx.rotate(rand() * Math.PI);
        rCtx.fillStyle = `rgba(115,115,115,${0.12 + rand() * 0.14})`;
        rCtx.fillRect(-rw / 2, -rh / 2, rw, rh);
        rCtx.restore();
      }
    }
  }

  return {
    map: finalizeTexture(cMap, true, anisotropy, 16, 13),
    bumpMap: finalizeTexture(cBump, false, anisotropy, 16, 13),
    roughnessMap: finalizeTexture(cRough, false, anisotropy, 16, 13),
  };
}

export function createOakWoodTextures(anisotropy: number): TextureSet {
  const [cMap, ctx] = makeCanvas(512, 512);
  const [cBump, bCtx] = makeCanvas(512, 512);
  const rand = mulberry32(9917);

  ctx.fillStyle = '#9e7348';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    const tone = Math.floor((rand() - 0.5) * 28);
    ctx.fillStyle = `rgb(${156 + tone},${114 + Math.floor(tone * 0.7)},${72 + Math.floor(tone * 0.5)})`;
    ctx.fillRect(x, 0, pw - 2, 512);

    // Grain fibers
    for (let g = 0; g < 65; g++) {
      const gx = x + rand() * (pw - 3);
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(84,54,28,0.16)' : 'rgba(220,185,140,0.12)';
      ctx.lineWidth = 1 + rand() * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + (rand() - 0.5) * 8,
        170,
        gx + (rand() - 0.5) * 8,
        340,
        gx,
        512
      );
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(165,165,165,0.22)';
      bCtx.lineWidth = 1;
      bCtx.beginPath();
      bCtx.moveTo(gx, 0);
      bCtx.lineTo(gx, 512);
      bCtx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#4a321c';
    ctx.fillRect(x + pw - 2, 0, 2, 512);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(x + pw - 2, 0, 2, 512);
  }

  return {
    map: finalizeTexture(cMap, true, anisotropy, 2, 2),
    bumpMap: finalizeTexture(cBump, false, anisotropy, 2, 2),
  };
}

export function createWallPlasterTextures(anisotropy: number): TextureSet {
  const [cMap, ctx] = makeCanvas(256, 256);
  const [cBump, bCtx] = makeCanvas(256, 256);
  const rand = mulberry32(3105);

  ctx.fillStyle = '#ebe8e0';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 225 + Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.25)`;
    ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 4);

    const bv = 128 + Math.floor((rand() - 0.5) * 44);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(cMap, true, anisotropy, 6, 2),
    bumpMap: finalizeTexture(cBump, false, anisotropy, 6, 2),
  };
}

export function createCeramicWallTileTexture(anisotropy: number): TextureSet {
  const [cMap, ctx] = makeCanvas(512, 512);
  const [cBump, bCtx] = makeCanvas(512, 512);

  ctx.fillStyle = '#cfc9be';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const rw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? rw / 2 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * rw + offset + 3;
      const y = r * rh + 3;
      ctx.fillStyle = r % 3 === 0 ? '#f1efe9' : '#e8e5dc';
      ctx.fillRect(x, y, rw - 6, rh - 6);
      bCtx.fillStyle = '#e0e0e0';
      bCtx.fillRect(x, y, rw - 6, rh - 6);
    }
  }

  return {
    map: finalizeTexture(cMap, true, anisotropy, 6, 2),
    bumpMap: finalizeTexture(cBump, false, anisotropy, 6, 2),
  };
}

export function createAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(7731);
  ctx.fillStyle = '#383b40';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 42 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return finalizeTexture(canvas, true, anisotropy, 12, 6);
}

export function createConveyorTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1f2226';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#2b2f35';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = '#15181c';
    ctx.fillRect(0, y + 5, 256, 2);
  }
  // Center white directional arrows
  ctx.strokeStyle = 'rgba(220,225,232,0.16)';
  ctx.lineWidth = 4;
  for (let y = 32; y < 256; y += 128) {
    ctx.beginPath();
    ctx.moveTo(100, y + 20);
    ctx.lineTo(128, y);
    ctx.lineTo(156, y + 20);
    ctx.stroke();
  }
  return finalizeTexture(canvas, true, anisotropy, 1, 3);
}

export function createShelfPriceStripTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 64);
  ctx.fillStyle = '#2c333a';
  ctx.fillRect(0, 0, 1024, 64);

  const prices = ['$2.29', '$4.49', '$3.99', '$5.49', '$1.79', '$8.99', '$4.79', '$2.89'];
  const slotW = 1024 / prices.length;
  for (let i = 0; i < prices.length; i++) {
    const x = i * slotW + 8;
    const isSale = i % 3 === 1;
    ctx.fillStyle = isSale ? '#f7d84b' : '#f8f6f0';
    ctx.fillRect(x, 8, slotW - 18, 48);
    ctx.fillStyle = isSale ? '#b3281d' : '#1b242c';
    ctx.fillRect(x, 8, slotW - 18, 12);

    ctx.fillStyle = '#161a1d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(prices[i], x + 10, 47);

    // Mini barcode stripes
    ctx.fillStyle = '#333';
    for (let b = 0; b < 8; b++) {
      ctx.fillRect(x + slotW - 42 + b * 2.5, 28, b % 2 === 0 ? 1.5 : 1, 20);
    }
  }
  return finalizeTexture(canvas, true, anisotropy, 3, 1);
}

export function createAisleSignTexture(
  number: string,
  title: string,
  subtitle: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  // Deep forest supermarket brand green & cream
  ctx.fillStyle = '#183b2e';
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle brass accent bar at bottom
  ctx.fillStyle = '#d4a652';
  ctx.fillRect(0, 240, 1024, 16);

  // Number box
  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(28, 28, 180, 184);
  ctx.fillStyle = '#183b2e';
  ctx.font = 'bold 136px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number, 118, 128);

  // Label copy
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7f4eb';
  ctx.font = 'bold 64px Outfit, system-ui, sans-serif';
  ctx.fillText(title, 246, 106);

  ctx.fillStyle = '#cfe0d6';
  ctx.font = '500 30px Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(subtitle, 246, 168);

  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

export function createDepartmentBannerTexture(
  title: string,
  bgHex: string,
  accentHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 192);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 174, 1024, 18);

  ctx.fillStyle = '#f6f3ec';
  ctx.font = 'bold 74px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 92);

  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

export function createStorefrontLogoTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 192);
  ctx.fillStyle = '#183b2e';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = '#f5f1e6';
  ctx.font = '700 84px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRESHLINE MARKET', 512, 90);

  ctx.fillStyle = '#d4a652';
  ctx.fillRect(312, 142, 400, 5);
  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

export function createLaneSignTexture(number: string, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#17382b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d4a652';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = '#dce8df';
  ctx.font = '600 32px Plus Jakarta Sans, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANE', 128, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 120px Outfit, system-ui, sans-serif';
  ctx.fillText(number, 128, 178);

  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

export function createPosScreenTexture(
  items: Array<{ name: string; price: number }>,
  total: number,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);
  drawPosScreenCanvas(ctx, items, total);
  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

export function drawPosScreenCanvas(
  ctx: CanvasRenderingContext2D,
  items: Array<{ name: string; price: number }>,
  total: number
): void {
  ctx.fillStyle = '#141c21';
  ctx.fillRect(0, 0, 512, 384);

  // Header bar
  ctx.fillStyle = '#1b5740';
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#f5f2ea';
  ctx.font = 'bold 24px Outfit, system-ui, sans-serif';
  ctx.fillText('FRESHLINE POS', 20, 35);
  ctx.textAlign = 'right';
  ctx.font = '600 18px JetBrains Mono, monospace';
  ctx.fillText('READY', 492, 34);
  ctx.textAlign = 'left';

  // Recent items
  const shown = items.slice(-6);
  if (shown.length === 0) {
    ctx.fillStyle = '#8b99a3';
    ctx.font = '500 20px Plus Jakarta Sans, system-ui, sans-serif';
    ctx.fillText('Scan items to begin checkout', 24, 150);
  } else {
    ctx.font = '500 20px Plus Jakarta Sans, system-ui, sans-serif';
    shown.forEach((it, idx) => {
      const y = 94 + idx * 34;
      ctx.fillStyle = idx === shown.length - 1 ? '#ffffff' : '#c6d0d6';
      ctx.fillText(it.name.slice(0, 26), 24, y);
      ctx.textAlign = 'right';
      ctx.font = '600 20px JetBrains Mono, monospace';
      ctx.fillText(`$${it.price.toFixed(2)}`, 488, y);
      ctx.textAlign = 'left';
      ctx.font = '500 20px Plus Jakarta Sans, system-ui, sans-serif';
    });
  }

  // Footer total bar
  ctx.fillStyle = '#202b32';
  ctx.fillRect(0, 304, 512, 80);
  ctx.fillStyle = '#9bb0a7';
  ctx.font = '600 20px Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText('TOTAL DUE', 24, 352);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e7c976';
  ctx.font = 'bold 38px JetBrains Mono, monospace';
  ctx.fillText(`$${total.toFixed(2)}`, 488, 356);
  ctx.textAlign = 'left';
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates crisp, realistic retail packaging artwork for each grocery SKU.
 */
export function createProductLabelTexture(sku: ProductSku, anisotropy: number): THREE.CanvasTexture {
  const isCyl = sku.shape === 'can' || sku.shape === 'bottle' || sku.shape === 'jar' || sku.shape === 'icecream';
  const [canvas, ctx] = makeCanvas(isCyl ? 512 : 384, 512);
  const w = canvas.width;
  const h = canvas.height;

  // Base background
  ctx.fillStyle = sku.primaryColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical lighting gradient to look like printed stock
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
  bgGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
  bgGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Editorial graphic band
  if (sku.shape === 'can' || sku.shape === 'jar' || sku.shape === 'icecream') {
    ctx.fillStyle = sku.secondaryColor;
    ctx.fillRect(0, 110, w, 260);
    ctx.fillStyle = sku.accentColor;
    ctx.fillRect(0, 102, w, 12);
    ctx.fillRect(0, 368, w, 12);

    // Center emblem circle
    ctx.fillStyle = sku.primaryColor;
    ctx.beginPath();
    ctx.arc(w / 2, 240, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sku.accentColor;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px Outfit, system-ui, sans-serif';
    ctx.fillText(sku.brand.toUpperCase(), w / 2, 226);
    ctx.font = '600 22px Plus Jakarta Sans, system-ui, sans-serif';
    const shortName = sku.name.split(' ').slice(0, 2).join(' ');
    ctx.fillText(shortName, w / 2, 262);
    ctx.font = '500 18px JetBrains Mono, monospace';
    ctx.fillText(sku.size, w / 2, 294);
  } else if (sku.shape === 'chipbag') {
    // Diagonal burst graphic
    ctx.fillStyle = sku.accentColor;
    ctx.beginPath();
    ctx.arc(w / 2, 285, 130, 0, Math.PI * 2);
    ctx.fill();

    // Inner graphic bowl silhouette
    ctx.fillStyle = sku.secondaryColor;
    ctx.fillRect(36, 56, w - 72, 110);
    ctx.fillStyle = sku.primaryColor;
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px Outfit, system-ui, sans-serif';
    ctx.fillText(sku.brand, w / 2, 125);

    ctx.fillStyle = '#1d1e20';
    ctx.font = 'bold 34px Outfit, system-ui, sans-serif';
    const lines = sku.name.split(' ');
    ctx.fillText(lines.slice(0, 2).join(' '), w / 2, 275);
    if (lines.length > 2) {
      ctx.font = '600 28px Plus Jakarta Sans, system-ui, sans-serif';
      ctx.fillText(lines.slice(2).join(' '), w / 2, 316);
    }

    // Bottom crisp strip
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 444, w, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 22px JetBrains Mono, monospace';
    ctx.fillText(`NET WT ${sku.size}`, w / 2, 486);
  } else if (sku.shape === 'box_tall' || sku.shape === 'box_wide' || sku.shape === 'pizza' || sku.shape === 'coffee') {
    // Upper brand header
    ctx.fillStyle = sku.secondaryColor;
    ctx.fillRect(24, 28, w - 48, 120);
    ctx.fillStyle = sku.primaryColor;
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px Outfit, system-ui, sans-serif';
    ctx.fillText(sku.brand, w / 2, 102);

    // Product title
    const titleContrast = isLightColor(sku.primaryColor) ? '#182026' : '#f8f6f0';
    ctx.fillStyle = titleContrast;
    ctx.font = 'bold 36px Outfit, system-ui, sans-serif';
    const words = sku.name.split(' ');
    ctx.fillText(words.slice(0, 2).join(' '), w / 2, 206);
    if (words.length > 2) {
      ctx.font = '600 28px Plus Jakarta Sans, system-ui, sans-serif';
      ctx.fillText(words.slice(2).join(' '), w / 2, 246);
    }

    // Stylized product bowl / graphic illustration on box
    ctx.fillStyle = sku.accentColor;
    ctx.beginPath();
    ctx.arc(w / 2, 360, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sku.secondaryColor;
    ctx.beginPath();
    ctx.arc(w / 2, 360, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sku.primaryColor;
    ctx.beginPath();
    ctx.arc(w / 2, 360, 28, 0, Math.PI * 2);
    ctx.fill();

    // Size & mini barcode footer
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(24, h - 54, w - 48, 34);
    ctx.fillStyle = '#18181b';
    ctx.font = '600 18px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(sku.size, 36, h - 31);
    for (let b = 0; b < 14; b++) {
      ctx.fillRect(w - 94 + b * 4, h - 46, b % 3 === 0 ? 2.5 : 1.5, 18);
    }
  } else {
    // Cartons, jugs, bottles, detergent
    ctx.fillStyle = sku.secondaryColor;
    ctx.fillRect(20, 74, w - 40, 210);
    ctx.fillStyle = sku.accentColor;
    ctx.fillRect(20, 284, w - 40, 18);

    const textColor = isLightColor(sku.secondaryColor) ? '#182026' : '#ffffff';
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px Outfit, system-ui, sans-serif';
    ctx.fillText(sku.brand, w / 2, 148);
    ctx.font = '600 32px Plus Jakarta Sans, system-ui, sans-serif';
    const words = sku.name.split(' ');
    ctx.fillText(words.slice(0, 2).join(' '), w / 2, 206);
    if (words.length > 2) {
      ctx.font = '500 24px Plus Jakarta Sans, system-ui, sans-serif';
      ctx.fillText(words.slice(2).join(' '), w / 2, 246);
    }

    const baseContrast = isLightColor(sku.primaryColor) ? '#1c2429' : '#f5f2eb';
    ctx.fillStyle = baseContrast;
    ctx.font = '600 28px JetBrains Mono, monospace';
    ctx.fillText(sku.size, w / 2, 368);

    // Nutrition label hint block at lower corner
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(w - 110, 410, 82, 76);
    ctx.fillStyle = '#222';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(w - 102, 420 + i * 10, 66, 3);
    }
  }

  return finalizeTexture(canvas, true, anisotropy, 1, 1, false);
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}
