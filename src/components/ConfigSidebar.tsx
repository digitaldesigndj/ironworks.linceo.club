import { useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import {
  DatapackConfig,
  FarmMode,
  FarmScale,
  KillMechanism,
  LootMultiplier,
  MinecraftTarget,
  PassiveTier,
  SavedPreset,
  VERSION_TARGETS,
} from '../types/datapack';

interface ConfigSidebarProps {
  config: DatapackConfig;
  onChange: (next: Partial<DatapackConfig>) => void;
  presets: SavedPreset[];
  onSavePreset: (name: string) => void;
  onLoadPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
}

const MODE_OPTIONS: Array<{ id: FarmMode; title: string; subtitle: string }> = [
  {
    id: 'auto_builder',
    title: 'Auto-Builder Farm',
    subtitle: 'Modular villager pods + water deck',
  },
  {
    id: 'compact_core',
    title: 'Compact Core',
    subtitle: 'Single-chunk 9×9 starter build',
  },
  {
    id: 'passive_engine',
    title: 'Passive Foundry',
    subtitle: 'Zero-villager lag-free generator',
  },
];

export function ConfigSidebar({
  config,
  onChange,
  presets,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
}: ConfigSidebarProps) {
  const [presetName, setPresetName] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = presetName.trim() || `${config.packName} (${config.mode})`;
    onSavePreset(label);
    setPresetName('');
  };

  return (
    <aside className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
      {/* Farm Architecture */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Farm Architecture</h2>
          <span className="text-[11px] text-slate-500">Live blueprint</span>
        </div>
        <div className="space-y-1.5">
          {MODE_OPTIONS.map((opt) => {
            const active = config.mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ mode: opt.id })}
                className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50/70 border-blue-700/40 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{opt.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Scale or Tier Selector */}
        {config.mode === 'auto_builder' && (
          <div className="pt-1">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Pod Scale
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'single', label: 'Single' },
                  { id: 'dual', label: 'Dual' },
                  { id: 'quad', label: 'Quad' },
                ] as Array<{ id: FarmScale; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ scale: opt.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    config.scale === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.mode === 'passive_engine' && (
          <div className="pt-1">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Foundry Tier
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'overclocked', label: 'Fast' },
                  { id: 'industrial', label: 'Max' },
                ] as Array<{ id: PassiveTier; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ passiveTier: opt.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    config.passiveTier === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.mode !== 'passive_engine' && (
          <div className="pt-1">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kill Mechanism
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'lava_blade', label: 'Lava Blade' },
                  { id: 'campfire_grinder', label: 'Campfire' },
                ] as Array<{ id: KillMechanism; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ killMechanism: opt.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    config.killMechanism === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Minecraft Target & Identity */}
      <div className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Datapack Metadata</h2>
        <div>
          <label
            htmlFor="mc-version"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Java Edition Target
          </label>
          <select
            id="mc-version"
            value={config.targetVersion}
            onChange={(e) => onChange({ targetVersion: e.target.value as MinecraftTarget })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900"
          >
            {Object.values(VERSION_TARGETS).map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} — Format {v.formatDisplay}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            {VERSION_TARGETS[config.targetVersion].notes}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="pack-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Pack Name
            </label>
            <input
              id="pack-name"
              type="text"
              value={config.packName}
              onChange={(e) => onChange({ packName: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="pack-ns"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Namespace
            </label>
            <input
              id="pack-ns"
              type="text"
              value={config.namespace}
              onChange={(e) =>
                onChange({
                  namespace: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="pack-desc"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Description
          </label>
          <textarea
            id="pack-desc"
            rows={2}
            value={config.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900 resize-none"
          />
        </div>
      </div>

      {/* Drop Multiplier & Modules */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Modules & Output</h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Iron Drop Multiplier
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {([1, 2, 3] as LootMultiplier[]).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => onChange({ lootMultiplier: mult })}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
                  config.lootMultiplier === mult
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mult}× {mult === 1 ? '(Vanilla)' : ''}
              </button>
            ))}
          </div>
          {config.lootMultiplier > 1 &&
            config.mode !== 'passive_engine' &&
            config.targetVersion === 'universal_26' && (
              <p className="text-[11px] text-amber-700 mt-1.5 leading-snug">
                Pick a specific Java target (26.1, 26.2, 26.3, or 26.4) above to emit the matching loot table override.
              </p>
            )}
        </div>

        <div className="space-y-2 pt-1">
          {[
            {
              key: 'includeForceLoad' as const,
              label: 'Auto chunk force-load',
              hint: 'Runs /forceload on build & remove',
            },
            {
              key: 'includePoppyFilter' as const,
              label: 'Compost poppies automatically',
              hint: 'Converts flowers into bone meal',
            },
            {
              key: 'includeRecipe' as const,
              label: 'Survival blueprint recipe',
              hint: 'Java 26+ flat-key crafting JSON',
            },
            {
              key: 'includeTriggerMenu' as const,
              label: 'Non-OP /trigger chat menu',
              hint: 'Status, pause & cycle reset',
            },
            {
              key: 'includeAdvancement' as const,
              label: 'Deployment advancement',
              hint: 'Grants goal toast + 120 XP',
            },
            {
              key: 'includeParticles' as const,
              label: 'Ambient forge particles',
              hint: 'Subtle feedback above anchor',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 py-1 cursor-pointer group"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-800 group-hover:text-slate-950">
                  {item.label}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight">{item.hint}</div>
              </div>
              <input
                type="checkbox"
                checked={config[item.key]}
                onChange={(e) => onChange({ [item.key]: e.target.checked })}
                className="mt-0.5 w-4 h-4 rounded accent-blue-700 cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Saved Presets */}
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Saved Presets</h2>
          <span className="text-[11px] text-slate-500 tabular-nums">{presets.length} saved</span>
        </div>

        <form onSubmit={handleSave} className="flex items-center gap-2">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name..."
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save
          </button>
        </form>

        {presets.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white hover:bg-slate-50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onLoadPreset(preset)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-xs font-medium text-slate-800 truncate">
                    {preset.name}
                  </div>
                  <div className="text-[10.5px] text-slate-500 font-mono truncate">
                    {preset.config.namespace} · {VERSION_TARGETS[preset.config.targetVersion].shortLabel}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${preset.name}`}
                  onClick={() => onDeletePreset(preset.id)}
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
