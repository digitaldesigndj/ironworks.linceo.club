export type MinecraftTarget = 'universal_26' | '26_1' | '26_2';

export type FarmMode = 'auto_builder' | 'compact_core' | 'passive_engine';

export type FarmScale = 'single' | 'dual' | 'quad';

export type PassiveTier = 'standard' | 'overclocked' | 'industrial';

export type KillMechanism = 'lava_blade' | 'campfire_grinder';

export type LootMultiplier = 1 | 2 | 3;

export interface DatapackConfig {
  packName: string;
  namespace: string;
  description: string;
  author: string;
  targetVersion: MinecraftTarget;
  mode: FarmMode;
  scale: FarmScale;
  passiveTier: PassiveTier;
  killMechanism: KillMechanism;
  includeRecipe: boolean;
  includeForceLoad: boolean;
  includePoppyFilter: boolean;
  includeAdvancement: boolean;
  includeTriggerMenu: boolean;
  includeParticles: boolean;
  lootMultiplier: LootMultiplier;
}

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  /** Full Minecraft block ID (without state), e.g., "minecraft:stone_bricks" */
  id: string;
  /** Optional block state string, e.g., "[facing=east,half=bottom]" */
  state?: string;
  /** Human-readable functional purpose shown on hover */
  role: string;
  /** Logical subsystem for filtering and coloring */
  group:
    | 'structure'
    | 'containment'
    | 'water'
    | 'kill'
    | 'storage'
    | 'villager_cell'
    | 'zombie_pod';
}

export interface EntitySpawn {
  type: 'villager' | 'zombie' | 'marker';
  x: number;
  y: number;
  z: number;
  label: string;
  profession?: string;
}

export interface FarmSchematic {
  width: number;
  height: number;
  depth: number;
  originX: number;
  originZ: number;
  blocks: VoxelBlock[];
  entities: EntitySpawn[];
  estimatedRatePerHour: number;
  villagerCount: number;
  zombieCount: number;
  podCount: number;
  chunkFootprint: string;
  summary: string;
}

export interface GeneratedFile {
  path: string;
  content: string;
  language: 'mcfunction' | 'json' | 'text';
  description: string;
  category: 'meta' | 'function' | 'tag' | 'recipe' | 'advancement' | 'loot_table' | 'docs';
}

export interface MaterialItem {
  id: string;
  name: string;
  count: number;
  stacks: string;
  category: string;
  role: string;
  color: string;
}

export interface SavedPreset {
  id: string;
  name: string;
  savedAt: number;
  config: DatapackConfig;
}

export interface VersionTargetMeta {
  id: MinecraftTarget;
  label: string;
  shortLabel: string;
  minFormat: number | [number, number];
  maxFormat: number | [number, number];
  formatDisplay: string;
  notes: string;
}

export const VERSION_TARGETS: Record<MinecraftTarget, VersionTargetMeta> = {
  universal_26: {
    id: 'universal_26',
    label: 'Java 26.1 – 26.2+ (Universal)',
    shortLabel: '26.1 – 26.2+',
    minFormat: 101,
    maxFormat: 107,
    formatDisplay: '101 – 107',
    notes: 'Works across Java 26.1, 26.1.2, and 26.2 releases using min_format / max_format range.',
  },
  '26_1': {
    id: '26_1',
    label: 'Java 26.1 – 26.1.2',
    shortLabel: '26.1.x',
    minFormat: [101, 0],
    maxFormat: [101, 1],
    formatDisplay: '101.0 – 101.1',
    notes: 'Pinned strictly to Minecraft Java Edition 26.1 through 26.1.2 data pack format.',
  },
  '26_2': {
    id: '26_2',
    label: 'Java 26.2+',
    shortLabel: '26.2+',
    minFormat: [107, 0],
    maxFormat: [107, 1],
    formatDisplay: '107.0 – 107.1',
    notes: 'Pinned strictly to Minecraft Java Edition 26.2 data pack format.',
  },
};

export const DEFAULT_CONFIG: DatapackConfig = {
  packName: 'Ironworks Foundry',
  namespace: 'ironfarm',
  description: 'Modular iron farm datapack for Minecraft Java 26+ with auto-build, cleanup, and collection.',
  author: 'Ironworks',
  targetVersion: 'universal_26',
  mode: 'auto_builder',
  scale: 'single',
  passiveTier: 'standard',
  killMechanism: 'lava_blade',
  includeRecipe: true,
  includeForceLoad: true,
  includePoppyFilter: true,
  includeAdvancement: true,
  includeTriggerMenu: true,
  includeParticles: true,
  lootMultiplier: 1,
};
