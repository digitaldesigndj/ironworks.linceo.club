import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Layers, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { FarmSchematic, VoxelBlock } from '../types/datapack';
import { getBlockVisual } from '../lib/blockPalette';

interface BlueprintCanvasProps {
  schematic: FarmSchematic;
}

type ViewMode = 'isometric' | 'slice';

interface HoverInfo {
  block: VoxelBlock;
  screenX: number;
  screenY: number;
}

export function BlueprintCanvas({ schematic }: BlueprintCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('isometric');
  const [layerY, setLayerY] = useState<number>(schematic.height - 1);
  const [sliceOnly, setSliceOnly] = useState<boolean>(false);
  const [yaw, setYaw] = useState<number>(0); // 0, 1, 2, 3 quarter turns
  const [zoom, setZoom] = useState<number>(1);
  const [showEntities, setShowEntities] = useState<boolean>(true);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  // Observe container resize so the canvas stays razor-sharp at any viewport width
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = Math.floor(entries[0]?.contentRect.width ?? 0);
      if (nextWidth > 0) setContainerWidth(nextWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Store projected polygons for hit-testing in top-down/isometric views
  const hitTargetsRef = useRef<
    Array<{ block: VoxelBlock; x1: number; y1: number; x2: number; y2: number }>
  >([]);

  // Reset layer slider cleanly when schematic dimensions change
  useEffect(() => {
    setLayerY(schematic.height - 1);
    setHoverInfo(null);
  }, [schematic.width, schematic.height, schematic.depth]);

  const visibleBlocks = useMemo(() => {
    return schematic.blocks.filter((blk) =>
      sliceOnly ? blk.y === layerY : blk.y <= layerY,
    );
  }, [schematic.blocks, layerY, sliceOnly]);

  const blockCountOnLayer = useMemo(() => {
    return schematic.blocks.filter((blk) => blk.y === layerY).length;
  }, [schematic.blocks, layerY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = Math.max(380, Math.min(480, Math.round(width * 0.56)));

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Subtle crisp drafting backdrop
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    hitTargetsRef.current = [];

    const { width: sw, depth: sd, height: sh } = schematic;

    if (viewMode === 'slice') {
      const padding = 44;
      const cellSize = Math.floor(
        Math.min((width - padding * 2) / sw, (height - padding * 2) / sd) * zoom,
      );
      const gridW = cellSize * sw;
      const gridH = cellSize * sd;
      const startX = Math.floor((width - gridW) / 2);
      const startY = Math.floor((height - gridH) / 2);

      // Axis labels
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let x = 0; x < sw; x++) {
        const dx = x - schematic.originX;
        ctx.fillText(dx === 0 ? '0' : `${dx > 0 ? '+' : ''}${dx}`, startX + x * cellSize + cellSize / 2, startY - 14);
      }
      ctx.textAlign = 'right';
      for (let z = 0; z < sd; z++) {
        const dz = z - schematic.originZ;
        ctx.fillText(dz === 0 ? '0' : `${dz > 0 ? '+' : ''}${dz}`, startX - 10, startY + z * cellSize + cellSize / 2);
      }

      // Draw faint grid
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let x = 0; x <= sw; x++) {
        ctx.beginPath();
        ctx.moveTo(startX + x * cellSize, startY);
        ctx.lineTo(startX + x * cellSize, startY + gridH);
        ctx.stroke();
      }
      for (let z = 0; z <= sd; z++) {
        ctx.beginPath();
        ctx.moveTo(startX, startY + z * cellSize);
        ctx.lineTo(startX + gridW, startY + z * cellSize);
        ctx.stroke();
      }

      // Ghost underlying layer for orientation when sliceOnly is active
      if (sliceOnly && layerY > 0) {
        const under = schematic.blocks.filter((b) => b.y === layerY - 1);
        for (const blk of under) {
          const px = startX + blk.x * cellSize;
          const py = startY + blk.z * cellSize;
          ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
        }
      }

      // Draw active blocks
      const layerBlocks = sliceOnly
        ? schematic.blocks.filter((b) => b.y === layerY)
        : visibleBlocks;

      for (const blk of layerBlocks) {
        const vis = getBlockVisual(blk.id);
        const px = startX + blk.x * cellSize;
        const py = startY + blk.z * cellSize;

        ctx.save();
        ctx.globalAlpha = blk.y < layerY && !sliceOnly ? 0.45 : (vis.alpha ?? 1);
        ctx.fillStyle = vis.top;
        ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
        ctx.strokeStyle = vis.stroke;
        ctx.lineWidth = blk.y === layerY ? 1.2 : 0.7;
        ctx.strokeRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
        ctx.restore();

        if (blk.y === layerY && vis.symbol && cellSize >= 20) {
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle =
            blk.id === 'minecraft:hopper' ||
            blk.id === 'minecraft:polished_deepslate' ||
            blk.id === 'minecraft:cauldron' ||
            blk.id === 'minecraft:tinted_glass'
              ? '#FFFFFF'
              : '#0F172A';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(vis.symbol, px + cellSize / 2, py + cellSize / 2);
        }

        if (blk.y === layerY || !sliceOnly) {
          hitTargetsRef.current.push({
            block: blk,
            x1: px,
            y1: py,
            x2: px + cellSize,
            y2: py + cellSize,
          });
        }
      }

      // Draw entities on matching Y layer
      if (showEntities) {
        for (const ent of schematic.entities) {
          if (Math.floor(ent.y) !== layerY && sliceOnly) continue;
          if (Math.floor(ent.y) > layerY) continue;
          const cx = startX + ent.x * cellSize + cellSize / 2;
          const cy = startY + ent.z * cellSize + cellSize / 2;
          const radius = Math.max(4, cellSize * 0.28);
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fillStyle =
            ent.type === 'villager'
              ? '#059669'
              : ent.type === 'zombie'
                ? '#15803D'
                : '#1D4ED8';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }
      }

      // Compass cue
      ctx.font = '600 11px "DM Sans", sans-serif';
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.fillText('North (-Z)', startX + gridW / 2, startY - 30);
      ctx.fillText('South (+Z · Chest Output)', startX + gridW / 2, startY + gridH + 20);
      return;
    }

    // ISOMETRIC 3D CUTAWAY VIEW
    const rotate = (x: number, z: number): [number, number] => {
      const m = ((yaw % 4) + 4) % 4;
      if (m === 0) return [x, z];
      if (m === 1) return [sd - 1 - z, x];
      if (m === 2) return [sw - 1 - x, sd - 1 - z];
      return [z, sw - 1 - x];
    };

    const spanX = yaw % 2 === 0 ? sw : sd;
    const spanZ = yaw % 2 === 0 ? sd : sw;
    const baseTile = Math.min(
      (width * 0.72) / (spanX + spanZ),
      (height * 0.62) / ((spanX + spanZ) * 0.5 + sh * 0.68),
    );
    const tileW = baseTile * zoom * 1.1;
    const tileH = tileW * 0.5;
    const blockH = tileW * 0.68;

    const originScreenX = width / 2;
    const originScreenY =
      height / 2 + (sh * blockH) / 2 - ((spanX + spanZ) * tileH) / 2 + 12;

    const project = (rx: number, ry: number, rz: number): [number, number] => {
      const sx = originScreenX + (rx - rz) * tileW + ((spanZ - spanX) * tileW) / 2;
      const sy = originScreenY + (rx + rz) * tileH - ry * blockH;
      return [sx, sy];
    };

    // Draw ground footprint shadow grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= spanX; x++) {
      const [ax, ay] = project(x, 0, 0);
      const [bx, by] = project(x, 0, spanZ);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    for (let z = 0; z <= spanZ; z++) {
      const [ax, ay] = project(0, 0, z);
      const [bx, by] = project(spanX, 0, z);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // Sort back-to-front in rotated coordinates
    const sorted = [...visibleBlocks].sort((a, b) => {
      const [ax, az] = rotate(a.x, a.z);
      const [bx, bz] = rotate(b.x, b.z);
      return ax + az - (bx + bz) || a.y - b.y || ax - bx;
    });

    for (const blk of sorted) {
      const [rx, rz] = rotate(blk.x, blk.z);
      const vis = getBlockVisual(blk.id);
      const h = (vis.halfHeight ?? 1) * blockH;
      const [cx, cy] = project(rx, blk.y, rz);

      const topY = cy - h;

      ctx.save();
      ctx.globalAlpha = vis.alpha ?? 1;

      // Top face
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + tileW, topY + tileH);
      ctx.lineTo(cx, topY + tileH * 2);
      ctx.lineTo(cx - tileW, topY + tileH);
      ctx.closePath();
      ctx.fillStyle = vis.top;
      ctx.fill();
      ctx.strokeStyle = vis.stroke;
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // Left face
      ctx.beginPath();
      ctx.moveTo(cx - tileW, topY + tileH);
      ctx.lineTo(cx, topY + tileH * 2);
      ctx.lineTo(cx, cy + tileH * 2);
      ctx.lineTo(cx - tileW, cy + tileH);
      ctx.closePath();
      ctx.fillStyle = vis.left;
      ctx.fill();
      ctx.stroke();

      // Right face
      ctx.beginPath();
      ctx.moveTo(cx + tileW, topY + tileH);
      ctx.lineTo(cx, topY + tileH * 2);
      ctx.lineTo(cx, cy + tileH * 2);
      ctx.lineTo(cx + tileW, cy + tileH);
      ctx.closePath();
      ctx.fillStyle = vis.right;
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      hitTargetsRef.current.push({
        block: blk,
        x1: cx - tileW,
        y1: topY,
        x2: cx + tileW,
        y2: cy + tileH * 2,
      });
    }

    // Draw entity pins
    if (showEntities) {
      for (const ent of schematic.entities) {
        if (Math.floor(ent.y) > layerY) continue;
        if (sliceOnly && Math.floor(ent.y) !== layerY) continue;
        const [rx, rz] = rotate(ent.x, ent.z);
        const [px, py] = project(rx, ent.y, rz);
        const r = Math.max(4, tileW * 0.28);

        ctx.beginPath();
        ctx.arc(px, py + tileH * 0.4, r, 0, Math.PI * 2);
        ctx.fillStyle =
          ent.type === 'villager'
            ? '#059669'
            : ent.type === 'zombie'
              ? '#15803D'
              : '#1D4ED8';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
    }
  }, [schematic, viewMode, layerY, sliceOnly, yaw, zoom, showEntities, visibleBlocks, containerWidth]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Reverse scan so topmost drawn block wins hit test
    const targets = hitTargetsRef.current;
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      if (mx >= t.x1 && mx <= t.x2 && my >= t.y1 && my <= t.y2) {
        setHoverInfo({
          block: t.block,
          screenX: Math.min(rect.width - 230, Math.max(12, mx + 14)),
          screenY: Math.max(12, my - 56),
        });
        return;
      }
    }
    setHoverInfo(null);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('isometric')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'isometric'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Isometric 3D
          </button>
          <button
            type="button"
            onClick={() => setViewMode('slice')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'slice'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Top-Down Layer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'isometric' && (
            <button
              type="button"
              onClick={() => setYaw((y) => (y + 1) % 4)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rotate 90°
            </button>
          )}
          <button
            type="button"
            onClick={() => setSliceOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sliceOnly
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {sliceOnly ? 'Single Layer' : 'Cumulative'}
          </button>
          <button
            type="button"
            onClick={() => setShowEntities((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showEntities
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Mobs
          </button>
          <div className="flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums text-slate-600 border-x border-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative w-full drafting-grid-subtle select-none"
      >
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverInfo(null)}
          className="block w-full cursor-crosshair"
        />

        {hoverInfo && (
          <div
            style={{ left: hoverInfo.screenX, top: hoverInfo.screenY }}
            className="pointer-events-none absolute z-10 w-56 bg-slate-900/95 text-white rounded-lg px-3 py-2 text-xs shadow-lg"
          >
            <div className="font-medium text-white truncate">
              {getBlockVisual(hoverInfo.block.id).name}
            </div>
            <div className="font-mono text-[11px] text-sky-300 mt-0.5 tabular-nums">
              {hoverInfo.block.x - schematic.originX === 0 ? '~' : `~${hoverInfo.block.x - schematic.originX}`}{' '}
              {hoverInfo.block.y === 0 ? '~' : `~${hoverInfo.block.y}`}{' '}
              {hoverInfo.block.z - schematic.originZ === 0 ? '~' : `~${hoverInfo.block.z - schematic.originZ}`}
              {hoverInfo.block.state ? ` ${hoverInfo.block.state}` : ''}
            </div>
            <div className="text-[11px] text-slate-300 mt-1 leading-snug">
              {hoverInfo.block.role}
            </div>
          </div>
        )}
      </div>

      {/* Layer Slider Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-3 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
            Layer Y={layerY}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Layer down"
              disabled={layerY <= 0}
              onClick={() => setLayerY((y) => Math.max(0, y - 1))}
              className="p-1 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Layer up"
              disabled={layerY >= schematic.height - 1}
              onClick={() => setLayerY((y) => Math.min(schematic.height - 1, y + 1))}
              className="p-1 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={schematic.height - 1}
            value={layerY}
            onChange={(e) => setLayerY(Number(e.target.value))}
            aria-label="Schematic vertical layer"
            className="flex-1 accent-blue-700 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            {blockCountOnLayer} blocks on Y={layerY}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8] border border-[#075985]" />
            Water
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FB923C] border border-[#9A3412]" />
            Lava
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444] border border-[#7F1D1D]" />
            Bed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#334155] border border-[#020617]" />
            Hopper
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
            Mob
          </span>
        </div>
      </div>
    </div>
  );
}
