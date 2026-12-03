// Testimonial photos are kept in the database as data URLs (often 400–600 KB
// PNGs). The home page used to receive all of them inside the JSON on every
// visit (3.2 MB, never cached), which ran up Render's bandwidth bill. Now the
// list sends only a link, and this turns each photo into a small WebP that
// browsers keep for a year (the link changes when the photo is edited).
import sharp = require('sharp'); // CommonJS module (no esModuleInterop here)

// The server has 512 MB: keep only our own small results (below), not
// libvips' cache of every step.
sharp.cache(false);

export const PHOTO_SIZE = 240;
const MAX_CACHED = 100;

const DATA_URL = /^data:image\/[a-z0-9.+-]+;base64,/i;

const cache = new Map<string, Buffer>();

/** The version that goes in the photo link: last edit, else creation time. */
export function photoVersion(t: {
  dateUpdated?: Date | string | null;
  dateCreated?: Date | string | null;
}): number {
  const when = t.dateUpdated ?? t.dateCreated;
  const ms = when ? new Date(when).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

export function photoUrl(t: {
  _id: unknown;
  dateUpdated?: Date | string | null;
  dateCreated?: Date | string | null;
}): string {
  return `/testimonials/${String(t._id)}/photo?v=${photoVersion(t)}`;
}

/** A small square WebP of the stored photo, or null when it can't be read. */
export async function smallPhoto(
  key: string,
  dataUrl: string | undefined | null,
): Promise<Buffer | null> {
  const hit = cache.get(key);
  if (hit) return hit;
  if (!dataUrl || !DATA_URL.test(dataUrl)) return null;

  const bytes = Buffer.from(dataUrl.replace(DATA_URL, ''), 'base64');
  let out: Buffer;
  try {
    out = await sharp(bytes)
      .rotate() // follow the phone's orientation tag
      .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: 'cover' })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return null;
  }

  if (cache.size >= MAX_CACHED) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, out);
  return out;
}
