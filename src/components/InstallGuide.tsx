import { useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import { DatapackConfig, FarmSchematic, VERSION_TARGETS } from '../types/datapack';

interface InstallGuideProps {
  config: DatapackConfig;
  schematic: FarmSchematic;
  packIconUrl: string;
  onDownload: () => void;
}

export function InstallGuide({
  config,
  schematic,
  packIconUrl,
  onDownload,
}: InstallGuideProps) {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const ns = config.namespace.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'ironfarm';
  const target = VERSION_TARGETS[config.targetVersion];

  const commands = [
    {
      label: 'Reload datapacks after copying ZIP',
      cmd: '/reload',
    },
    {
      label: 'Confirm pack is recognized by Java 26+',
      cmd: '/datapack list',
    },
    {
      label: `Build ${schematic.width}×${schematic.height}×${schematic.depth} farm centered at feet`,
      cmd: `/function ${ns}:build`,
    },
    ...(config.mode !== 'passive_engine'
      ? [
          {
            label: 'Re-spawn villagers & scare zombie(s) only',
            cmd: `/function ${ns}:populate`,
          },
        ]
      : []),
    ...(config.includeTriggerMenu
      ? [
          {
            label: 'Open non-OP status & pause menu',
            cmd: `/trigger ${ns}.menu set 1`,
          },
        ]
      : []),
    {
      label: 'Remove structure, entities, and chunk loader',
      cmd: `/function ${ns}:remove`,
    },
  ];

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd(null), 1600);
    } catch {
      // Ignore if clipboard access is blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Pack Summary Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {packIconUrl && (
            <img
              src={packIconUrl}
              alt={`${config.packName} pack icon`}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-lg border border-slate-200 shrink-0 [image-rendering:pixelated]"
            />
          )}
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-slate-900 font-display truncate">
              {config.packName}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
              <span className="font-mono">{ns}</span>
              <span aria-hidden="true">·</span>
              <span>Java {target.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Format {target.formatDisplay}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5 max-w-xl leading-relaxed">
              {schematic.summary}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download .zip
        </button>
      </div>

      {/* 3-Step Installation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-semibold text-blue-700">Step 1</div>
          <h4 className="text-sm font-semibold text-slate-900 mt-1">Drop into datapacks/</h4>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Move the downloaded <span className="font-mono text-slate-800">.zip</span> archive directly into your world save folder without unzipping:
          </p>
          <div className="mt-3 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] text-slate-700 break-all">
            .minecraft/saves/&lt;world&gt;/datapacks/
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-semibold text-blue-700">Step 2</div>
          <h4 className="text-sm font-semibold text-slate-900 mt-1">Reload &amp; verify format</h4>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Open the world (or restart your server) and run <span className="font-mono text-slate-800">/reload</span>. Java {target.shortLabel} reads the modern <span className="font-mono text-slate-800">min_format</span> and <span className="font-mono text-slate-800">max_format</span> range automatically.
          </p>
          <div className="mt-3 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] text-slate-700">
            /datapack list
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-semibold text-blue-700">Step 3</div>
          <h4 className="text-sm font-semibold text-slate-900 mt-1">Stand clear &amp; build</h4>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Stand on flat ground with at least {schematic.height} blocks of open air overhead. The output chest always faces South (<span className="font-mono text-slate-800">+Z</span>).
          </p>
          <div className="mt-3 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] text-slate-700">
            /function {ns}:build
          </div>
        </div>
      </div>

      {/* Command Reference Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <Terminal className="w-4 h-4 text-slate-600" />
          <h4 className="text-sm font-semibold text-slate-900">In-Game Command Reference</h4>
        </div>
        <div className="divide-y divide-slate-100">
          {commands.map((item) => (
            <div
              key={item.cmd}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs text-slate-600">{item.label}</div>
                <div className="font-mono text-xs font-medium text-slate-900 mt-0.5 truncate">
                  {item.cmd}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyCommand(item.cmd)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                {copiedCmd === item.cmd ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Compatibility & Java 26+ Format Reference */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h4 className="text-sm font-semibold text-slate-900">Java 26+ Data Pack Format Reference</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-medium">Version Target</th>
                <th className="py-2.5 px-4 font-medium">min_format</th>
                <th className="py-2.5 px-4 font-medium">max_format</th>
                <th className="py-2.5 px-4 font-medium">Key Standards Used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.values(VERSION_TARGETS).map((v) => {
                const isSelected = v.id === config.targetVersion;
                return (
                  <tr key={v.id} className={isSelected ? 'bg-blue-50/50' : ''}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {v.label}
                      {isSelected && (
                        <span className="ml-2 text-blue-700 font-normal">Active</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                      {JSON.stringify(v.minFormat)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                      {JSON.stringify(v.maxFormat)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      Singular folders (<span className="font-mono">function/</span>, <span className="font-mono">loot_table/</span>), SNBT <span className="font-mono">click_event</span>,{' '}
                      {v.uses26_3LootSchema ? (
                        <><span className="font-mono">modifier</span> loot key</>
                      ) : v.id === 'universal_26' ? (
                        <>schema-neutral drops</>
                      ) : (
                        <><span className="font-mono">functions</span> loot key</>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Troubleshooting */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h4 className="text-sm font-semibold text-slate-900">Troubleshooting Load Errors</h4>
        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
          If Minecraft still refuses to load the pack, verify it is placed in <span className="font-mono text-slate-800">datapacks/</span> (not <span className="font-mono text-slate-800">resourcepacks/</span>) and check the exact rejection line in <span className="font-mono text-slate-800">.minecraft/logs/latest.log</span> after searching for <span className="font-mono text-slate-800">{ns}</span> or <span className="font-mono text-slate-800">Failed to load</span>. You can also extract the ZIP directly into a subfolder inside <span className="font-mono text-slate-800">datapacks/</span> to confirm it contains <span className="font-mono text-slate-800">pack.mcmeta</span> and <span className="font-mono text-slate-800">data/</span> at its top level.
        </p>
      </div>
    </div>
  );
}
