/**
 * Photo journal storage: rows in public.trip_photos, files in the private
 * "trip-photos" bucket (see supabase/006_trip_photos.sql). Files are only
 * reachable through signed links that expire after an hour.
 */
import { createClient } from "@/utils/supabase/client";
import { newId } from "./generate";
import type { PreparedPhoto } from "./photoFile";

const supabase = createClient();
const BUCKET = "trip-photos";
const LINK_SECONDS = 60 * 60;
export const MAX_PHOTOS_PER_TRIP = 300;

export interface Photo {
  id: string;
  /** Local "YYYY-MM-DDTHH:mm", or undefined when unknown */
  takenAt?: string;
  width: number;
  height: number;
  bytes: number;
  uploadedBy: string;
  storagePath: string;
  thumbPath: string;
  /** Signed link to the small preview */
  thumbUrl?: string;
}

interface PhotoRow {
  id: string;
  taken_at: string | null;
  width: number;
  height: number;
  bytes: number;
  uploaded_by: string;
  storage_path: string;
  thumb_path: string;
}

const fromRow = (r: PhotoRow): Photo => ({
  id: r.id,
  takenAt: r.taken_at ? r.taken_at.slice(0, 16) : undefined,
  width: r.width,
  height: r.height,
  bytes: r.bytes,
  uploadedBy: r.uploaded_by,
  storagePath: r.storage_path,
  thumbPath: r.thumb_path,
});

/** True when 006_trip_photos.sql has not been run yet. */
export class PhotosNotSetUp extends Error {}

const notSetUp = (message: string) => /trip_photos|schema cache|does not exist|Bucket not found/i.test(message);

async function signThumbs(photos: Photo[]): Promise<Photo[]> {
  if (photos.length === 0) return photos;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(
    photos.map((p) => p.thumbPath),
    LINK_SECONDS,
  );
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return photos.map((p) => ({ ...p, thumbUrl: byPath.get(p.thumbPath) ?? undefined }));
}

/** True when a Storage call got no answer or a busy server, rather than a refusal. */
const unreachable = (error: { status?: number }) => !error.status || error.status === 429 || error.status >= 500;

/** The trip's photos, oldest first, each with a signed preview link. */
export async function listPhotos(tripId: string): Promise<Photo[]> {
  const { data, error, status } = await supabase
    .from("trip_photos")
    .select("id, taken_at, width, height, bytes, uploaded_by, storage_path, thumb_path")
    .eq("trip_id", tripId)
    .order("taken_at", { ascending: true, nullsFirst: false })
    .order("uploaded_at", { ascending: true });
  if (error && status === 0) throw new Error("đang mất mạng. Ảnh sẽ hiện khi có kết nối.");
  if (error) throw notSetUp(error.message) ? new PhotosNotSetUp(error.message) : new Error(error.message);
  return signThumbs((data as PhotoRow[]).map(fromRow));
}

/** Signed link to the full-size photo. */
export async function fullPhotoUrl(photo: Photo): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(photo.storagePath, LINK_SECONDS);
  if (error || !data) throw new Error(error?.message ?? "Không mở được ảnh");
  return data.signedUrl;
}

/** Uploads both files, then records the row; removes the files again if recording fails. */
export async function uploadPhoto(tripId: string, prepared: PreparedPhoto): Promise<Photo> {
  const id = newId();
  const storagePath = `${tripId}/${id}.jpg`;
  const thumbPath = `${tripId}/${id}_t.jpg`;
  const bucket = supabase.storage.from(BUCKET);
  const opts = { contentType: "image/jpeg", cacheControl: "31536000", upsert: false };

  const up = await Promise.all([bucket.upload(storagePath, prepared.full, opts), bucket.upload(thumbPath, prepared.thumb, opts)]);
  const failed = up.find((r) => r.error)?.error;
  if (failed) {
    await bucket.remove([storagePath, thumbPath]);
    throw notSetUp(failed.message) ? new PhotosNotSetUp(failed.message) : new Error(failed.message);
  }

  const { data, error } = await supabase
    .from("trip_photos")
    .insert({
      id,
      trip_id: tripId,
      storage_path: storagePath,
      thumb_path: thumbPath,
      taken_at: prepared.takenAt,
      width: prepared.width,
      height: prepared.height,
      bytes: prepared.full.size + prepared.thumb.size,
    })
    .select("id, taken_at, width, height, bytes, uploaded_by, storage_path, thumb_path")
    .single();
  if (error || !data) {
    await bucket.remove([storagePath, thumbPath]);
    throw new Error(error?.message.includes("300") ? "Chuyến đi đã đủ 300 ảnh." : (error?.message ?? "Không lưu được ảnh"));
  }
  const [photo] = await signThumbs([fromRow(data as PhotoRow)]);
  return photo;
}

export async function deletePhoto(photo: Photo): Promise<void> {
  const { error } = await supabase.from("trip_photos").delete().eq("id", photo.id);
  if (error) throw new Error(error.message);
  // The row is gone, so the photo no longer shows; a failed file removal only leaves an orphan file.
  await supabase.storage.from(BUCKET).remove([photo.storagePath, photo.thumbPath]);
}

/**
 * Removes every photo file of a trip. Called before deleting the trip: the database
 * removes the rows by itself ("on delete cascade"), but Storage files must go through the API.
 * Returns false when the server could not be reached, so the caller can try again later.
 */
export async function removeTripPhotoFiles(tripId: string): Promise<boolean> {
  const bucket = supabase.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await bucket.list(tripId, { limit: 1000 });
    if (error) return !unreachable(error);
    if (!data || data.length === 0) return true;
    const { data: removed, error: removeError } = await bucket.remove(data.map((f) => `${tripId}/${f.name}`));
    if (removeError) return !unreachable(removeError);
    // Stop if nothing went away (e.g. a policy refused it silently), or this would loop forever.
    if (!removed || removed.length === 0) return true;
  }
}
