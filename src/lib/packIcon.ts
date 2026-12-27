import { FarmMode } from '../types/datapack';

/**
 * Generates a crisp 64x64 pixel-art Minecraft-style pack.png icon on an offscreen canvas.
 */
export function renderPackIconCanvas(mode: FarmMode): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;

  // Slate drafting background with crisp bevel border
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(4, 4, 56, 56);

  // Subtle pixel grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  for (let i = 8; i < 60; i += 8) {
    ctx.fillRect(i, 4, 1, 56);
    ctx.fillRect(4, i, 56, 1);
  }

  // Outer blueprint corner brackets
  const accent = mode === 'passive_engine' ? '#38BDF8' : mode === 'compact_core' ? '#F59E0B' : '#3B82F6';
  ctx.fillStyle = accent;
  ctx.fillRect(4, 4, 10, 2);
  ctx.fillRect(4, 4, 2, 10);
  ctx.fillRect(50, 4, 10, 2);
  ctx.fillRect(58, 4, 2, 10);
  ctx.fillRect(4, 58, 10, 2);
  ctx.fillRect(4, 50, 2, 10);
  ctx.fillRect(50, 58, 10, 2);
  ctx.fillRect(58, 50, 2, 10);

  // Stylized pixel iron ingot centered
  // Dark outline
  ctx.fillStyle = '#020617';
  ctx.fillRect(14, 30, 36, 18);
  ctx.fillRect(18, 22, 28, 10);
  ctx.fillRect(22, 18, 20, 6);

  // Bottom shadow face
  ctx.fillStyle = '#64748B';
  ctx.fillRect(16, 36, 32, 10);

  // Mid side face
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(16, 30, 32, 6);
  ctx.fillRect(20, 24, 24, 6);

  // Specular top bevel
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(24, 20, 16, 4);
  ctx.fillRect(20, 24, 12, 3);
  ctx.fillRect(28, 22, 8, 2);

  // Molten lava droplet accent at bottom right
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(44, 44, 8, 8);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(46, 46, 3, 3);

  // Mode indicator pixel pips (top center)
  const pips = mode === 'auto_builder' ? 3 : mode === 'compact_core' ? 2 : 1;
  const startX = 32 - pips * 3;
  for (let i = 0; i < pips; i++) {
    ctx.fillStyle = accent;
    ctx.fillRect(startX + i * 6, 10, 4, 4);
  }

  return canvas;
}

export function getPackIconDataUrl(mode: FarmMode): string {
  return renderPackIconCanvas(mode).toDataURL('image/png');
}

export function getPackIconBlob(mode: FarmMode): Promise<Blob | null> {
  const canvas = renderPackIconCanvas(mode);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
