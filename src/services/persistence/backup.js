import { fileToDataUrl } from '../images/canvas.js';

export async function encodeBackupValue(value) {
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return {
      __kitToolBlobBackup: true,
      dataUrl: await fileToDataUrl(value),
      name: typeof File !== 'undefined' && value instanceof File
        ? value.name
        : null,
      lastModified: typeof File !== 'undefined' && value instanceof File
        ? value.lastModified
        : null,
    };
  }

  if (Array.isArray(value)) {
    return Promise.all(value.map(encodeBackupValue));
  }

  if (value && typeof value === 'object') {
    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [
        key,
        await encodeBackupValue(item),
      ])
    );
    return Object.fromEntries(entries);
  }

  return value;
}

export async function decodeBackupValue(value) {
  if (Array.isArray(value)) {
    return Promise.all(value.map(decodeBackupValue));
  }

  if (value && typeof value === 'object') {
    if (value.__kitToolBlobBackup === true) {
      const dataUrl = String(value.dataUrl || '');
      const separator = dataUrl.indexOf(',');
      if (!dataUrl.startsWith('data:') || separator < 0) {
        throw new Error('A backed-up image is not valid');
      }

      const header = dataUrl.slice(0, separator);
      const base64 = dataUrl.slice(separator + 1);
      if (!header.includes(';base64')) {
        throw new Error('A backed-up image uses an unsupported encoding');
      }

      const mimeType = header.slice(5).split(';')[0] || 'application/octet-stream';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }

      const blob = new Blob([bytes], { type: mimeType });
      if (value.name && typeof File !== 'undefined') {
        return new File([blob], value.name, {
          type: mimeType,
          lastModified: Number(value.lastModified) || Date.now(),
        });
      }
      return blob;
    }

    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [
        key,
        await decodeBackupValue(item),
      ])
    );
    return Object.fromEntries(entries);
  }

  return value;
}
