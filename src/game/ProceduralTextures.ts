import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();

function makeCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.Texture {
  const cacheKey = `${key}:${repeatX}:${repeatY}`;
  const existing = textureCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

export function getGroundTexture(biome: 'meadow' | 'gorge' | 'sunset' | 'autumn' | 'winter', repeatX: number): THREE.Texture {
  return makeCanvasTexture(
    `ground-${biome}`,
    256,
    256,
    (ctx, w, h) => {
      const palettes: Record<string, [string, string, string]> = {
        meadow: ['#b9a46d', '#98c357', '#d8c593'],
        gorge: ['#a98d6c', '#8b6f50', '#c7ae8e'],
        sunset: ['#b68964', '#9c6e49', '#cfa781'],
        autumn: ['#9e7758', '#d96b43', '#e9b44c'],
        winter: ['#cfd8e3', '#a6b5c5', '#eef4fa'],
      };
      const [base, accent, highlight] = palettes[biome];
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Hand-painted pebbles, grass/snow strokes, and comic halftone grain
      for (let i = 0; i < 160; i++) {
        const x = (i * 73) % w;
        const y = (i * 137) % h;
        const r = 3 + (i % 6);
        ctx.fillStyle = i % 3 === 0 ? accent : highlight;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.6, r * 0.7, (i % 5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#3a2318';
      for (let y = 8; y < h; y += 24) {
        for (let x = 8; x < w; x += 24) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    repeatX,
    2
  );
}

export function getWoodTexture(repeatX = 2): THREE.Texture {
  return makeCanvasTexture(
    'wood',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#9c6644';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6f4528';
      ctx.lineWidth = 4;
      for (let y = 16; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i * 19) % h);
        ctx.bezierCurveTo(w * 0.3, ((i * 19 + 7) % h), w * 0.7, ((i * 19 - 5) % h), w, (i * 19) % h);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    repeatX,
    1
  );
}

export function getStoneTexture(isAutumn = false): THREE.Texture {
  return makeCanvasTexture(
    `stone-${isAutumn ? 'aut' : 'std'}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = isAutumn ? '#7d7873' : '#968779';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4a3d33';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h / 2);
      ctx.stroke();
    },
    1,
    1
  );
}

export function getPlushieFabricTexture(): THREE.Texture {
  return makeCanvasTexture(
    'plushie-knit',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#e86a24';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff8a42';
      ctx.globalAlpha = 0.3;
      for (let y = 0; y < h; y += 8) {
        for (let x = (y % 16 === 0 ? 0 : 4); x < w; x += 8) {
          ctx.fillRect(x, y, 3, 4);
        }
      }
      ctx.globalAlpha = 1;
    },
    2,
    2
  );
}

export function getContactShadowTexture(): THREE.Texture {
  return makeCanvasTexture(
    'contact-shadow',
    64,
    64,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(30, 20, 15, 0.45)');
      grad.addColorStop(0.65, 'rgba(30, 20, 15, 0.2)');
      grad.addColorStop(1, 'rgba(30, 20, 15, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1
  );
}

export function getSkyGradientTexture(topHex: string, midHex: string, botHex: string): THREE.Texture {
  return makeCanvasTexture(
    `sky-${topHex}-${midHex}-${botHex}`,
    16,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, topHex);
      grad.addColorStop(0.55, midHex);
      grad.addColorStop(1, botHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1
  );
}
