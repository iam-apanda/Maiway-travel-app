/**
 * Prepares a photo on the device before upload: reads when it was taken and
 * shrinks it. Re-encoding through a canvas also drops the photo's metadata,
 * including its GPS location, so where a photo was taken is never uploaded.
 */

/** Longest side of the stored photo, and of its preview in the grid. */
export const FULL_EDGE = 2048;
export const THUMB_EDGE = 480;
/** Matches the bucket's limit in supabase/006_trip_photos.sql. */
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
/** Photos larger than this are refused before decoding, to spare the phone's memory. */
export const MAX_SOURCE_BYTES = 40 * 1024 * 1024;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "YYYY-MM-DDTHH:mm" from a JPEG's EXIF DateTimeOriginal (else DateTime), or undefined.
 * Only reads the first 128 KB, where EXIF lives.
 */
export function readExifDate(buf: ArrayBuffer): string | undefined {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return undefined; // not a JPEG
  let pos = 2;
  while (pos + 4 <= v.byteLength) {
    const marker = v.getUint16(pos);
    const size = v.getUint16(pos + 2);
    if ((marker & 0xff00) !== 0xff00 || size < 2) return undefined;
    // APP1 "Exif\0\0"
    if (marker === 0xffe1 && pos + 10 <= v.byteLength && v.getUint32(pos + 4) === 0x45786966) {
      return readTiffDate(v, pos + 10, Math.min(v.byteLength, pos + 2 + size));
    }
    if (marker === 0xffda) return undefined; // image data starts: no EXIF before it
    pos += 2 + size;
  }
  return undefined;
}

function readTiffDate(v: DataView, start: number, end: number): string | undefined {
  if (start + 8 > end) return undefined;
  const little = v.getUint16(start) === 0x4949;
  const u16 = (p: number) => v.getUint16(p, little);
  const u32 = (p: number) => v.getUint32(p, little);

  /** Entries of the IFD at offset `ifd`, as [tag, value offset/inline position]. */
  const entries = (ifd: number): [number, number, number][] => {
    const at = start + ifd;
    if (at + 2 > end) return [];
    const n = u16(at);
    const out: [number, number, number][] = [];
    for (let i = 0; i < n && at + 2 + i * 12 + 12 <= end; i++) {
      const e = at + 2 + i * 12;
      out.push([u16(e), u32(e + 4), e + 8]); // tag, count, value field
    }
    return out;
  };
  const ascii = (count: number, field: number) => {
    const p = count > 4 ? start + u32(field) : field;
    if (p + count > end) return "";
    let s = "";
    for (let i = 0; i < count - 1; i++) s += String.fromCharCode(v.getUint8(p + i));
    return s;
  };
  // "2026:12:05 14:03:22" → "2026-12-05T14:03"
  const toLocal = (s: string) => {
    const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/);
    if (!m || m[1] === "0000") return undefined;
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
  };

  const ifd0 = entries(u32(start + 4));
  const exifPtr = ifd0.find(([tag]) => tag === 0x8769);
  if (exifPtr) {
    const original = entries(u32(exifPtr[2])).find(([tag]) => tag === 0x9003);
    const date = original && toLocal(ascii(original[1], original[2]));
    if (date) return date;
  }
  const modified = ifd0.find(([tag]) => tag === 0x0132);
  return modified ? toLocal(ascii(modified[1], modified[2])) : undefined;
}

export interface PreparedPhoto {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  /** Local "YYYY-MM-DDTHH:mm" */
  takenAt: string;
}

function localStamp(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function encode(bitmap: ImageBitmap, edge: number, quality: number) {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không xử lý được ảnh.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  canvas.width = canvas.height = 0; // free the pixels now, phones run out of memory fast
  if (!blob) throw new Error("Không nén được ảnh.");
  return { blob, width, height };
}

/** Reads, shrinks and re-encodes one photo. Throws an error with a Vietnamese message. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("Ảnh lớn hơn 40 MB.");
  const takenAt =
    readExifDate(await file.slice(0, 128 * 1024).arrayBuffer()) ?? localStamp(file.lastModified || Date.now());

  let bitmap: ImageBitmap;
  try {
    // "from-image" applies the EXIF rotation, so portrait photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const heic = /\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type);
    throw new Error(
      heic
        ? "Trình duyệt này không mở được ảnh HEIC. Hãy chọn ảnh từ điện thoại, hoặc đổi sang JPEG."
        : "Không mở được file này như một ảnh.",
    );
  }
  try {
    let full = await encode(bitmap, FULL_EDGE, 0.82);
    if (full.blob.size > MAX_UPLOAD_BYTES) full = await encode(bitmap, FULL_EDGE, 0.6);
    if (full.blob.size > MAX_UPLOAD_BYTES) full = await encode(bitmap, 1600, 0.6);
    const thumb = await encode(bitmap, THUMB_EDGE, 0.72);
    return { full: full.blob, thumb: thumb.blob, width: full.width, height: full.height, takenAt };
  } finally {
    bitmap.close();
  }
}
