import { useEffect, useMemo, useState } from 'react';
import { Check, Download } from 'lucide-react';
import {
  DatapackConfig,
  DEFAULT_CONFIG,
  SavedPreset,
  VERSION_TARGETS,
} from './types/datapack';
import { buildSchematic, computeMaterials } from './lib/schematics';
import { generateDatapackFiles } from './lib/datapackGenerator';
import { getPackIconDataUrl } from './lib/packIcon';
import { downloadDatapackZip } from './lib/zipExporter';
import { ConfigSidebar } from './components/ConfigSidebar';
import { BlueprintCanvas } from './components/BlueprintCanvas';
import { CodeViewer } from './components/CodeViewer';
import { MaterialsTable } from './components/MaterialsTable';
import { InstallGuide } from './components/InstallGuide';

type WorkspaceTab = 'blueprint' | 'files' | 'materials' | 'install';

const PRESETS_STORAGE_KEY = 'ironworks_presets_v1';
const HERO_IMAGE_PATH = '/src/assets/images/iron_farm_isometric_1798398974144.jpg';

function loadSavedPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [config, setConfig] = useState<DatapackConfig>(DEFAULT_CONFIG);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('blueprint');
  const [presets, setPresets] = useState<SavedPreset[]>(loadSavedPresets);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const schematic = useMemo(() => buildSchematic(config), [config]);
  const materials = useMemo(() => computeMaterials(schematic), [schematic]);
  const files = useMemo(
    () => generateDatapackFiles(config, schematic),
    [config, schematic],
  );
  const packIconUrl = useMemo(() => getPackIconDataUrl(config.mode), [config.mode]);

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // Ignore storage quota issues
    }
  }, [presets]);

  const handleConfigChange = (patch: Partial<DatapackConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const filename = await downloadDatapackZip(config, files);
      setExportNotice(`Downloaded ${filename}`);
      setTimeout(() => setExportNotice(null), 3200);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSavePreset = (name: string) => {
    const newPreset: SavedPreset = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      savedAt: Date.now(),
      config: { ...config },
    };
    setPresets((prev) => [newPreset, ...prev].slice(0, 8));
  };

  const handleLoadPreset = (preset: SavedPreset) => {
    setConfig({ ...preset.config });
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const targetMeta = VERSION_TARGETS[config.targetVersion];

  const navTabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'blueprint', label: 'Blueprint' },
    { id: 'files', label: 'Files' },
    { id: 'materials', label: 'Materials' },
    { id: 'install', label: 'Install' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: Zone 1 (wordmark) — Zone 2 (4 single-line links) — Zone 3 (1 primary CTA) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('blueprint')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ironworks
          </button>

          <nav
            aria-label="Workspace views"
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-slate-600 overflow-x-auto"
          >
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-blue-700" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 active:translate-y-px transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {exportNotice ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Exported
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download .zip
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Compact Hero Overview Split */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] items-stretch">
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-3">
                <span>Minecraft Java {targetMeta.shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Format {targetMeta.formatDisplay}</span>
                <span aria-hidden="true">·</span>
                <span>{files.length + 1} bundled files</span>
              </div>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{
                  fontSize: 'clamp(1.85rem, 3vw, 2.5rem)',
                  textWrap: 'balance',
                }}
              >
                Iron farm datapack builder for Java 26+
              </h1>
              <p className="text-sm text-slate-600 mt-3 max-w-2xl leading-relaxed">
                Configure a modular villager farm, single-chunk starter core, or lag-free passive foundry. Inspect every block layer and <span className="font-mono text-slate-800">.mcfunction</span> file compiled from the same schematic, then download a ready-to-drop <span className="font-mono text-slate-800">.zip</span> pack.
              </p>
            </div>

            {exportNotice && (
              <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-flex items-center gap-2 self-start">
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                {exportNotice} — drop into <span className="font-mono">.minecraft/saves/&lt;world&gt;/datapacks/</span> and run <span className="font-mono">/reload</span>.
              </div>
            )}
          </div>

          <div className="relative min-h-[210px] lg:min-h-0 bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200 overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Isometric architectural voxel render of a compact Minecraft iron foundry"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full drafting-grid flex flex-col items-center justify-center p-6 text-center">
                {packIconUrl && (
                  <img
                    src={packIconUrl}
                    alt="Ironworks pack icon"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg border border-slate-300 [image-rendering:pixelated]"
                  />
                )}
                <div className="text-xs font-medium text-slate-600 mt-3">
                  {schematic.chunkFootprint}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Full-Width 4-Column Metric Strip below Hero Split */}
        <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-r border-slate-200 lg:border-r-0">
            <div className="text-xs text-slate-500">Estimated Output</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              ~{schematic.estimatedRatePerHour.toLocaleString()}
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">ingots/hr</span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-slate-500">Structure Footprint</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {schematic.width}×{schematic.height}×{schematic.depth}
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">blocks</span>
            </div>
          </div>
          <div className="px-5 py-4 border-r border-slate-200 lg:border-r-0">
            <div className="text-xs text-slate-500">Active Entities</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {config.mode === 'passive_engine'
                ? '0'
                : `${schematic.villagerCount}V / ${schematic.zombieCount}Z`}
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                {config.mode === 'passive_engine' ? 'lag-free' : `${schematic.podCount} pod${schematic.podCount > 1 ? 's' : ''}`}
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-slate-500">Datapack Archive</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {files.length + 1}
              <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                files ({config.namespace || 'ironfarm'})
              </span>
            </div>
          </div>
        </section>

        {/* Main 2-Column Studio Workbench */}
        <section className="grid grid-cols-1 xl:grid-cols-[336px_1fr] gap-6 items-start">
          <ConfigSidebar
            config={config}
            onChange={handleConfigChange}
            presets={presets}
            onSavePreset={handleSavePreset}
            onLoadPreset={handleLoadPreset}
            onDeletePreset={handleDeletePreset}
          />

          <div className="min-w-0 space-y-4">
            {/* Contextual Workspace Header */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  {activeTab === 'blueprint' && 'Interactive Block Blueprint'}
                  {activeTab === 'files' && 'Generated Datapack Files'}
                  {activeTab === 'materials' && 'Survival Material List'}
                  {activeTab === 'install' && 'Installation & Commands'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeTab === 'blueprint' &&
                    'Hover any block to inspect its exact relative coordinates (~dx ~dy ~dz) and role inside build.mcfunction.'}
                  {activeTab === 'files' &&
                    'Every JSON file and .mcfunction below updates live and matches Java 26+ syntax.'}
                  {activeTab === 'materials' &&
                    'Calculated straight from the active voxel grid — click any row to track gathering progress.'}
                  {activeTab === 'install' &&
                    'Drop the exported ZIP directly into your world datapacks folder and run the commands below.'}
                </p>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {schematic.chunkFootprint}
              </div>
            </div>

            {activeTab === 'blueprint' && <BlueprintCanvas schematic={schematic} />}
            {activeTab === 'files' && <CodeViewer files={files} />}
            {activeTab === 'materials' && <MaterialsTable materials={materials} />}
            {activeTab === 'install' && (
              <InstallGuide
                config={config}
                schematic={schematic}
                packIconUrl={packIconUrl}
                onDownload={handleDownload}
              />
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-700">Ironworks</span>
            <span aria-hidden="true">·</span>
            <span>Java 26+ datapack generator (Formats 101–129)</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('install')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Install Guide
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('files')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Inspect Files
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="text-blue-700 font-medium hover:text-blue-800 transition-colors cursor-pointer"
            >
              Download .zip
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
