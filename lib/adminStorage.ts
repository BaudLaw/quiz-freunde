import { MAX_MEDIA_BYTES, MAX_MEDIA_LABEL } from "@/lib/mediaLimit";
import { supabase } from "@/lib/supabase";

type AdminStorageResponse<T> = {
  data: T | null;
  error: { message: string } | null;
};

export type PoolMediaUploadType =
  | "pool-image"
  | "pool-audio"
  | "pool-solution-image"
  | "pool-solution-audio"
  | "host-image"
  | "host-audio"
  | "hl-image"
  | "bluff-media"
  | "casino-media";

export async function uploadAdminMedia(
  file: File,
  type: PoolMediaUploadType
) {
  const failed = (message: string) => ({ data: null, error: { message } });

  if (file.size > MAX_MEDIA_BYTES) {
    return failed(`"${file.name}" ist grösser als ${MAX_MEDIA_LABEL}.`);
  }

  const response = await fetch("/api/admin/storage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: file.name, size: file.size, type }),
  });

  const result = (await response.json().catch(() => null)) as
    | AdminStorageResponse<{ publicUrl: string; path: string; token: string }>
    | null;

  if (!result?.data) {
    return failed(
      result?.error?.message || "Datei konnte nicht hochgeladen werden."
    );
  }

  const { publicUrl, path, token } = result.data;
  const { error } = await supabase.storage
    .from("quiz-media")
    .uploadToSignedUrl(path, token, file, {
      contentType: file.type || "application/octet-stream",
    });

  if (error) return failed(error.message);

  return { data: { publicUrl, path }, error: null };
}

export async function uploadPoolMedia(
  file: File,
  type: PoolMediaUploadType
) {
  return uploadAdminMedia(file, type);
}
