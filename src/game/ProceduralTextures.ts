import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();
let toonGradientCache: THREE.DataTexture | null = null;

/**
 * Sharp 3-tone anime cel-shading ramp texture (NearestFilter).
 * Eliminates muddy default MeshToonMaterial shading.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (toonGradientCache) return toonGradientCache;
  const colors = new Uint8Array([
    118, 118, 128, 255,
    196, 196, 200, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  toonGradientCache = tex;
  return tex;
}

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

export function getGroundTexture(
  biome: 'meadow' | 'gorge' | 'sunset' | 'autumn' | 'winter',
  repeatX: number
): THREE.Texture {
  return makeCanvasTexture(
    `ground2-${biome}`,
    256,
    256,
    (ctx, w, h) => {
      const palettes: Record<string, [string, string, string, string]> = {
        meadow: ['#ccb582', '#b39a62', '#89b84c', '#e6d3a5'],
        gorge: ['#9f8161', '#7a5f43', '#b89b78', '#5e4934'],
        sunset: ['#b4825b', '#8f5e3c', '#d1a074', '#6f422b'],
        autumn: ['#9b7254', '#7b553b', '#d96b43', '#e9b44c'],
        winter: ['#dce5ef', '#b9c7d6', '#ffffff', '#94a3b8'],
      };
      const [base, dirt, accent, light] = palettes[biome];
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Painterly brush streaks
      for (let i = 0; i < 65; i++) {
        const x = (i * 59) % w;
        const y = (i * 97) % h;
        ctx.fillStyle = i % 2 === 0 ? dirt : light;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(x, y, 28 + (i % 24), 5 + (i % 5));
      }

      // Grass blades / fallen leaves / snow drifts
      for (let i = 0; i < 90; i++) {
        const x = (i * 83 + 11) % w;
        const y = (i * 131 + 17) % h;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(x, y, 6 + (i % 6), 2.5, (i % 4) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    repeatX,
    2
  );
}

export function getWoodTexture(repeatX = 2): THREE.Texture {
  return makeCanvasTexture(
    'wood2',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#a36b47';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#683f22';
      ctx.lineWidth = 4;
      for (let y = 16; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i * 19) % h);
        ctx.bezierCurveTo(w * 0.3, (i * 19 + 7) % h, w * 0.7, (i * 19 - 5) % h, w, (i * 19) % h);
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
    `stone2-${isAutumn ? 'aut' : 'std'}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = isAutumn ? '#7d7873' : '#968779';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5c5047';
      ctx.globalAlpha = 0.22;
      for (let i = 0; i < 24; i++) {
        ctx.fillRect((i * 41) % w, (i * 67) % h, 14, 9);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#4a3d33';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    },
    1,
    1
  );
}

export function getPlushieFabricTexture(): THREE.Texture {
  return makeCanvasTexture(
    'plushie-knit2',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#e86a24';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff9248';
      ctx.globalAlpha = 0.35;
      for (let y = 0; y < h; y += 7) {
        for (let x = y % 14 === 0 ? 0 : 4; x < w; x += 8) {
          ctx.fillRect(x, y, 3, 5);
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
      grad.addColorStop(0, 'rgba(25, 18, 12, 0.5)');
      grad.addColorStop(0.65, 'rgba(25, 18, 12, 0.22)');
      grad.addColorStop(1, 'rgba(25, 18, 12, 0)');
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
