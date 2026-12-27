import JSZip from 'jszip';
import { DatapackConfig, GeneratedFile } from '../types/datapack';
import { getPackIconBlob } from './packIcon';

export async function downloadDatapackZip(
  config: DatapackConfig,
  files: GeneratedFile[],
): Promise<string> {
  const zip = new JSZip();

  for (const file of files) {
    zip.file(file.path, file.content, {
      createFolders: false,
    });
  }

  const iconBlob = await getPackIconBlob(config.mode);
  if (iconBlob) {
    const iconBytes = new Uint8Array(await iconBlob.arrayBuffer());
    zip.file('pack.png', iconBytes, {
      binary: true,
      createFolders: false,
    });
  }

  const safeNs = config.namespace.replace(/[^a-z0-9_]/g, '') || 'ironfarm';
  const versionSuffix =
    config.targetVersion === '26_1'
      ? 'mc26.1'
      : config.targetVersion === '26_2'
        ? 'mc26.2'
        : config.targetVersion === '26_3'
          ? 'mc26.3'
          : config.targetVersion === '26_4'
            ? 'mc26.4'
            : 'mc26.1-26.4';
  const filename = `${safeNs}_${versionSuffix}.zip`;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
    mimeType: 'application/zip',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}
