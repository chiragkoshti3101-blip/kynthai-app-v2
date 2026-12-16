/**
 * Upload type binding + archive inspection (M10).
 *
 * Magic bytes, declared MIME, and filename extension must all agree —
 * previously each was checked (or not) in isolation, so e.g. a ZIP named
 * .pdf with a PDF MIME, or an HTML file as text/plain, could pass.
 * ZIP archives are inspected via the central directory before storage:
 * entry count, total uncompressed size, compression ratio (zip bombs),
 * path traversal, nested archives, and executable/script entries are all
 * rejected. Per-type size caps replace the blanket 50 MB.
 */

export interface UploadTypeSpec {
  mime: string;
  extensions: string[];
  maxBytes: number;
}

const MB = 1024 * 1024;

export const UPLOAD_TYPES: Record<string, UploadTypeSpec> = {
  pdf: { mime: 'application/pdf', extensions: ['pdf'], maxBytes: 10 * MB },
  jpeg: { mime: 'image/jpeg', extensions: ['jpg', 'jpeg'], maxBytes: 10 * MB },
  png: { mime: 'image/png', extensions: ['png'], maxBytes: 10 * MB },
  tiff: { mime: 'image/tiff', extensions: ['tif', 'tiff'], maxBytes: 25 * MB },
  dicom: { mime: 'application/dicom', extensions: ['dcm', 'dicom'], maxBytes: 50 * MB },
  zip: { mime: 'application/zip', extensions: ['zip'], maxBytes: 20 * MB },
  text: { mime: 'text/plain', extensions: ['txt'], maxBytes: 1 * MB },
};

export type DetectedUploadType = keyof typeof UPLOAD_TYPES;

/** Detect the real type from magic bytes; null when unrecognized. */
export function detectUploadType(buffer: Buffer): DetectedUploadType | null {
  if (buffer.length < 4) return null;
  const b = buffer;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf'; // %PDF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (
    (b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00) ||
    (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a)
  ) {
    return 'tiff';
  }
  if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07)) {
    return 'zip'; // PK\x03\x04, empty archive PK\x05\x06, spanned PK\x07\x08
  }
  if (
    buffer.length >= 132 &&
    b[128] === 0x44 && b[129] === 0x49 && b[130] === 0x43 && b[131] === 0x4d
  ) {
    return 'dicom'; // DICM at offset 128
  }
  return null;
}

export function fileExtension(filename: string): string {
  const base = filename.replace(/^.*[\\/]/, '');
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

export interface UploadValidationResult {
  ok: boolean;
  detected: DetectedUploadType | null;
  /** Canonical extension to store under (never the raw client extension). */
  canonicalExtension: string | null;
  error?: string;
  code?: string;
}

/**
 * Validate magic ↔ MIME ↔ extension binding and per-type size cap.
 * `allowed` restricts which detected types this endpoint accepts.
 */
export function validateUploadBinding(input: {
  buffer: Buffer;
  declaredMime: string;
  filename: string;
  allowed: DetectedUploadType[];
}): UploadValidationResult {
  const { buffer, declaredMime, filename, allowed } = input;
  const ext = fileExtension(filename);
  let detected = detectUploadType(buffer);

  // Plain text has no magic; it is only accepted when explicitly allowed
  // and the bytes are clean UTF-8 text (no NULs, no markup/script).
  if (!detected && allowed.includes('text') && declaredMime === 'text/plain') {
    if (isCleanPlainText(buffer)) detected = 'text';
  }

  if (!detected || !allowed.includes(detected)) {
    return {
      ok: false,
      detected,
      canonicalExtension: null,
      error: 'File content does not match an allowed type.',
      code: 'UPLOAD_TYPE_MISMATCH',
    };
  }

  const spec = UPLOAD_TYPES[detected]!;
  if (declaredMime !== spec.mime) {
    return {
      ok: false,
      detected,
      canonicalExtension: null,
      error: 'Declared file type does not match file content.',
      code: 'UPLOAD_TYPE_MISMATCH',
    };
  }
  if (!spec.extensions.includes(ext)) {
    return {
      ok: false,
      detected,
      canonicalExtension: null,
      error: 'File extension does not match file content.',
      code: 'UPLOAD_TYPE_MISMATCH',
    };
  }
  if (buffer.length > spec.maxBytes) {
    return {
      ok: false,
      detected,
      canonicalExtension: null,
      error: `File too large for this type (max ${Math.round(spec.maxBytes / MB)} MB).`,
      code: 'UPLOAD_TOO_LARGE',
    };
  }
  return { ok: true, detected, canonicalExtension: spec.extensions[0]! };
}

export function isCleanPlainText(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return false;
  }
  const head = text.slice(0, 4096).toLowerCase();
  // Plain substring checks (no HTML-filtering regexp): any markup opener
  // means this is not clean plain text.
  for (const tag of ['<html', '<script', '<svg', '<iframe', '<body', '<head', '<!doctype']) {
    if (head.includes(tag)) return false;
  }
  if (head.startsWith('#!')) return false; // shebang script
  return true;
}

// ── ZIP central-directory inspection ───────────────────────────────────────

export interface ZipInspection {
  ok: boolean;
  entries: number;
  totalUncompressed: number;
  error?: string;
  code?: string;
}

const ZIP_MAX_ENTRIES = 200;
const ZIP_MAX_UNCOMPRESSED = 100 * MB;
const ZIP_MAX_RATIO = 100;
const ZIP_ALLOWED_ENTRY_EXT = new Set([
  'pdf', 'jpg', 'jpeg', 'png', 'tif', 'tiff', 'dcm', 'dicom', 'txt', 'json', 'xml',
]);
const ZIP_BLOCKED_ENTRY_EXT = new Set([
  'exe', 'dll', 'so', 'dylib', 'sh', 'bash', 'bat', 'cmd', 'ps1', 'js', 'mjs',
  'jar', 'war', 'zip', 'rar', '7z', 'gz', 'tar', 'html', 'htm', 'svg', 'php',
  'py', 'rb', 'pl', 'com', 'scr', 'msi', 'apk', 'dex', 'class',
]);

/**
 * Inspect a ZIP via its End-Of-Central-Directory + central directory.
 * No decompression: sizes/ratios come from directory metadata, which is
 * what a zip bomb must also declare to be extractable.
 */
export function inspectZipArchive(buffer: Buffer): ZipInspection {
  const fail = (error: string): ZipInspection => ({
    ok: false,
    entries: 0,
    totalUncompressed: 0,
    error,
    code: 'UPLOAD_ARCHIVE_REJECTED',
  });

  // EOCD is at least 22 bytes, comment up to 64 KiB.
  const searchFrom = Math.max(0, buffer.length - (22 + 65536));
  let eocd = -1;
  for (let i = buffer.length - 22; i >= searchFrom; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return fail('Archive is malformed.');
  const totalEntries = buffer.readUInt16LE(eocd + 10);
  const cdSize = buffer.readUInt32LE(eocd + 12);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  if (totalEntries > ZIP_MAX_ENTRIES) return fail('Archive contains too many files.');
  if (cdOffset + cdSize > buffer.length) return fail('Archive is malformed.');

  let offset = cdOffset;
  let totalUncompressed = 0;
  for (let n = 0; n < totalEntries; n++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      return fail('Archive is malformed.');
    }
    const compressed = buffer.readUInt32LE(offset + 20);
    const uncompressed = buffer.readUInt32LE(offset + 24);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');
    offset += 46 + nameLen + extraLen + commentLen;

    if (!name || name.endsWith('/')) continue; // directory entry
    // Path traversal / absolute paths / drive letters.
    if (name.includes('..') || name.startsWith('/') || name.startsWith('\\') || /^[a-zA-Z]:/.test(name)) {
      return fail('Archive contains an unsafe file path.');
    }
    const ext = fileExtension(name);
    if (ZIP_BLOCKED_ENTRY_EXT.has(ext) || !ZIP_ALLOWED_ENTRY_EXT.has(ext)) {
      return fail('Archive contains a file type that is not allowed.');
    }
    totalUncompressed += uncompressed;
    if (totalUncompressed > ZIP_MAX_UNCOMPRESSED) {
      return fail('Archive expands to more than the allowed size.');
    }
    if (uncompressed > MB && compressed > 0 && uncompressed / compressed > ZIP_MAX_RATIO) {
      return fail('Archive compression ratio is suspicious.');
    }
  }
  return { ok: true, entries: totalEntries, totalUncompressed };
}

/** Per-user daily upload quota for the documents endpoint (M10). */
export const UPLOAD_DAILY_MAX_FILES = 50;
export const UPLOAD_DAILY_MAX_BYTES = 200 * MB;
