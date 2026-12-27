import { GeneratedFile } from '../types/datapack';

export interface ValidationIssue {
  file: string;
  severity: 'error' | 'warning';
  message: string;
}

const VALID_PARTICLE_IDS = new Set([
  'minecraft:flame',
  'minecraft:smoke',
  'minecraft:lava',
  'minecraft:end_rod',
  'minecraft:happy_villager',
  'minecraft:crit',
  'minecraft:cloud',
  'minecraft:item',
  'minecraft:block',
  'minecraft:dust',
]);

/**
 * Validates generated datapack files against strict Minecraft Java 26.1–26.4 rules
 * before the user downloads the ZIP archive.
 */
export function validateDatapackFiles(files: GeneratedFile[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const paths = new Set(files.map((f) => f.path));

  if (!paths.has('pack.mcmeta')) {
    issues.push({
      file: 'pack.mcmeta',
      severity: 'error',
      message: 'Missing root pack.mcmeta manifest.',
    });
  }

  for (const file of files) {
    if (file.language === 'json' || file.language === 'mcfunction') {
      if (/[^\x09\x0A\x0D\x20-\x7E]/.test(file.content)) {
        issues.push({
          file: file.path,
          severity: 'error',
          message: 'Contains non-ASCII characters.',
        });
      }
    }

    if (file.language === 'json') {
      try {
        const parsed = JSON.parse(file.content);
        if (file.path === 'pack.mcmeta') {
          const pack = parsed?.pack;
          if (!pack || pack.min_format === undefined || pack.max_format === undefined) {
            issues.push({
              file: file.path,
              severity: 'error',
              message: 'pack.mcmeta must define min_format and max_format for Java 26+.',
            });
          }
          if ('supported_formats' in (pack ?? {})) {
            issues.push({
              file: file.path,
              severity: 'error',
              message: 'Legacy supported_formats is forbidden for format >= 65.',
            });
          }
        }
      } catch {
        issues.push({
          file: file.path,
          severity: 'error',
          message: 'Invalid JSON syntax.',
        });
      }
    }

    if (file.language === 'mcfunction') {
      const lines = file.content.split('\n');
      lines.forEach((raw, idx) => {
        const line = raw.trim();
        if (!line || line.startsWith('#')) return;

        // Check /fill for illegal fractional block_pos coordinates
        const fillMatch = line.match(/\bfill\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/);
        if (fillMatch) {
          for (let i = 1; i <= 6; i++) {
            if (fillMatch[i].includes('.')) {
              issues.push({
                file: file.path,
                severity: 'error',
                message: `Line ${idx + 1}: fill uses non-integer coordinate "${fillMatch[i]}".`,
              });
            }
          }
        }

        // Check scoreboard objectives add display names use text component objects
        const objMatch = line.match(/^scoreboard\s+objectives\s+add\s+\S+\s+\S+\s+"[^"]*"$/);
        if (objMatch) {
          issues.push({
            file: file.path,
            severity: 'error',
            message: `Line ${idx + 1}: scoreboard display name should use {text:"..."}.`,
          });
        }

        // Check particle ID validity
        const particleMatch = line.match(/\bparticle\s+(minecraft:[a-z_]+)/);
        if (particleMatch && !VALID_PARTICLE_IDS.has(particleMatch[1])) {
          issues.push({
            file: file.path,
            severity: 'error',
            message: `Line ${idx + 1}: invalid or unsupported particle ID "${particleMatch[1]}".`,
          });
        }
      });
    }
  }

  return issues;
}
