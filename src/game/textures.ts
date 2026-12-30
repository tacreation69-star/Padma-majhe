import * as THREE from 'three';

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

function configureColor(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function configureLinear(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  // Data maps (normal, roughness, ao) MUST stay in linear NoColorSpace
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tangent-space normal map from a grayscale height array [0..1]
 * using central-difference Sobel gradients.
 */
function buildNormalFromHeight(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y - 1);
      const hU = sample(x, y + 1);

      let nx = (hL - hR) * strength;
      let ny = (hD - hU) * strength;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Procedural Asphalt PBR Set with mineral grain, subtle cracks,
 * height-derived normal map, and glossy damp patches in roughness map.
 */
export function createAsphaltPBR(maxAniso: number, repeatX = 12, repeatY = 12): PBRMapSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;
  const aoImg = aoCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const idx = i * 4;
      const grain = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const n1 = grain - Math.floor(grain);
      const puddleNoise =
        Math.sin(x * 0.045) * Math.cos(y * 0.04) * 0.5 +
        Math.sin((x + y) * 0.03) * 0.5;
      const damp = Math.max(0, puddleNoise - 0.35);

      const h = n1 * 0.72 + (1 - damp) * 0.28;
      height[i] = h;

      // Darken asphalt slightly where damp
      const base = (54 + n1 * 22) * (1 - damp * 0.32);
      aImg.data[idx] = Math.round(base);
      aImg.data[idx + 1] = Math.round(base + 2);
      aImg.data[idx + 2] = Math.round(base + 6);
      aImg.data[idx + 3] = 255;

      // Low roughness (~0.18) on damp reflective streaks, matte (~0.88) on dry tarmac
      const rVal = Math.round(Math.max(46, Math.min(238, 224 - damp * 175 + (n1 - 0.5) * 20)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.round(215 + h * 40);
      aoImg.data[idx] = aoVal;
      aoImg.data[idx + 1] = aoVal;
      aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const normalC = buildNormalFromHeight(height, size, 2.2);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, repeatX, repeatY),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, repeatX, repeatY),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, repeatX, repeatY),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, repeatX, repeatY),
  };
}

/**
 * Procedural Bangladeshi Red-Brick & Concrete Sidewalk Paver (ফুটপাত) PBR Set.
 */
export function createSidewalkPBR(maxAniso: number, repeatX = 8, repeatY = 8): PBRMapSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;

  // Mortar base
  aCtx.fillStyle = '#4f4a43';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#9a9a9a';
  aoCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const bw = size / cols;
  const bh = size / rows;
  const mortar = 2;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offset;
      const by = row * bh;
      const isTerracotta = (row + col) % 3 === 0;
      const shade = ((row * 31 + col * 17) & 15) - 7;

      if (isTerracotta) {
        aCtx.fillStyle = `rgb(${152 + shade}, ${94 + shade}, ${74 + shade})`;
      } else {
        aCtx.fillStyle = `rgb(${164 + shade}, ${156 + shade}, ${144 + shade})`;
      }
      aCtx.fillRect(bx + mortar, by + mortar, bw - mortar * 2, bh - mortar * 2);

      rCtx.fillStyle = isTerracotta ? '#c4c4c4' : '#d2d2d2';
      rCtx.fillRect(bx + mortar, by + mortar, bw - mortar * 2, bh - mortar * 2);

      aoCtx.fillStyle = '#f0f0f0';
      aoCtx.fillRect(bx + mortar + 1, by + mortar + 1, bw - mortar * 2 - 2, bh - mortar * 2 - 2);
    }
  }

  const aData = aCtx.getImageData(0, 0, size, size).data;
  const aoData = aoCtx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    height[i] = (aoData[i * 4] / 255) * 0.85 + (aData[i * 4] / 255) * 0.15;
  }

  const normalC = buildNormalFromHeight(height, size, 3.6);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, repeatX, repeatY),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, repeatX, repeatY),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, repeatX, repeatY),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, repeatX, repeatY),
  };
}

export type FacadeStyle = 'plaza' | 'glass_tower' | 'terracotta' | 'cream_flats';

/**
 * Multi-story Bangladeshi building facade PBR set with windows, balconies,
 * glossy glass in roughnessMap, embossed frames in normalMap, and floor-seam AO!
 */
export function createFacadePBR(style: FacadeStyle, maxAniso: number): PBRMapSet & { emissiveMap: THREE.CanvasTexture } {
  const size = 512;
  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;

  const emissiveC = document.createElement('canvas');
  emissiveC.width = size;
  emissiveC.height = size;
  const eCtx = emissiveC.getContext('2d')!;

  const wallPalette: Record<FacadeStyle, string> = {
    plaza: '#d8cfc0',
    glass_tower: '#4f687a',
    terracotta: '#ba7352',
    cream_flats: '#e0d6c2',
  };

  aCtx.fillStyle = wallPalette[style];
  aCtx.fillRect(0, 0, size, size);

  // Subtle vertical plaster/weathering streaks for authentic humid Bangladesh feel
  for (let x = 0; x < size; x += 6) {
    const a = 0.03 + Math.random() * 0.06;
    aCtx.fillStyle = `rgba(38, 34, 28, ${a})`;
    aCtx.fillRect(x, 0, 3 + Math.random() * 4, size);
  }

  rCtx.fillStyle = style === 'glass_tower' ? '#363636' : '#dadada';
  rCtx.fillRect(0, 0, size, size);

  aoCtx.fillStyle = '#ffffff';
  aoCtx.fillRect(0, 0, size, size);

  // Ground-contact Ambient Occlusion gradient at bottom of facade
  const baseAo = aoCtx.createLinearGradient(0, size - 90, 0, size);
  baseAo.addColorStop(0, 'rgba(255,255,255,0)');
  baseAo.addColorStop(1, 'rgba(65,65,65,0.95)');
  aoCtx.fillStyle = baseAo;
  aoCtx.fillRect(0, size - 90, size, 90);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const height = new Float32Array(size * size);
  height.fill(0.75);

  const floors = 6;
  const cols = style === 'glass_tower' ? 6 : 4;
  const fh = size / floors;
  const cw = size / cols;

  for (let f = 0; f < floors; f++) {
    const fy = f * fh;

    // Horizontal concrete slab ledge & AO seam underneath
    aCtx.fillStyle = style === 'glass_tower' ? '#2c3d4a' : '#8c8377';
    aCtx.fillRect(0, fy, size, 8);
    aoCtx.fillStyle = '#a6a6a6';
    aoCtx.fillRect(0, fy + 6, size, 12);

    // Ground floor shop shutters for realism
    if (f === floors - 1) {
      for (let c = 0; c < cols; c++) {
        const sx = c * cw + 10;
        const sw = cw - 20;
        aCtx.fillStyle = c % 2 === 0 ? '#2b4d54' : '#633f2b';
        aCtx.fillRect(sx, fy + 18, sw, fh - 18);
        eCtx.fillStyle = '#ffd280';
        eCtx.fillRect(sx + 6, fy + 24, sw - 12, fh - 38);
      }
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const wx = c * cw + (style === 'glass_tower' ? 6 : 16);
      const wy = fy + 16;
      const ww = cw - (style === 'glass_tower' ? 12 : 32);
      const wh = fh - 26;

      // Recessed dark window pane reflecting golden sky
      const litSeed = Math.sin((f + 1) * 19.1 + (c + 1) * 43.7);
      const isWarmLit = litSeed > 0.25;
      aCtx.fillStyle = style === 'glass_tower' ? '#1c3b52' : '#243440';
      aCtx.fillRect(wx, wy, ww, wh);

      // Glossy reflection inside window panes in roughnessMap (low = mirror-like)
      rCtx.fillStyle = '#181818';
      rCtx.fillRect(wx, wy, ww, wh);

      // Window frame crossbars
      aCtx.strokeStyle = style === 'glass_tower' ? '#708a9c' : '#d2c9b8';
      aCtx.lineWidth = 3;
      aCtx.strokeRect(wx, wy, ww, wh);

      // AO shadow around recessed window frame
      aoCtx.strokeStyle = '#606060';
      aoCtx.lineWidth = 5;
      aoCtx.strokeRect(wx - 2, wy - 2, ww + 4, wh + 4);

      // Recessed height for normal map
      for (let py = Math.max(0, Math.floor(wy)); py < Math.min(size, Math.floor(wy + wh)); py++) {
        for (let px = Math.max(0, Math.floor(wx)); px < Math.min(size, Math.floor(wx + ww)); px++) {
          height[py * size + px] = 0.2;
        }
      }

      // Warm interior window glow (visible in golden hour bloom & night!)
      if (isWarmLit) {
        eCtx.fillStyle = litSeed > 0.65 ? '#ffcf7a' : '#ffad5c';
        eCtx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
      }

      // Occasional concrete AC unit box beside window
      if (style !== 'glass_tower' && (f + c) % 3 === 0) {
        aCtx.fillStyle = '#c4beb2';
        aCtx.fillRect(wx + ww - 20, wy + wh - 12, 18, 12);
      }
    }
  }

  const normalC = buildNormalFromHeight(height, size, 3.2);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, 1, 1),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 1, 1),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, 1, 1),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, 1, 1),
    emissiveMap: configureColor(new THREE.CanvasTexture(emissiveC), maxAniso, 1, 1),
  };
}

/**
 * Multi-octave scrolling river water normal map for golden-hour specular reflections.
 */
export function createWaterNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      height[y * size + x] =
        0.4 * Math.sin(u * 4 + v * 2) +
        0.3 * Math.cos(u * 3 - v * 5) +
        0.2 * Math.sin(u * 7 + v * 6) +
        0.1 * Math.cos(u * 11 - v * 9);
    }
  }
  const normalC = buildNormalFromHeight(height, size, 2.4);
  return configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 4, 10);
}

/**
 * Smooth radial contact shadow texture for ambient-occlusion grounding beneath actors & vehicles.
 */
export function createContactShadowTex(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(12, 10, 8, 0.62)');
  grad.addColorStop(0.55, 'rgba(12, 10, 8, 0.25)');
  grad.addColorStop(1, 'rgba(12, 10, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp Bengali painted shop signboard texture.
 */
export function createSignboardTexture(
  label: string,
  bgColor: string,
  textColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = textColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = textColor;
  ctx.font = '700 52px "Hind Siliguri", "Baloo Da 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, c.width / 2, c.height / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Procedural furrowed tree bark PBR set (banyan/neem/rain tree bark)
 * with vertical ridges, knots, subtle moss flecks, normal map, and high roughness.
 */
export function createBarkPBR(maxAniso: number): PBRMapSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;
  const aoImg = aoCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const idx = i * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;

      const furrow1 = Math.sin(u * 12 + Math.sin(v * 3) * 1.4) * 0.5 + 0.5;
      const furrow2 = Math.sin(u * 27 - Math.cos(v * 6) * 0.9) * 0.5 + 0.5;
      const fine = Math.sin(x * 13.7 + y * 41.3) * 43758.5453;
      const n = fine - Math.floor(fine);

      const h = furrow1 * 0.55 + furrow2 * 0.3 + n * 0.15;
      height[i] = h;

      // Subtle green moss patches in crevices near lower bark
      const mossMask = Math.max(0, (1 - h) * Math.sin(u * 4 + v * 2) * 0.65);

      const r = 68 + h * 46 - mossMask * 16;
      const g = 52 + h * 34 + mossMask * 24;
      const b = 38 + h * 22 - mossMask * 6;

      aImg.data[idx] = Math.round(Math.max(20, Math.min(255, r)));
      aImg.data[idx + 1] = Math.round(Math.max(20, Math.min(255, g)));
      aImg.data[idx + 2] = Math.round(Math.max(15, Math.min(255, b)));
      aImg.data[idx + 3] = 255;

      const rVal = Math.round(215 + (1 - h) * 34);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.round(135 + h * 115);
      aoImg.data[idx] = aoVal;
      aoImg.data[idx + 1] = aoVal;
      aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const normalC = buildNormalFromHeight(height, size, 4.2);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, 2, 2),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 2, 2),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, 2, 2),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, 2, 2),
  };
}

/**
 * Procedural dense leafy foliage PBR set for tree canopy volumes
 * with individual painted leaves, vein micro-contrast, height normal map, and AO pockets.
 */
export function createFoliagePBR(maxAniso: number): PBRMapSet {
  const size = 256;
  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;

  // Deep inner leaf shadow base
  aCtx.fillStyle = '#18381d';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#707070';
  aoCtx.fillRect(0, 0, size, size);

  const palette = ['#255928', '#306e2e', '#3c8236', '#4a963d', '#5aa644', '#69ad47'];
  // Deterministic PRNG for clean repeatable foliage texture
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const lx = rand() * size;
    const ly = rand() * size;
    const rx = 5 + rand() * 8;
    const ry = 10 + rand() * 14;
    const rot = rand() * Math.PI * 2;
    const color = palette[Math.floor(rand() * palette.length)];
    const bright = 0.55 + rand() * 0.45;

    // Wrap leaves seamlessly across texture borders
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = lx + ox;
        const py = ly + oy;
        if (px < -24 || px > size + 24 || py < -24 || py > size + 24) continue;

        aCtx.save();
        aCtx.translate(px, py);
        aCtx.rotate(rot);
        aCtx.fillStyle = color;
        aCtx.beginPath();
        aCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.strokeStyle = 'rgba(20, 48, 18, 0.35)';
        aCtx.lineWidth = 1;
        aCtx.beginPath();
        aCtx.moveTo(0, -ry * 0.8);
        aCtx.lineTo(0, ry * 0.8);
        aCtx.stroke();
        aCtx.restore();

        rCtx.save();
        rCtx.translate(px, py);
        rCtx.rotate(rot);
        const rv = Math.round(115 + (1 - bright) * 95);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.beginPath();
        rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        rCtx.fill();
        rCtx.restore();

        aoCtx.save();
        aoCtx.translate(px, py);
        aoCtx.rotate(rot);
        const av = Math.round(120 + bright * 130);
        aoCtx.fillStyle = `rgb(${av},${av},${av})`;
        aoCtx.beginPath();
        aoCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        aoCtx.fill();
        aoCtx.restore();
      }
    }
  }

  const aoData = aoCtx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    height[i] = aoData[i * 4] / 255;
  }
  const normalC = buildNormalFromHeight(height, size, 3.8);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, 2, 2),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 2, 2),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, 2, 2),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, 2, 2),
  };
}

/**
 * Alpha-cutout botanical leaf cluster card texture for crisp organic tree silhouettes.
 */
export function createLeafClusterCardTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 4099;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Thin central twig stems
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.88);
  ctx.lineTo(size * 0.5, size * 0.25);
  ctx.moveTo(size * 0.5, size * 0.65);
  ctx.lineTo(size * 0.22, size * 0.42);
  ctx.moveTo(size * 0.5, size * 0.62);
  ctx.lineTo(size * 0.78, size * 0.38);
  ctx.stroke();

  const colors = ['#245727', '#2f6d2d', '#3b8234', '#4d973e', '#61ab45', '#78b84c'];
  for (let i = 0; i < 68; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.7) * size * 0.36;
    const lx = size * 0.5 + Math.cos(angle) * rad;
    const ly = size * 0.48 + Math.sin(angle) * rad * 0.88;
    const w = 14 + rand() * 14;
    const h = 24 + rand() * 20;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle + (rand() - 0.5) * 0.9);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.quadraticCurveTo(w * 0.75, 0, 0, h * 0.5);
    ctx.quadraticCurveTo(-w * 0.75, 0, 0, -h * 0.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(205, 232, 130, 0.32)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.42);
    ctx.lineTo(0, h * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Procedural weathered dark teak wood-plank PBR set for traditional Bangladeshi boats.
 */
export function createWoodPlankPBR(maxAniso: number): PBRMapSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;
  const aoImg = aoCtx.createImageData(size, size);

  const plankH = 32;
  for (let y = 0; y < size; y++) {
    const plankIdx = Math.floor(y / plankH);
    const py = y % plankH;
    const isSeam = py < 2 || py > plankH - 2;
    const plankTone = ((plankIdx * 19) % 15) - 7;

    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const idx = i * 4;
      const grain = Math.sin(y * 0.65 + Math.sin(x * 0.04 + plankIdx) * 3.0) * 0.5 + 0.5;
      const fine = Math.sin(x * 12.1 + y * 5.7) * 43758.5453;
      const n = fine - Math.floor(fine);

      const h = isSeam ? 0.12 : 0.6 + grain * 0.28 + n * 0.12;
      height[i] = h;

      // Rich tarred-teak boat hull tones with subtle warm wood highlights
      const r = isSeam ? 28 : 88 + plankTone + grain * 26;
      const g = isSeam ? 20 : 54 + plankTone * 0.7 + grain * 18;
      const b = isSeam ? 14 : 30 + plankTone * 0.4 + grain * 10;

      aImg.data[idx] = Math.round(Math.max(12, Math.min(255, r)));
      aImg.data[idx + 1] = Math.round(Math.max(10, Math.min(255, g)));
      aImg.data[idx + 2] = Math.round(Math.max(8, Math.min(255, b)));
      aImg.data[idx + 3] = 255;

      // Damp sheen near edges, matte weathered wood on ridges
      const rVal = isSeam ? 235 : Math.round(145 + (1 - grain) * 60);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const aoVal = isSeam ? 95 : Math.round(190 + grain * 60);
      aoImg.data[idx] = aoVal;
      aoImg.data[idx + 1] = aoVal;
      aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const normalC = buildNormalFromHeight(height, size, 3.8);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, 2, 2),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 2, 2),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, 2, 2),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, 2, 2),
  };
}

/**
 * Procedural woven golden-bamboo mat (চাঁচ / ছই) PBR texture for traditional boat canopies.
 */
export function createBambooWeavePBR(maxAniso: number): PBRMapSet {
  const size = 256;
  const height = new Float32Array(size * size);

  const albedoC = document.createElement('canvas');
  albedoC.width = size;
  albedoC.height = size;
  const aCtx = albedoC.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const rCtx = roughC.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const aoC = document.createElement('canvas');
  aoC.width = size;
  aoC.height = size;
  const aoCtx = aoC.getContext('2d')!;
  const aoImg = aoCtx.createImageData(size, size);

  const cell = 16;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const idx = i * 4;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const lx = (x % cell) / cell;
      const ly = (y % cell) / cell;
      const over = (cx + cy) % 2 === 0;

      const arch = over ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
      const edge = over ? Math.sin(ly * Math.PI) : Math.sin(lx * Math.PI);
      const h = Math.pow(arch, 0.7) * Math.min(1, edge * 1.4);
      height[i] = h;

      const tint = ((cx * 7 + cy * 13) % 11) - 5;
      const r = 138 + h * 76 + tint;
      const g = 104 + h * 62 + tint * 0.8;
      const b = 52 + h * 34 + tint * 0.4;

      aImg.data[idx] = Math.round(Math.max(20, Math.min(255, r)));
      aImg.data[idx + 1] = Math.round(Math.max(20, Math.min(255, g)));
      aImg.data[idx + 2] = Math.round(Math.max(15, Math.min(255, b)));
      aImg.data[idx + 3] = 255;

      const rVal = Math.round(215 - h * 45);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      const aoVal = Math.round(110 + h * 145);
      aoImg.data[idx] = aoVal;
      aoImg.data[idx + 1] = aoVal;
      aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const normalC = buildNormalFromHeight(height, size, 4.5);

  return {
    map: configureColor(new THREE.CanvasTexture(albedoC), maxAniso, 3, 2),
    normalMap: configureLinear(new THREE.CanvasTexture(normalC), maxAniso, 3, 2),
    roughnessMap: configureLinear(new THREE.CanvasTexture(roughC), maxAniso, 3, 2),
    aoMap: configureLinear(new THREE.CanvasTexture(aoC), maxAniso, 3, 2),
  };
}

/**
 * Alpha-cutout diagonal diamond wire-mesh net texture for authentic Bangladeshi CNG
 * passenger security door grills and rear canvas mesh window.
 */
export function createDiamondMeshTexture(maxAniso: number, repeatX = 4, repeatY = 7): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#1b1f24';
  ctx.lineWidth = 10;
  ctx.lineCap = 'square';
  // Crisp X-diagonal criss-cross diamond wire lattice (tiles seamlessly!)
  const drawDiag = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  drawDiag(0, 0, size, size);
  drawDiag(size, 0, 0, size);
  drawDiag(-size * 0.5, size * 0.5, size * 0.5, size * 1.5);
  drawDiag(size * 0.5, -size * 0.5, size * 1.5, size * 0.5);
  drawDiag(size * 0.5, -size * 0.5, -size * 0.5, size * 0.5);
  drawDiag(size * 1.5, size * 0.5, size * 0.5, size * 1.5);

  // Subtle metallic highlight down the center of each wire strand
  ctx.strokeStyle = '#47515c';
  ctx.lineWidth = 3;
  drawDiag(0, 0, size, size);
  drawDiag(size, 0, 0, size);

  const tex = configureColor(new THREE.CanvasTexture(c), maxAniso, repeatX, repeatY);
  return tex;
}

/**
 * Weathered matte olive-green canvas tarp texture for Bangladeshi CNG soft-top hood.
 */
export function createCNGCanvasTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave = (Math.sin(x * 0.9) * Math.sin(y * 0.9)) * 6;
      const crease =
        Math.sin(x * 0.055 + Math.cos(y * 0.04) * 1.6) * 8 +
        Math.cos(y * 0.09 - x * 0.02) * 5;
      const dust = Math.sin(x * 13.7 + y * 41.3) * 43758.5453;
      const n = (dust - Math.floor(dust) - 0.5) * 10;

      const r = 56 + weave * 0.4 + crease * 0.65 + n;
      const g = 96 + weave * 0.6 + crease * 0.85 + n;
      const b = 68 + weave * 0.45 + crease * 0.6 + n;

      img.data[idx] = Math.round(Math.max(24, Math.min(255, r)));
      img.data[idx + 1] = Math.round(Math.max(40, Math.min(255, g)));
      img.data[idx + 2] = Math.round(Math.max(28, Math.min(255, b)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle darker stitched seams across tarp
  ctx.strokeStyle = 'rgba(24, 42, 28, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(size, 74);
  ctx.moveTo(0, 182);
  ctx.lineTo(size, 182);
  ctx.stroke();

  return configureColor(new THREE.CanvasTexture(c), maxAniso, 2, 2);
}

/**
 * Crisp small painted decal / license plate texture for CNG nose & rear body.
 */
export function createCNGDecalTexture(
  line1: string,
  line2: string,
  bgColor: string,
  textColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  if (bgColor === 'transparent') {
    ctx.clearRect(0, 0, c.width, c.height);
  } else {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  }
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = '800 38px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText(line1, c.width / 2, c.height * 0.36);
    ctx.font = '700 32px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText(line2, c.width / 2, c.height * 0.72);
  } else {
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText(line1, c.width / 2, c.height * 0.54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Procedural Hino 1J "HANIF ENTERPRISE" side-body livery texture matching the
 * 5-view blueprint: metallic silver-white front fading to charcoal-black rear,
 * bold royal-blue HANIF + crimson ENTERPRISE lettering, and interlocking
 * white/silver/crimson diagonal chevron stripes over the rear wheel arch!
 */
export function createHinoSideLiveryTexture(maxAniso: number, flipX = false): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  if (flipX) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }

  // Smooth gradient from bright silver front (x=0) to dark charcoal rear (x=1024)
  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0.0, '#d8dde2');
  bg.addColorStop(0.32, '#cfd5dc');
  bg.addColorStop(0.46, '#23262b');
  bg.addColorStop(1.0, '#181a1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical metallic panel seams
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.22)';
  ctx.lineWidth = 2;
  for (let px = 140; px < w; px += 128) {
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }

  // Thin crisp dark top beltline border & lower rocker molding
  ctx.fillStyle = '#20242a';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillStyle = '#15171b';
  ctx.fillRect(0, h - 18, w, 18);

  // Interlocking diagonal X-chevron stripes matching Hino 1J Hanif side view!
  const drawStripe = (pts: [number, number][], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  };

  // Left-leaning bright silver / white chevrons
  drawStripe([[465, h], [610, 0], [648, 0], [503, h]], '#d1d5db');
  drawStripe([[528, h], [672, 0], [706, 0], [562, h]], '#9ca3af');
  drawStripe([[588, h], [732, 0], [750, 0], [606, h]], '#dc2626');

  // Right-leaning interlocking white / crimson X-chevrons
  drawStripe([[560, 0], [728, h], [766, h], [598, 0]], '#e5e7eb');
  drawStripe([[618, 0], [786, h], [818, h], [650, 0]], '#9ca3af');
  drawStripe([[672, 0], [840, h], [858, h], [690, 0]], '#dc2626');

  // Center subtle dark diamond mask at wheel arch bottom
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, h - 12, w, 12);

  // Restore transform before drawing text so letters are NEVER mirrored!
  if (flipX) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  const textX = flipX ? w - 262 : 258;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 72px Georgia, "Times New Roman", serif';
  ctx.fillText('HANIF', textX, 92);
  ctx.fillStyle = '#b91c1c';
  ctx.font = '800 28px Georgia, "Times New Roman", serif';
  ctx.fillText('E N T E R P R I S E', textX, 146);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Bold yellow "HANIF" top windshield destination banner & pinwheel badge for Hino 1J.
 */
export function createHinoBannerTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Slight dark shadow strip for crisp contrast against sky/cabin
  ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#111827';
  ctx.font = '900 92px Georgia, "Times New Roman", serif';
  ctx.strokeText('HANIF', c.width / 2, c.height / 2 + 4);
  ctx.fillStyle = '#facc15';
  ctx.fillText('HANIF', c.width / 2, c.height / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Rear badge graphic "ooo HANIF ENTERPRISE ooo" + red 3-blade pinwheel emblem.
 */
export function createHinoRearLogoTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d3d8de';
  ctx.fillRect(0, 0, c.width, c.height);

  // Decorative gold circles flanking text
  for (const cx of [58, 86, 114, 398, 426, 454]) {
    ctx.beginPath();
    ctx.arc(cx, 54, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#d97706';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#7c2d12';
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 54px Georgia, "Times New Roman", serif';
  ctx.fillText('HANIF', c.width / 2, 54);
  ctx.fillStyle = '#b91c1c';
  ctx.font = '800 22px Georgia, "Times New Roman", serif';
  ctx.fillText('E N T E R P R I S E', c.width / 2, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Red 3-blade pinwheel / propeller emblem painted beside the Hino 1J front door.
 */
export function createHinoPinwheelTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  ctx.translate(s / 2, s / 2);
  ctx.fillStyle = '#dc2626';
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 3 - 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -44);
    ctx.lineTo(-22, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#e5e7eb';
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Small repeating window-header frieze texture reading "HANIF ENTERPRISE".
 */
export function createHinoFriezeTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HANIF  ENTERPRISE   •   HANIF  ENTERPRISE', c.width / 2, c.height / 2 + 1);
  const tex = configureColor(new THREE.CanvasTexture(c), maxAniso, 2.5, 1);
  return tex;
}

/**
 * Iconic hand-painted Bangladeshi rickshaw rear art board (পিকক / ময়ূর ও পদ্ম ফুল!)
 * directly inspired by the 2nd blueprint Rear View.
 */
export function createRickshawArtTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Ornate gold & crimson painted frame border
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(8, 8, w - 16, h - 16);

  // Soft aqua-sky & calm blue lotus pond inside the painted scene
  const skyGrad = ctx.createLinearGradient(0, 18, 0, h - 58);
  skyGrad.addColorStop(0, '#9bd4d8');
  skyGrad.addColorStop(0.58, '#cbe9e2');
  skyGrad.addColorStop(0.62, '#287a96');
  skyGrad.addColorStop(1, '#1c4d66');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(18, 18, w - 36, h - 72);

  // Lush green reeds & lily pads flanking pond
  ctx.fillStyle = '#1f7a3f';
  ctx.beginPath();
  ctx.ellipse(54, 178, 34, 11, -0.1, 0, Math.PI * 2);
  ctx.ellipse(202, 178, 34, 11, 0.1, 0, Math.PI * 2);
  ctx.ellipse(128, 184, 38, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radiant center pink lotus bloom (পদ্ম ফুল)
  const drawLotus = (lx: number, ly: number, r: number, col: string) => {
    ctx.fillStyle = col;
    for (let i = -3; i <= 3; i++) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(i * 0.36);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.5, r * 0.32, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(lx, ly - 2, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  };
  drawLotus(128, 96, 26, '#f472b6');
  drawLotus(62, 74, 14, '#fb7185');
  drawLotus(194, 74, 14, '#fb7185');

  // Pair of facing blue-green painted peacocks/birds (ময়ূর!)
  const drawBird = (bx: number, by: number, dir: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(dir, 1);
    // Flowing colorful tail plume
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.ellipse(-20, 14, 24, 9, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(-32, 20, 4, 0, Math.PI * 2);
    ctx.fill();
    // Body
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 18, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Breast highlight
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.ellipse(5, 2, 8, 12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Head + crown + beak
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(8, -22, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(15, -23);
    ctx.lineTo(24, -20);
    ctx.lineTo(15, -17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10, -23, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBird(74, 126, 1);
  drawBird(182, 126, -1);

  // Lower crimson band with 3 folk-art roses (রিকশা আর্ট গোলাপ!)
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(14, h - 52, w - 28, 38);
  for (const rx of [56, 128, 200]) {
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(rx - 18, h - 33, 10, 5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(rx + 18, h - 33, 10, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(rx, h - 33, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(rx, h - 33, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Striped red-top / golden-trim / emerald-green-lower pleated hood canvas texture
 * for the Bangladeshi rickshaw matching the 2nd blueprint Side & Perspective views!
 */
export function createRickshawHoodTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Upper half vibrant red hood, crisp golden scallop band, lower emerald green panel!
  ctx.fillStyle = '#d62828';
  ctx.fillRect(0, 0, w, h);

  // Lower green side bands (mapped onto lower skirt of CylinderGeometry arc!)
  ctx.fillStyle = '#1f5e3b';
  ctx.fillRect(0, 0, 120, h);
  ctx.fillRect(w - 120, 0, 120, h);

  // Bold golden-yellow divider trim stripes between red & green
  ctx.fillStyle = '#f0be2e';
  ctx.fillRect(114, 0, 14, h);
  ctx.fillRect(w - 128, 0, 14, h);

  // Subtle vertical pleat crease shading across hood
  for (let py = 0; py < h; py += 28) {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, py, w, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, py + 5, w, 4);
  }

  // Ornate gold piping trim near bottom edges
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 10, h);
  ctx.fillRect(w - 10, 0, 10, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

