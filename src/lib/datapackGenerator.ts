import {
  DatapackConfig,
  FarmSchematic,
  GeneratedFile,
  VERSION_TARGETS,
  VoxelBlock,
} from '../types/datapack';

function sanitizeNamespace(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (!cleaned) return 'ironfarm';
  return /^[0-9]/.test(cleaned) ? `dp_${cleaned}` : cleaned;
}

function fmtRel(n: number): string {
  return n === 0 ? '~' : `~${n}`;
}

function escapeSnbt(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00d7/g, 'x')
    .replace(/\u00b7/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim();
}

function toAscii(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00d7/g, 'x')
    .replace(/\u00b7/g, '-')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function buildLootCountEntry(
  itemId: string,
  min: number,
  max: number,
  use26_3Schema: boolean,
): Record<string, unknown> {
  if (min === 1 && max === 1) {
    return {
      type: 'minecraft:item',
      name: itemId,
    };
  }
  const count =
    min === max
      ? min
      : {
          type: 'minecraft:uniform',
          min,
          max,
        };
  if (use26_3Schema) {
    return {
      type: 'minecraft:item',
      name: itemId,
      modifier: {
        type: 'minecraft:set_count',
        count,
      },
    };
  }
  return {
    type: 'minecraft:item',
    name: itemId,
    functions: [
      {
        function: 'minecraft:set_count',
        count,
      },
    ],
  };
}

function blockPlacementPriority(blk: VoxelBlock): number {
  if (blk.id === 'minecraft:water' || blk.id === 'minecraft:lava') return 6;
  if (blk.id === 'minecraft:oak_wall_sign' || blk.id === 'minecraft:oak_fence_gate') return 5;
  if (blk.id === 'minecraft:red_bed') return 4;
  if (blk.id === 'minecraft:lantern' || blk.id === 'minecraft:torch' || blk.id === 'minecraft:oak_trapdoor') return 3;
  if (blk.id === 'minecraft:hopper' || blk.id === 'minecraft:chest' || blk.id === 'minecraft:barrel' || blk.id === 'minecraft:composter') return 2;
  return 1;
}

/**
 * Greedy X-axis merge for identical blocks on the same Y/Z row so generated
 * mcfunction files are compact, readable, and fast to run in Minecraft.
 */
function compilePlacementCommands(schematic: FarmSchematic): string[] {
  const lines: string[] = [];
  const { originX, originZ } = schematic;

  // Group blocks by placement priority tier so attachments/fluids never break
  const tiers = new Map<number, VoxelBlock[]>();
  for (const blk of schematic.blocks) {
    // Skip flowing water levels — Minecraft spreads water automatically from source blocks
    if (blk.id === 'minecraft:water' && blk.state?.includes('level=')) continue;
    const tier = blockPlacementPriority(blk);
    const list = tiers.get(tier) ?? [];
    list.push(blk);
    tiers.set(tier, list);
  }

  const tierLabels: Record<number, string> = {
    1: '# Stage 1: Structural frame, platforms, and glass containment',
    2: '# Stage 2: Collection hoppers, chests, barrels, and composters',
    3: '# Stage 3: Retainers, shutters, and perimeter lighting',
    4: '# Stage 4: Villager beds (head and foot halves aligned)',
    5: '# Stage 5: Lava blade retainers (signs and open fence gates)',
    6: '# Stage 6: Water streams and kill fluid',
  };

  for (const tier of [1, 2, 3, 4, 5, 6]) {
    const items = tiers.get(tier);
    if (!items || items.length === 0) continue;

    lines.push('');
    lines.push(tierLabels[tier]);

    // Sort by y, z, x for deterministic X-run compression
    items.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);

    let i = 0;
    while (i < items.length) {
      const start = items[i];
      const fullId = `${start.id}${start.state ?? ''}`;
      let end = start;

      // Do not merge beds or directional chests so halves stay distinct
      const allowMerge = start.id !== 'minecraft:red_bed' && start.id !== 'minecraft:chest';
      if (allowMerge) {
        while (
          i + 1 < items.length &&
          items[i + 1].y === start.y &&
          items[i + 1].z === start.z &&
          items[i + 1].x === end.x + 1 &&
          `${items[i + 1].id}${items[i + 1].state ?? ''}` === fullId
        ) {
          end = items[i + 1];
          i++;
        }
      }

      const rx1 = fmtRel(start.x - originX);
      const ry = fmtRel(start.y);
      const rz = fmtRel(start.z - originZ);

      if (end.x !== start.x) {
        const rx2 = fmtRel(end.x - originX);
        lines.push(`fill ${rx1} ${ry} ${rz} ${rx2} ${ry} ${rz} ${fullId} replace`);
      } else {
        lines.push(`setblock ${rx1} ${ry} ${rz} ${fullId} replace`);
      }
      i++;
    }
  }

  return lines;
}

export function generateDatapackFiles(
  config: DatapackConfig,
  schematic: FarmSchematic,
): GeneratedFile[] {
  const ns = sanitizeNamespace(config.namespace);
  const target = VERSION_TARGETS[config.targetVersion];
  const files: GeneratedFile[] = [];

  // 1. pack.mcmeta (Modern Java 26+ format range syntax, pure ASCII description)
  const rawDesc = config.description.trim() || `${config.packName} for Minecraft Java 26+`;
  const packMcmeta = {
    pack: {
      description: toAscii(rawDesc),
      min_format: target.minFormat,
      max_format: target.maxFormat,
    },
  };
  files.push({
    path: 'pack.mcmeta',
    content: JSON.stringify(packMcmeta, null, 2),
    language: 'json',
    description: `Declares Java ${target.shortLabel} compatibility using min_format / max_format (${target.formatDisplay}).`,
    category: 'meta',
  });

  // 2. Minecraft namespace load & tick function tags
  files.push({
    path: 'data/minecraft/tags/function/load.json',
    content: JSON.stringify({ values: [`${ns}:load`] }, null, 2),
    language: 'json',
    description: 'Registers the setup function to run automatically on /reload or world load.',
    category: 'tag',
  });

  files.push({
    path: 'data/minecraft/tags/function/tick.json',
    content: JSON.stringify({ values: [`${ns}:tick`] }, null, 2),
    language: 'json',
    description: 'Registers the lightweight tick dispatcher (runs 20 times per second).',
    category: 'tag',
  });

  // 3. load.mcfunction
  const cycleTicks =
    config.mode === 'passive_engine'
      ? config.passiveTier === 'standard'
        ? 450 // ~22.5s per drop cycle
        : config.passiveTier === 'overclocked'
          ? 200 // 10s
          : 100 // 5s
      : 200;

  const safePackName = escapeSnbt(config.packName.trim() || 'Ironworks Foundry') || 'Ironworks Foundry';
  const asciiTargetShort = toAscii(target.shortLabel);
  const asciiTargetLabel = toAscii(target.label);
  const asciiFormat = toAscii(target.formatDisplay);
  const asciiFootprint = toAscii(schematic.chunkFootprint);

  const loadLines: string[] = [
    `# ${safePackName} - Load Initialization`,
    `# Target: Minecraft ${asciiTargetLabel} (Data Pack Format ${asciiFormat})`,
    `# Namespace: ${ns}`,
    '',
    `scoreboard objectives add ${ns}.state dummy {text:"Iron Farm State"}`,
    `scoreboard objectives add ${ns}.timer dummy {text:"Cycle Timer"}`,
    `scoreboard objectives add ${ns}.total dummy {text:"Cycles Completed"}`,
    `scoreboard objectives add ${ns}.paused dummy {text:"Paused Flag"}`,
  ];

  if (config.includeTriggerMenu) {
    loadLines.push(`scoreboard objectives add ${ns}.menu trigger {text:"Iron Farm Menu"}`);
    loadLines.push(`scoreboard players enable @a ${ns}.menu`);
  }

  loadLines.push('');
  loadLines.push('# Initialize default timer if unset');
  loadLines.push(`execute unless score #interval ${ns}.timer matches 1.. run scoreboard players set #interval ${ns}.timer ${cycleTicks}`);
  loadLines.push(`execute unless score #active ${ns}.state matches 0.. run scoreboard players set #active ${ns}.state 0`);
  loadLines.push(`execute unless score #paused ${ns}.paused matches 0.. run scoreboard players set #paused ${ns}.paused 0`);
  loadLines.push('');
  loadLines.push('# Welcome message using Java 26+ SNBT text components');
  loadLines.push(
    `tellraw @a [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Loaded ",color:"gray"},{text:"${safePackName}",color:"white",bold:true},{text:" (${asciiTargetShort}). ",color:"gray"},{text:"[Build Here]",color:"aqua",underlined:true,click_event:{action:"run_command",command:"/function ${ns}:build"},hover_event:{action:"show_text",value:{text:"Construct the iron farm centered at your feet",color:"yellow"}}}${
      config.includeTriggerMenu
        ? `,{text:" "},{text:"[Menu]",color:"green",underlined:true,click_event:{action:"run_command",command:"/trigger ${ns}.menu set 1"},hover_event:{action:"show_text",value:{text:"Open farm status and controls",color:"green"}}}`
        : ''
    }]`,
  );

  files.push({
    path: `data/${ns}/function/load.mcfunction`,
    content: loadLines.join('\n'),
    language: 'mcfunction',
    description: 'Creates scoreboard objectives, enables non-OP triggers, and sends a clickable setup message.',
    category: 'function',
  });

  // 4. tick.mcfunction
  const tickLines: string[] = [
    `# ${safePackName} - Lightweight Tick Loop`,
    '# Zero idle entity scanning: only acts when a farm anchor exists.',
    '',
  ];

  if (config.includeTriggerMenu) {
    tickLines.push(`# Handle player /trigger ${ns}.menu requests`);
    tickLines.push(`execute as @a[scores={${ns}.menu=1..}] run function ${ns}:menu_dispatch`);
    tickLines.push('');
  }

  if (config.mode === 'passive_engine') {
    tickLines.push(`# Passive Foundry Core production loop`);
    tickLines.push(`execute if score #paused ${ns}.paused matches 1 run return 0`);
    tickLines.push(`execute unless entity @e[type=minecraft:marker,tag=${ns}_core] run return 0`);
    tickLines.push('');
    tickLines.push(`scoreboard players add #tick ${ns}.timer 1`);
    tickLines.push(`execute if score #tick ${ns}.timer < #interval ${ns}.timer run return 0`);
    tickLines.push(`scoreboard players set #tick ${ns}.timer 0`);
    tickLines.push('');
    tickLines.push(`# Insert generated iron ingots & optional poppies into the hopper beneath the core`);
    tickLines.push(`execute at @e[type=minecraft:marker,tag=${ns}_core] run function ${ns}:produce_cycle`);
  } else {
    tickLines.push(`# Villager-powered iron farms run on native Java spawning mechanics.`);
    tickLines.push(`# Optional heartbeat keeps chunk anchor particle feedback tidy every 5 seconds.`);
    if (config.includeParticles) {
      tickLines.push(`execute unless entity @e[type=minecraft:marker,tag=${ns}_anchor] run return 0`);
      tickLines.push(`scoreboard players add #hb ${ns}.timer 1`);
      tickLines.push(`execute if score #hb ${ns}.timer matches 100.. run scoreboard players set #hb ${ns}.timer 0`);
      tickLines.push(`execute if score #hb ${ns}.timer matches 0 at @e[type=minecraft:marker,tag=${ns}_anchor] run particle minecraft:flame ~ ~5 ~ 0.6 0.3 0.6 0.01 3 normal`);
    } else {
      tickLines.push('# Particle heartbeat disabled in configuration.');
    }
  }

  files.push({
    path: `data/${ns}/function/tick.mcfunction`,
    content: tickLines.join('\n'),
    language: 'mcfunction',
    description:
      config.mode === 'passive_engine'
        ? 'Drives the lag-free Foundry Core drop timer and non-OP trigger menu.'
        : 'Handles optional trigger menu and gentle anchor particle feedback.',
    category: 'function',
  });

  // 5. Passive engine drop cycle + loot table
  if (config.mode === 'passive_engine') {
    const isUniversal = config.targetVersion === 'universal_26';
    const ingotMin = config.lootMultiplier === 1 ? 1 : config.lootMultiplier;
    const ingotMax = config.lootMultiplier === 1 ? 2 : config.lootMultiplier * 2;
    const use26_3 = target.uses26_3LootSchema;

    // On Universal 26.1-26.4, omit functions/modifier completely so the table parses cleanly in ALL 26.x releases!
    const dropLoot: Record<string, unknown> = {
      type: 'minecraft:chest',
      pools: [
        {
          rolls: isUniversal ? config.lootMultiplier : 1,
          entries: [
            buildLootCountEntry(
              'minecraft:iron_ingot',
              isUniversal ? 1 : ingotMin,
              isUniversal ? 1 : ingotMax,
              use26_3,
            ),
          ],
        },
        ...(!config.includePoppyFilter
          ? [
              {
                rolls: 1,
                entries: [
                  buildLootCountEntry('minecraft:poppy', 1, 1, use26_3),
                ],
              },
            ]
          : [
              {
                rolls: 1,
                entries: [
                  buildLootCountEntry('minecraft:bone_meal', 1, 1, use26_3),
                ],
              },
            ]),
      ],
    };

    files.push({
      path: `data/${ns}/loot_table/foundry_drop.json`,
      content: JSON.stringify(dropLoot, null, 2),
      language: 'json',
      description: isUniversal
        ? 'Schema-neutral loot table compatible with Java 26.1 through 26.4 (uses rolls for multipliers).'
        : `Loot table using Java ${target.shortLabel} (${use26_3 ? 'modifier' : 'functions'}) schema.`,
      category: 'loot_table',
    });

    const produceLines = [
      `# Runs at each ${ns}_core marker every cycle`,
      `loot insert ~ ~-1 ~ loot ${ns}:foundry_drop`,
      `scoreboard players add #cycles ${ns}.total 1`,
      ...(config.includeParticles
        ? [
            'particle minecraft:lava ~ ~1 ~ 0.15 0.1 0.15 0.02 2 normal',
            'particle minecraft:smoke ~ ~1 ~ 0.18 0.15 0.18 0.01 3 normal',
            'playsound minecraft:block.anvil.place block @a[distance=..12] ~ ~ ~ 0.12 1.8',
          ]
        : []),
    ];
    files.push({
      path: `data/${ns}/function/produce_cycle.mcfunction`,
      content: produceLines.join('\n'),
      language: 'mcfunction',
      description: 'Inserts generated iron ingots into the vault hopper with optional forge audio/particles.',
      category: 'function',
    });
  }

  // 6. build.mcfunction (Compiled directly from the single-source-of-truth schematic!)
  const { width, height, depth, originX, originZ } = schematic;
  const minX = -originX;
  const maxX = width - 1 - originX;
  const minZ = -originZ;
  const maxZ = depth - 1 - originZ;

  const buildLines: string[] = [
    `# ${safePackName} - Auto-Builder Schematic`,
    `# Footprint: ${width} (X) x ${height} (Y) x ${depth} (Z) - centered at player feet (~ ~ ~)`,
    `# Est. Output: ~${schematic.estimatedRatePerHour} iron ingots/hr`,
    '',
    '# Remove any previous anchor marker at this exact spot',
    `kill @e[type=minecraft:marker,tag=${ns}_anchor,distance=..2]`,
    ...(config.mode === 'passive_engine'
      ? [`kill @e[type=minecraft:marker,tag=${ns}_core,distance=..2]`]
      : []),
    '',
    '# Stage 0: Clear build envelope',
    `fill ${fmtRel(minX)} ~ ${fmtRel(minZ)} ${fmtRel(maxX)} ${fmtRel(height)} ${fmtRel(maxZ)} minecraft:air replace`,
    ...compilePlacementCommands(schematic),
    '',
    '# Place anchor marker at exact integer block coordinates for safe fill cleanup',
    `summon minecraft:marker ~ ~ ~ {Tags:["${ns}_anchor","${ns}_entity"]}`,
  ];

  if (config.mode === 'passive_engine') {
    buildLines.push(
      `summon minecraft:marker ~ ~2 ~ {Tags:["${ns}_core","${ns}_entity"]}`,
    );
  }

  if (config.includeForceLoad) {
    buildLines.push('');
    buildLines.push('# Keep farm chunks loaded while exploring');
    buildLines.push(`forceload add ${fmtRel(minX)} ${fmtRel(minZ)} ${fmtRel(maxX)} ${fmtRel(maxZ)}`);
  }

  if (config.mode !== 'passive_engine') {
    buildLines.push('');
    buildLines.push('# Populate villagers and scare zombie(s) inside the sealed chambers');
    buildLines.push(`function ${ns}:populate`);
  }

  buildLines.push('');
  buildLines.push(`scoreboard players set #active ${ns}.state 1`);

  if (config.includeAdvancement) {
    buildLines.push(`advancement grant @p only ${ns}:deploy_farm`);
  }

  buildLines.push(
    `tellraw @a [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Built ${safePackName} (${width}x${height}x${depth}). ",color:"green"},{text:"Est. ~${schematic.estimatedRatePerHour} ingots/hr.",color:"gray"}]`,
  );

  files.push({
    path: `data/${ns}/function/build.mcfunction`,
    content: buildLines.join('\n'),
    language: 'mcfunction',
    description: `Constructs the exact ${width}×${height}×${depth} iron farm schematic at your position.`,
    category: 'function',
  });

  // 7. populate.mcfunction (for villager-powered modes)
  if (config.mode !== 'passive_engine') {
    const popLines: string[] = [
      `# Spawns required villagers and zombie(s) into their exact blueprint chambers.`,
      `# PersistenceRequired:1b ensures they never despawn when players leave.`,
      '',
    ];

    for (const ent of schematic.entities) {
      if (ent.type === 'marker') continue;
      const rx = ent.x - originX;
      const ry = ent.y;
      const rz = ent.z - originZ;
      const pos = `${rx === 0 ? '~' : `~${rx}`} ~${ry.toFixed(2)} ${rz === 0 ? '~' : `~${rz}`}`;
      if (ent.type === 'villager') {
        popLines.push(
          `summon minecraft:villager ${pos} {PersistenceRequired:1b,Tags:["${ns}_entity","${ns}_villager"],VillagerData:{profession:"minecraft:${ent.profession ?? 'toolsmith'}",level:1,type:"minecraft:plains"}}`,
        );
      } else if (ent.type === 'zombie') {
        popLines.push(
          `summon minecraft:zombie ${pos} {PersistenceRequired:1b,CanPickUpLoot:0b,Tags:["${ns}_entity","${ns}_zombie"],CustomName:{text:"${escapeSnbt(ent.label)}",color:"green"},equipment:{head:{id:"minecraft:iron_helmet",count:1}}}`,
        );
      }
    }

    popLines.push('');
    popLines.push(
      `tellraw @a [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Populated ${schematic.villagerCount} villagers and ${schematic.zombieCount} zombie(s).",color:"white"}]`,
    );

    files.push({
      path: `data/${ns}/function/populate.mcfunction`,
      content: popLines.join('\n'),
      language: 'mcfunction',
      description: 'Summons persistent villagers and helmeted scare zombies into the exact pods.',
      category: 'function',
    });
  }

  // 8. remove.mcfunction (strictly integer block_pos coordinates for /fill)
  const removeLines: string[] = [
    `# Cleanly removes the farm volume, anchored entities, and chunk loaders`,
    `execute at @e[type=minecraft:marker,tag=${ns}_anchor] run fill ${fmtRel(minX)} ~ ${fmtRel(minZ)} ${fmtRel(maxX)} ${fmtRel(height)} ${fmtRel(maxZ)} minecraft:air replace`,
    ...(config.includeForceLoad
      ? [
          `execute at @e[type=minecraft:marker,tag=${ns}_anchor] run forceload remove ${fmtRel(minX)} ${fmtRel(minZ)} ${fmtRel(maxX)} ${fmtRel(maxZ)}`,
        ]
      : []),
    `kill @e[tag=${ns}_entity]`,
    `scoreboard players set #active ${ns}.state 0`,
    `tellraw @a [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Removed farm structure and cleaned up entities.",color:"yellow"}]`,
  ];

  files.push({
    path: `data/${ns}/function/remove.mcfunction`,
    content: removeLines.join('\n'),
    language: 'mcfunction',
    description: 'Clears the built structure, kills tagged farm entities, and releases forceloaded chunks.',
    category: 'function',
  });

  // 9. Optional non-OP trigger menu
  if (config.includeTriggerMenu) {
    const dispatchLines = [
      `# Dispatches non-OP /trigger ${ns}.menu choices`,
      `execute if score @s ${ns}.menu matches 1 run function ${ns}:menu_status`,
      `execute if score @s ${ns}.menu matches 2 run function ${ns}:menu_toggle_pause`,
      `execute if score @s ${ns}.menu matches 3 run scoreboard players set #cycles ${ns}.total 0`,
      `execute if score @s ${ns}.menu matches 3 run tellraw @s [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Cycle counter reset to 0.",color:"gray"}]`,
      `scoreboard players set @s ${ns}.menu 0`,
      `scoreboard players enable @s ${ns}.menu`,
    ];
    files.push({
      path: `data/${ns}/function/menu_dispatch.mcfunction`,
      content: dispatchLines.join('\n'),
      language: 'mcfunction',
      description: 'Routes /trigger selections and immediately re-enables the trigger for the player.',
      category: 'function',
    });

    const statusLines = [
      `tellraw @s [{text:"\\n--- ${safePackName} Status ---\\n",color:"gold",bold:true},{text:"Target: ",color:"gray"},{text:"Minecraft ${asciiTargetShort}\\n",color:"white"},{text:"Est. Rate: ",color:"gray"},{text:"~${schematic.estimatedRatePerHour} iron/hr\\n",color:"aqua"},{text:"Footprint: ",color:"gray"},{text:"${asciiFootprint}\\n",color:"white"},{text:"State: ",color:"gray"},{score:{name:"#active",objective:"${ns}.state"},color:"green"},{text:"  Paused: ",color:"gray"},{score:{name:"#paused",objective:"${ns}.paused"},color:"yellow"},{text:"\\n"},{text:"[Toggle Pause]",color:"yellow",underlined:true,click_event:{action:"run_command",command:"/trigger ${ns}.menu set 2"},hover_event:{action:"show_text",value:{text:"Pause or resume passive timer",color:"yellow"}}},{text:"   "},{text:"[Reset Counter]",color:"gray",underlined:true,click_event:{action:"run_command",command:"/trigger ${ns}.menu set 3"}}]`,
    ];
    files.push({
      path: `data/${ns}/function/menu_status.mcfunction`,
      content: statusLines.join('\n'),
      language: 'mcfunction',
      description: 'Displays clickable farm diagnostics directly in chat without requiring OP.',
      category: 'function',
    });

    const toggleLines = [
      `scoreboard players set #next ${ns}.paused 0`,
      `execute if score #paused ${ns}.paused matches 0 store result score #next ${ns}.paused run scoreboard players set #paused ${ns}.paused 1`,
      `execute if score #next ${ns}.paused matches 1 run tellraw @s [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Farm timer paused.",color:"yellow"}]`,
      `execute if score #next ${ns}.paused matches 1 run return 0`,
      `scoreboard players set #paused ${ns}.paused 0`,
      `tellraw @s [{text:"[Ironworks] ",color:"gold",bold:true},{text:"Farm timer resumed.",color:"green"}]`,
    ];
    files.push({
      path: `data/${ns}/function/menu_toggle_pause.mcfunction`,
      content: toggleLines.join('\n'),
      language: 'mcfunction',
      description: 'Toggles the paused scoreboard flag used by the generator loop.',
      category: 'function',
    });
  }

  // 10. Optional survival crafting recipe (minimal Java 26+ flat-key syntax)
  if (config.includeRecipe) {
    const recipe = {
      type: 'minecraft:crafting_shaped',
      category: 'redstone',
      pattern: ['IGI', 'HCH', 'BBB'],
      key: {
        I: 'minecraft:iron_block',
        G: 'minecraft:glass',
        H: 'minecraft:hopper',
        C: 'minecraft:blast_furnace',
        B: 'minecraft:stone_bricks',
      },
      result: {
        id: 'minecraft:paper',
        count: 1,
        components: {
          'minecraft:item_name': `${toAscii(config.packName.trim() || 'Ironworks Foundry')} Blueprint`,
          'minecraft:lore': [
            `Minecraft ${asciiTargetShort} - Est. ~${schematic.estimatedRatePerHour} iron/hr`,
            `Run /function ${ns}:build at desired center`,
          ],
        },
      },
    };
    files.push({
      path: `data/${ns}/recipe/iron_farm_kit.json`,
      content: JSON.stringify(recipe, null, 2),
      language: 'json',
      description: 'Survival crafting recipe using minimal Java 26+ flat-key ingredients and string item components.',
      category: 'recipe',
    });
  }

  // 11. Optional advancement
  if (config.includeAdvancement) {
    const advancement = {
      display: {
        icon: {
          id: 'minecraft:iron_ingot',
        },
        title: toAscii(config.packName.trim() || 'Ironworks Foundry'),
        description: `Deploy an automated iron foundry (~${schematic.estimatedRatePerHour} ingots/hr).`,
        frame: 'goal',
        show_toast: true,
        announce_to_chat: true,
      },
      criteria: {
        built_farm: {
          trigger: 'minecraft:impossible',
        },
      },
      rewards: {
        experience: 120,
      },
    };
    files.push({
      path: `data/${ns}/advancement/deploy_farm.json`,
      content: JSON.stringify(advancement, null, 2),
      language: 'json',
      description: 'Awards a goal advancement and 120 XP when the iron farm is deployed.',
      category: 'advancement',
    });
  }

  // 12. Optional iron_golem loot table override (version-specific schema to avoid 26.3+ load errors)
  if (
    config.lootMultiplier > 1 &&
    config.mode !== 'passive_engine' &&
    config.targetVersion !== 'universal_26'
  ) {
    const minIngots = 3 * config.lootMultiplier;
    const maxIngots = 5 * config.lootMultiplier;
    const lootTable = {
      type: 'minecraft:entity',
      pools: [
        ...(!config.includePoppyFilter
          ? [
              {
                rolls: 1,
                entries: [
                  buildLootCountEntry('minecraft:poppy', 0, 2, target.uses26_3LootSchema),
                ],
              },
            ]
          : []),
        {
          rolls: 1,
          entries: [
            buildLootCountEntry(
              'minecraft:iron_ingot',
              minIngots,
              maxIngots,
              target.uses26_3LootSchema,
            ),
          ],
        },
      ],
    };
    files.push({
      path: 'data/minecraft/loot_table/entities/iron_golem.json',
      content: JSON.stringify(lootTable, null, 2),
      language: 'json',
      description: `Overrides iron golem drops to ${minIngots}–${maxIngots} ingots using Java ${target.shortLabel} (${target.uses26_3LootSchema ? 'modifier' : 'functions'}) schema.`,
      category: 'loot_table',
    });
  }

  // 13. README.txt
  const readme = [
    `${config.packName} — Minecraft Java ${target.shortLabel} Datapack`,
    '============================================================',
    `Author: ${config.author || 'Ironworks'}`,
    `Namespace: ${ns}`,
    `Pack Format Range: ${target.formatDisplay}`,
    `Farm Mode: ${config.mode === 'auto_builder' ? `Auto-Builder (${config.scale})` : config.mode === 'compact_core' ? 'Compact Core' : `Passive Foundry (${config.passiveTier})`}`,
    `Footprint: ${width} (X) x ${height} (Y) x ${depth} (Z)`,
    `Estimated Rate: ~${schematic.estimatedRatePerHour.toLocaleString()} iron ingots/hr`,
    '',
    'INSTALLATION',
    '------------',
    '1. Copy this .zip file directly into:',
    '   .minecraft/saves/<YourWorld>/datapacks/',
    '   (On a multiplayer server: <server_root>/world/datapacks/)',
    '2. Load the world or run: /reload',
    '3. Verify with: /datapack list',
    '',
    'IN-GAME COMMANDS',
    '----------------',
    `Build farm at your feet:     /function ${ns}:build`,
    ...(config.mode !== 'passive_engine'
      ? [`Re-populate mobs only:       /function ${ns}:populate`]
      : []),
    `Remove farm & cleanup:       /function ${ns}:remove`,
    ...(config.includeTriggerMenu
      ? [`Open status menu (non-OP):   /trigger ${ns}.menu set 1`]
      : []),
    '',
    'NOTES',
    '-----',
    '- Stand on flat ground with clear overhead air before running build.',
    '- The farm center is anchored at your feet (~ ~ ~) facing South (+Z) chest output.',
    ...(config.includeForceLoad
      ? ['- Chunk force-loading is enabled automatically on build and released on remove.']
      : ['- Keep the farm chunks loaded via spawn chunks, player AFK, or a portal loader.']),
    ...(config.mode !== 'passive_engine'
      ? [
          '- Ensure no other beds or villages exist within 20 blocks to avoid spawn interference.',
          '- Villagers need one brief night sleep cycle before spawning their first iron golem.',
        ]
      : ['- The Passive Foundry inserts iron directly into the hopper beneath the core marker.']),
  ].join('\n');

  files.push({
    path: 'README.txt',
    content: readme,
    language: 'text',
    description: 'Plain-text installation instructions, coordinates, and troubleshooting checklist.',
    category: 'docs',
  });

  return files;
}
