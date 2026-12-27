import {
  DatapackConfig,
  EntitySpawn,
  FarmSchematic,
  MaterialItem,
  VoxelBlock,
} from '../types/datapack';
import { getBlockVisual } from './blockPalette';

class VoxelBuilder {
  private map = new Map<string, VoxelBlock>();

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  set(
    x: number,
    y: number,
    z: number,
    id: string,
    role: string,
    group: VoxelBlock['group'],
    state?: string,
  ) {
    this.map.set(this.key(x, y, z), { x, y, z, id, state, role, group });
  }

  remove(x: number, y: number, z: number) {
    this.map.delete(this.key(x, y, z));
  }

  fill(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    id: string,
    role: string,
    group: VoxelBlock['group'],
    state?: string,
  ) {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
        for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) {
          this.set(x, y, z, id, role, group, state);
        }
      }
    }
  }

  toArray(): VoxelBlock[] {
    return Array.from(this.map.values()).sort(
      (a, b) => a.y - b.y || a.z - b.z || a.x - b.x,
    );
  }
}

/**
 * Helper to place a villager pod centered at (cx, baseY, cz):
 * 3 beds + 3 smithing tables + sealed glass wall + zombie sightline window.
 */
function addVillagerPod(
  b: VoxelBuilder,
  entities: EntitySpawn[],
  cx: number,
  baseY: number,
  cz: number,
  facing: 'north' | 'south',
  podLabel: string,
) {
  // Floor
  b.fill(cx - 2, baseY, cz - 1, cx + 2, baseY, cz + 1, 'minecraft:polished_deepslate', `${podLabel} pod floor`, 'villager_cell');

  // Back & side glass containment walls (2 high)
  for (let x = cx - 2; x <= cx + 2; x++) {
    const backZ = facing === 'south' ? cz - 1 : cz + 1;
    b.set(x, baseY + 1, backZ, 'minecraft:glass', `${podLabel} chamber back wall`, 'containment');
    b.set(x, baseY + 2, backZ, 'minecraft:glass', `${podLabel} chamber upper wall`, 'containment');
  }
  const frontZ = facing === 'south' ? cz + 1 : cz - 1;
  // Front corner pillars + open sightline window in middle
  b.set(cx - 2, baseY + 1, frontZ, 'minecraft:stone_bricks', `${podLabel} pillar`, 'structure');
  b.set(cx + 2, baseY + 1, frontZ, 'minecraft:stone_bricks', `${podLabel} pillar`, 'structure');
  b.set(cx - 2, baseY + 2, frontZ, 'minecraft:glass', `${podLabel} window frame`, 'containment');
  b.set(cx + 2, baseY + 2, frontZ, 'minecraft:glass', `${podLabel} window frame`, 'containment');
  // Bottom half slab / trapdoor retains villagers while keeping zombie eye contact
  b.set(cx - 1, baseY + 1, frontZ, 'minecraft:oak_trapdoor', 'Villager retainer / zombie sightline', 'zombie_pod', `[facing=${facing},half=top,open=false]`);
  b.set(cx, baseY + 1, frontZ, 'minecraft:oak_trapdoor', 'Villager retainer / zombie sightline', 'zombie_pod', `[facing=${facing},half=top,open=false]`);
  b.set(cx + 1, baseY + 1, frontZ, 'minecraft:oak_trapdoor', 'Villager retainer / zombie sightline', 'zombie_pod', `[facing=${facing},half=top,open=false]`);

  // Side walls
  b.set(cx - 2, baseY + 1, cz, 'minecraft:glass', `${podLabel} side wall`, 'containment');
  b.set(cx + 2, baseY + 1, cz, 'minecraft:glass', `${podLabel} side wall`, 'containment');
  b.set(cx - 2, baseY + 2, cz, 'minecraft:glass', `${podLabel} side wall`, 'containment');
  b.set(cx + 2, baseY + 2, cz, 'minecraft:glass', `${podLabel} side wall`, 'containment');

  // Roof (prevents lightning & iron golem spawns inside pod)
  b.fill(cx - 2, baseY + 3, cz - 1, cx + 2, baseY + 3, cz + 1, 'minecraft:smooth_stone_slab', 'Spawn-proof villager roof', 'structure', '[type=bottom]');

  // 3 Beds inside the cell (head facing backZ, foot facing center)
  const bedFacing = facing === 'south' ? 'north' : 'south';
  [-1, 0, 1].forEach((offset, idx) => {
    b.set(cx + offset, baseY + 1, cz, 'minecraft:red_bed', `Villager bed ${idx + 1} (foot)`, 'villager_cell', `[facing=${bedFacing},part=foot]`);
    const headZ = facing === 'south' ? cz - 1 : cz + 1;
    // Place bed head above solid cell floor (overwrite back lower glass with stone support behind bed)
    b.set(cx + offset, baseY, headZ, 'minecraft:polished_deepslate', 'Bed support block', 'villager_cell');
    b.set(cx + offset, baseY + 1, headZ, 'minecraft:red_bed', `Villager bed ${idx + 1} (head)`, 'villager_cell', `[facing=${bedFacing},part=head]`);
  });

  // 3 Workstations (Smithing Tables) along center edge floor
  b.set(cx - 1, baseY, frontZ, 'minecraft:smithing_table', 'Villager workstation 1', 'villager_cell');
  b.set(cx, baseY, frontZ, 'minecraft:smithing_table', 'Villager workstation 2', 'villager_cell');
  b.set(cx + 1, baseY, frontZ, 'minecraft:smithing_table', 'Villager workstation 3', 'villager_cell');

  // Spawn 3 villagers inside pod
  [-1, 0, 1].forEach((offset, idx) => {
    entities.push({
      type: 'villager',
      x: cx + offset,
      y: baseY + 1.1,
      z: cz,
      label: `${podLabel} Villager ${idx + 1}`,
      profession: 'toolsmith',
    });
  });
}

function addZombieChamber(
  b: VoxelBuilder,
  entities: EntitySpawn[],
  cx: number,
  baseY: number,
  cz: number,
  label: string,
) {
  b.set(cx, baseY, cz, 'minecraft:polished_deepslate', `${label} base`, 'zombie_pod');
  b.set(cx, baseY + 1, cz, 'minecraft:cauldron', 'Holds scared-trigger zombie safely', 'zombie_pod');
  // Tinted glass cap blocks sunlight while keeping line of sight
  b.set(cx, baseY + 3, cz, 'minecraft:tinted_glass', 'Sun-blocking roof for zombie', 'containment');
  b.set(cx - 1, baseY + 1, cz, 'minecraft:glass', 'Zombie containment side', 'containment');
  b.set(cx + 1, baseY + 1, cz, 'minecraft:glass', 'Zombie containment side', 'containment');
  b.set(cx - 1, baseY + 2, cz, 'minecraft:glass', 'Zombie containment upper', 'containment');
  b.set(cx + 1, baseY + 2, cz, 'minecraft:glass', 'Zombie containment upper', 'containment');
  b.set(cx, baseY + 2, cz - 1, 'minecraft:oak_trapdoor', 'Sightline shutter (north)', 'zombie_pod', '[facing=north,half=top,open=false]');
  b.set(cx, baseY + 2, cz + 1, 'minecraft:oak_trapdoor', 'Sightline shutter (south)', 'zombie_pod', '[facing=south,half=top,open=false]');

  entities.push({
    type: 'zombie',
    x: cx,
    y: baseY + 1.15,
    z: cz,
    label,
  });
}

function addKillAndStorageHub(
  b: VoxelBuilder,
  cx: number,
  baseY: number,
  cz: number,
  config: DatapackConfig,
) {
  // Foundation pad
  b.fill(cx - 1, baseY, cz - 1, cx + 1, baseY, cz + 2, 'minecraft:stone_bricks', 'Collection foundation', 'structure');

  // Double chest at front edge (south)
  b.set(cx, baseY + 1, cz + 2, 'minecraft:chest', 'Primary iron storage chest (left)', 'storage', '[facing=south,type=left]');
  b.set(cx + 1, baseY + 1, cz + 2, 'minecraft:chest', 'Primary iron storage chest (right)', 'storage', '[facing=south,type=right]');

  // Optional poppy composter filter branching left
  if (config.includePoppyFilter) {
    b.set(cx - 1, baseY + 1, cz + 1, 'minecraft:composter', 'Auto-composts poppies into bone meal', 'storage');
    b.set(cx - 1, baseY + 1, cz + 2, 'minecraft:barrel', 'Bone meal overflow barrel', 'storage', '[facing=up]');
    b.set(cx - 1, baseY + 2, cz + 1, 'minecraft:hopper', 'Filters poppies into composter', 'storage', '[facing=down]');
  }

  // Hoppers under kill floor feeding south into chest
  for (let z = cz - 1; z <= cz + 1; z++) {
    const facing = z < cz + 1 ? 'south' : 'south';
    b.set(cx, baseY + 1, z, 'minecraft:hopper', 'Collects iron ingots and poppies', 'storage', `[facing=${facing}]`);
  }
  b.set(cx + 1, baseY + 1, cz + 1, 'minecraft:hopper', 'Side feed hopper into chest', 'storage', '[facing=west]');
  b.set(cx - 1, baseY + 1, cz, 'minecraft:hopper', 'Left capture hopper', 'storage', '[facing=east]');
  b.set(cx + 1, baseY + 1, cz, 'minecraft:hopper', 'Right capture hopper', 'storage', '[facing=west]');

  // Kill chamber walls around (cx-1..cx+1, y+2..y+3, cz-1..cz+1)
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let z = cz - 1; z <= cz + 1; z++) {
      const isEdge = x === cx - 1 || x === cx + 1 || z === cz - 1 || z === cz + 1;
      if (isEdge) {
        if (x === cx && z === cz + 1) {
          b.set(x, baseY + 2, z, 'minecraft:glass', 'Viewing window into kill chute', 'containment');
        } else {
          b.set(x, baseY + 2, z, 'minecraft:stone_bricks', 'Kill chute retaining wall', 'structure');
        }
        b.set(x, baseY + 3, z, 'minecraft:glass', 'Kill chute glass wall', 'containment');
      }
    }
  }

  // Kill mechanism
  if (config.killMechanism === 'lava_blade') {
    b.set(cx, baseY + 2, cz - 1, 'minecraft:oak_wall_sign', 'Suspends lava blade above hoppers', 'kill', '[facing=south]');
    b.set(cx - 1, baseY + 2, cz, 'minecraft:oak_fence_gate', 'Open gate retains lava edge', 'kill', '[facing=east,open=true]');
    b.set(cx + 1, baseY + 2, cz, 'minecraft:oak_fence_gate', 'Open gate retains lava edge', 'kill', '[facing=west,open=true]');
    b.set(cx, baseY + 2, cz + 1, 'minecraft:oak_wall_sign', 'Front sign keeps lava suspended', 'kill', '[facing=north]');
    b.set(cx, baseY + 3, cz, 'minecraft:lava', 'Lava blade (head-height golem killer)', 'kill');
  } else {
    b.set(cx, baseY + 2, cz, 'minecraft:campfire', 'Silent campfire grinder', 'kill', '[lit=true]');
    b.set(cx - 1, baseY + 2, cz, 'minecraft:campfire', 'Silent campfire grinder', 'kill', '[lit=true]');
    b.set(cx + 1, baseY + 2, cz, 'minecraft:campfire', 'Silent campfire grinder', 'kill', '[lit=true]');
  }
}

export function buildSchematic(config: DatapackConfig): FarmSchematic {
  const b = new VoxelBuilder();
  const entities: EntitySpawn[] = [];

  if (config.mode === 'passive_engine') {
    // 5x5x5 compact Foundry Core pedestal for zero-villager TPS-friendly generation
    const w = 5;
    const d = 5;
    const h = 5;

    // Stone brick base slab
    b.fill(0, 0, 0, 4, 0, 4, 'minecraft:polished_deepslate', 'Foundry foundation pad', 'structure');
    // Corner iron pillars
    for (const [x, z] of [
      [0, 0],
      [4, 0],
      [0, 4],
      [4, 4],
    ]) {
      b.set(x, 1, z, 'minecraft:iron_block', 'Foundry structural pillar', 'structure');
      b.set(x, 2, z, 'minecraft:iron_block', 'Foundry structural pillar', 'structure');
      b.set(x, 3, z, 'minecraft:smooth_stone_slab', 'Corner cap slab', 'structure', '[type=bottom]');
    }

    // Output vault
    b.set(2, 1, 4, 'minecraft:chest', 'Iron output chest (left)', 'storage', '[facing=south,type=left]');
    b.set(3, 1, 4, 'minecraft:chest', 'Iron output chest (right)', 'storage', '[facing=south,type=right]');
    b.set(2, 1, 3, 'minecraft:hopper', 'Feeds generated iron to chest', 'storage', '[facing=south]');
    b.set(2, 1, 2, 'minecraft:hopper', 'Core extraction hopper', 'storage', '[facing=south]');
    b.set(3, 1, 2, 'minecraft:hopper', 'Auxiliary side hopper', 'storage', '[facing=west]');

    if (config.includePoppyFilter) {
      b.set(1, 1, 2, 'minecraft:composter', 'Poppy composter recycler', 'storage');
      b.set(1, 1, 3, 'minecraft:barrel', 'Bone meal storage barrel', 'storage', '[facing=up]');
    } else {
      b.set(1, 1, 2, 'minecraft:barrel', 'Secondary ingot buffer barrel', 'storage', '[facing=up]');
    }

    // Foundry Core Tier 2 centerpiece
    b.set(2, 2, 2, 'minecraft:blast_furnace', 'Active Iron Foundry Core anchor', 'kill', '[facing=south,lit=true]');
    b.set(1, 2, 2, 'minecraft:glass', 'Side inspection glass', 'containment');
    b.set(3, 2, 2, 'minecraft:glass', 'Side inspection glass', 'containment');
    b.set(2, 2, 1, 'minecraft:smithing_table', 'Ingot shaping matrix', 'villager_cell');
    b.set(2, 2, 3, 'minecraft:glass', 'Front inspection glass', 'containment');

    // Tier visual upgrades
    if (config.passiveTier === 'overclocked' || config.passiveTier === 'industrial') {
      b.set(1, 2, 1, 'minecraft:iron_block', 'Overclock heatsink block', 'structure');
      b.set(3, 2, 1, 'minecraft:iron_block', 'Overclock heatsink block', 'structure');
      b.set(2, 3, 2, 'minecraft:anvil', 'Heavy forge compressor', 'structure', '[facing=east]');
    } else {
      b.set(2, 3, 2, 'minecraft:tinted_glass', 'Core observation dome', 'containment');
    }

    if (config.passiveTier === 'industrial') {
      b.set(1, 3, 2, 'minecraft:lantern', 'Foundry status lantern', 'structure');
      b.set(3, 3, 2, 'minecraft:lantern', 'Foundry status lantern', 'structure');
      b.set(2, 4, 2, 'minecraft:iron_block', 'Industrial beacon cap', 'structure');
    }

    // Corner decorative torches
    b.set(0, 1, 2, 'minecraft:lantern', 'Perimeter lighting', 'structure');
    b.set(4, 1, 2, 'minecraft:lantern', 'Perimeter lighting', 'structure');

    entities.push({
      type: 'marker',
      x: 2,
      y: 2.5,
      z: 2,
      label: 'Foundry Core Anchor',
    });

    const baseRate =
      config.passiveTier === 'standard' ? 160 : config.passiveTier === 'overclocked' ? 360 : 720;

    return {
      width: w,
      height: h,
      depth: d,
      originX: 2,
      originZ: 2,
      blocks: b.toArray(),
      entities,
      estimatedRatePerHour: Math.round(baseRate * config.lootMultiplier),
      villagerCount: 0,
      zombieCount: 0,
      podCount: 1,
      chunkFootprint: '1 chunk (5×5×5)',
      summary: 'Zero-villager server-friendly foundry generator producing ingots straight into the chest.',
    };
  }

  if (config.mode === 'compact_core') {
    // 9x9x8 starter compact iron farm
    const w = 9;
    const d = 9;
    const h = 8;

    // Collection & kill hub at Y=0..3 centered at x=4, z=4
    addKillAndStorageHub(b, 4, 0, 4, config);

    // Spawn platform at Y=4 (9x9 stone brick ring with open 3x3 chute in center)
    for (let x = 0; x <= 8; x++) {
      for (let z = 0; z <= 8; z++) {
        const inCenter = x >= 3 && x <= 5 && z >= 3 && z <= 5;
        if (!inCenter) {
          b.set(x, 4, z, 'minecraft:stone_bricks', 'Golem spawn platform', 'structure');
        }
        // Perimeter retaining glass wall at Y=5
        const isBorder = x === 0 || x === 8 || z === 0 || z === 8;
        if (isBorder) {
          b.set(x, 5, z, 'minecraft:glass', 'Retaining wall (keeps golems in water)', 'containment');
        }
      }
    }

    // Corner water source blocks at Y=5 pushing golems into center 3x3 chute
    const corners: [number, number][] = [
      [1, 1],
      [7, 1],
      [1, 7],
      [7, 7],
    ];
    for (const [wx, wz] of corners) {
      b.set(wx, 5, wz, 'minecraft:water', 'Water source pushing golems inward', 'water');
    }
    // Flowing water visual ring (level 1-4 toward center)
    for (let x = 1; x <= 7; x++) {
      for (let z = 1; z <= 7; z++) {
        const inCenter = x >= 3 && x <= 5 && z >= 3 && z <= 5;
        const isCorner = (x === 1 || x === 7) && (z === 1 || z === 7);
        if (!inCenter && !isCorner && (x === 1 || x === 7 || z === 1 || z === 7)) {
          b.set(x, 5, z, 'minecraft:water', 'Water channel flow', 'water', '[level=2]');
        }
      }
    }

    // Single villager pod floating cleanly above north edge (Y=4..7? No, Y=1..4 on north side under platform overhang!)
    // Actually putting pod at Y=0..3 north of the spawn platform keeps golem spawns strictly on top at Y=4!
    addVillagerPod(b, entities, 4, 0, 1, 'south', 'Starter');
    addZombieChamber(b, entities, 4, 0, 3, 'Core Zombie');

    entities.push({
      type: 'marker',
      x: 4,
      y: 0.5,
      z: 4,
      label: 'Farm Origin Anchor',
    });

    return {
      width: w,
      height: h,
      depth: d,
      originX: 4,
      originZ: 4,
      blocks: b.toArray(),
      entities,
      estimatedRatePerHour: Math.round(280 * config.lootMultiplier),
      villagerCount: 3,
      zombieCount: 1,
      podCount: 1,
      chunkFootprint: '1 chunk (9×9×8)',
      summary: 'Ultra-compact starter farm fitting inside a single chunk with 3 villagers and 1 zombie.',
    };
  }

  // auto_builder mode: Single (11×11×9), Dual (19×11×9), Quad (19×19×10)
  const scale = config.scale;
  const w = scale === 'single' ? 11 : 19;
  const d = scale === 'quad' ? 19 : 11;
  const h = scale === 'quad' ? 10 : 9;
  const cx = Math.floor(w / 2);
  const cz = Math.floor(d / 2);

  // Central kill & storage hub
  addKillAndStorageHub(b, cx, 0, cz, config);

  // Elevated spawn deck at Y=4 surrounding the central chute
  const minX = 1;
  const maxX = w - 2;
  const minZ = 1;
  const maxZ = d - 2;

  for (let x = minX; x <= maxX; x++) {
    for (let z = minZ; z <= maxZ; z++) {
      const inChute = x >= cx - 1 && x <= cx + 1 && z >= cz - 1 && z <= cz + 1;
      if (!inChute) {
        b.set(x, 4, z, 'minecraft:stone_bricks', 'Golem spawn platform', 'structure');
      }
      const isBorder = x === minX || x === maxX || z === minZ || z === maxZ;
      if (isBorder) {
        b.set(x, 5, z, 'minecraft:glass', 'Spawn platform rim wall', 'containment');
        b.set(x, 6, z, 'minecraft:smooth_stone_slab', 'Anti-escape rim cap', 'structure', '[type=bottom]');
      }
    }
  }

  // Corner lanterns for spawn-proofing maintenance walkways
  for (const [lx, lz] of [
    [minX, minZ],
    [maxX, minZ],
    [minX, maxZ],
    [maxX, maxZ],
  ]) {
    b.set(lx, 7, lz, 'minecraft:lantern', 'Corner marker light', 'structure');
  }

  // Water streams converging into central kill chute
  const innerMinX = minX + 1;
  const innerMaxX = maxX - 1;
  const innerMinZ = minZ + 1;
  const innerMaxZ = maxZ - 1;

  for (let x = innerMinX; x <= innerMaxX; x++) {
    b.set(x, 5, innerMinZ, 'minecraft:water', 'North water flush line', 'water', x === innerMinX || x === innerMaxX ? undefined : '[level=2]');
    b.set(x, 5, innerMaxZ, 'minecraft:water', 'South water flush line', 'water', x === innerMinX || x === innerMaxX ? undefined : '[level=2]');
  }
  for (let z = innerMinZ + 1; z <= innerMaxZ - 1; z++) {
    b.set(innerMinX, 5, z, 'minecraft:water', 'West water flush channel', 'water', '[level=2]');
    b.set(innerMaxX, 5, z, 'minecraft:water', 'East water flush channel', 'water', '[level=2]');
  }
  // Cross feeder water streams toward chute
  for (let x = innerMinX + 1; x < cx - 1; x++) {
    b.set(x, 5, cz, 'minecraft:water', 'West-to-center golem stream', 'water', '[level=3]');
  }
  for (let x = cx + 2; x < innerMaxX; x++) {
    b.set(x, 5, cz, 'minecraft:water', 'East-to-center golem stream', 'water', '[level=3]');
  }

  // Place villager pods cleanly beneath the spawn deck (Y=0..3) at guaranteed separation
  if (scale === 'single') {
    addVillagerPod(b, entities, cx, 0, minZ + 1, 'south', 'North Pod');
    addZombieChamber(b, entities, cx, 0, minZ + 3, 'Scare Zombie');
  } else if (scale === 'dual') {
    addVillagerPod(b, entities, cx - 5, 0, minZ + 1, 'south', 'West Pod');
    addVillagerPod(b, entities, cx + 5, 0, minZ + 1, 'south', 'East Pod');
    addZombieChamber(b, entities, cx - 5, 0, minZ + 3, 'West Zombie');
    addZombieChamber(b, entities, cx + 5, 0, minZ + 3, 'East Zombie');
  } else {
    addVillagerPod(b, entities, cx - 5, 0, minZ + 1, 'south', 'NW Pod');
    addVillagerPod(b, entities, cx + 5, 0, minZ + 1, 'south', 'NE Pod');
    addVillagerPod(b, entities, cx - 5, 0, maxZ - 1, 'north', 'SW Pod');
    addVillagerPod(b, entities, cx + 5, 0, maxZ - 1, 'north', 'SE Pod');
    addZombieChamber(b, entities, cx - 5, 0, minZ + 3, 'North-West Zombie');
    addZombieChamber(b, entities, cx + 5, 0, minZ + 3, 'North-East Zombie');
    addZombieChamber(b, entities, cx - 5, 0, maxZ - 3, 'South-West Zombie');
    addZombieChamber(b, entities, cx + 5, 0, maxZ - 3, 'South-East Zombie');
  }

  entities.push({
    type: 'marker',
    x: cx,
    y: 0.5,
    z: cz,
    label: 'Farm Origin Anchor',
  });

  const podCount = scale === 'single' ? 1 : scale === 'dual' ? 2 : 4;
  const baseRate = scale === 'single' ? 350 : scale === 'dual' ? 680 : 1320;
  const chunkFootprint =
    scale === 'single'
      ? '1 chunk (11×11×9)'
      : scale === 'dual'
        ? '2 chunks (19×11×9)'
        : '4 chunks (19×19×10)';

  return {
    width: w,
    height: h,
    depth: d,
    originX: cx,
    originZ: cz,
    blocks: b.toArray(),
    entities,
    estimatedRatePerHour: Math.round(baseRate * config.lootMultiplier),
    villagerCount: podCount * 3,
    zombieCount: podCount,
    podCount,
    chunkFootprint,
    summary:
      scale === 'single'
        ? 'Balanced single-pod iron farm with elevated water-flushed spawn deck and central kill chute.'
        : scale === 'dual'
          ? 'Dual-pod high-output farm funneling two independent villager modules into one storage vault.'
          : 'Four-pod industrial iron tower maximizing spawn cycles with symmetrical central drop chute.',
  };
}

/**
 * Computes exact Bill of Materials from the single-source-of-truth voxel grid.
 * Note: Red beds occupy 2 blocks (head + foot), so we count heads only.
 */
export function computeMaterials(schematic: FarmSchematic): MaterialItem[] {
  const counts = new Map<string, { count: number; role: string }>();

  for (const blk of schematic.blocks) {
    // Skip bed foot so each physical bed is counted once
    if (blk.id === 'minecraft:red_bed' && blk.state?.includes('part=foot')) {
      continue;
    }
    // Skip flowing water levels (only water source buckets are placed)
    if (blk.id === 'minecraft:water' && blk.state?.includes('level=')) {
      continue;
    }
    const existing = counts.get(blk.id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(blk.id, { count: 1, role: blk.role });
    }
  }

  return Array.from(counts.entries())
    .map(([id, info]) => {
      const visual = getBlockVisual(id);
      const isBucket = id === 'minecraft:water' || id === 'minecraft:lava';
      const displayName =
        id === 'minecraft:water'
          ? 'Water Bucket (source)'
          : id === 'minecraft:lava'
            ? 'Lava Bucket'
            : visual.name;

      const stackSize = id === 'minecraft:red_bed' || isBucket ? 1 : 64;
      const fullStacks = Math.floor(info.count / stackSize);
      const rem = info.count % stackSize;
      const stacks =
        stackSize === 1
          ? `${info.count} item${info.count === 1 ? '' : 's'}`
          : fullStacks === 0
            ? `${rem}`
            : rem === 0
              ? `${fullStacks}×64`
              : `${fullStacks}×64 + ${rem}`;

      return {
        id,
        name: displayName,
        count: info.count,
        stacks,
        category: visual.category,
        role: info.role,
        color: visual.top,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
