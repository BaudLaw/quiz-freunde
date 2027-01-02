import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminRequest";
import { MAX_MEDIA_BYTES, MAX_MEDIA_LABEL } from "@/lib/mediaLimit";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

const uploadFolders = {
  "pool-image": "pool-images",
  "pool-audio": "pool-audio",
  "pool-solution-image": "pool-solution-images",
  "pool-solution-audio": "pool-solution-audio",
  "host-image": "images",
  "host-audio": "audio",
  "hl-image": "higher-lower",
  "bluff-media": "bluff",
  "casino-media": "casino",
} as const;

function getFileExtension(fileName: string) {
  const extension = fileName.split(".").pop()?.toLowerCase() || "bin";
  return extension.replace(/[^a-z0-9]/g, "") || "bin";
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json(
      { data: null, error: { message: "Nicht autorisiert." } },
      { status: 401 }
    );
  }

  // Hier kommt nur die Beschreibung an. Die Datei selbst laedt der Browser
  // direkt zu Supabase, weil Vercel Anfragen ueber 4.5 MB ablehnt.
  const input = (await request.json().catch(() => null)) as {
    fileName?: unknown;
    size?: unknown;
    type?: unknown;
  } | null;

  const fileName = typeof input?.fileName === "string" ? input.fileName : "";
  const size = Number(input?.size);
  const uploadType = typeof input?.type === "string" ? input.type : "";

  if (!fileName || !uploadType) {
    return NextResponse.json(
      { data: null, error: { message: "Pflichtfelder fehlen." } },
      { status: 400 }
    );
  }

  if (!(size > 0)) {
    return NextResponse.json(
      { data: null, error: { message: "Datei ist leer." } },
      { status: 400 }
    );
  }

  if (size > MAX_MEDIA_BYTES) {
    return NextResponse.json(
      {
        data: null,
        error: { message: `Datei ist grösser als ${MAX_MEDIA_LABEL}.` },
      },
      { status: 400 }
    );
  }

  const folder = uploadFolders[uploadType as keyof typeof uploadFolders];

  if (!folder) {
    return NextResponse.json(
      { data: null, error: { message: "Upload-Typ ist ungueltig." } },
      { status: 400 }
    );
  }

  const filePath = `${folder}/${Date.now()}-${randomUUID()}.${getFileExtension(
    fileName
  )}`;

  // Die Freigabe gilt nur fuer genau diesen neuen Pfad.
  const { data: signed, error } = await supabase.storage
    .from("quiz-media")
    .createSignedUploadUrl(filePath);

  if (error) {
    return NextResponse.json(
      { data: null, error: { message: error.message } },
      { status: 500 }
    );
  }

  const { data } = supabase.storage.from("quiz-media").getPublicUrl(filePath);

  return NextResponse.json({
    data: { publicUrl: data.publicUrl, path: filePath, token: signed.token },
    error: null,
  });
}
