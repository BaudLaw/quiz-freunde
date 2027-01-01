import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminRequest";
import { supabase } from "@/lib/supabaseServer";
import { mergeTv } from "@/lib/tv/state";

export const runtime = "nodejs";

const fail = (message: string, status: number) =>
  NextResponse.json({ data: null, error: { message } }, { status });

const load = () => supabase.from("tv_state").select("state, tv_seen").eq("id", 1).maybeSingle();

function answer(state: unknown, tvSeen: string | null) {
  return NextResponse.json(
    { data: { state: mergeTv(state, null), tvSeen, now: Date.now() }, error: null },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// ?tv=1: Der Fernseher meldet sich damit gleichzeitig als verbunden.
export async function GET(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const { data, error } = await load();
  if (error) return fail(error.message, 500);

  let tvSeen: string | null = data?.tv_seen ?? null;

  if (new URL(request.url).searchParams.get("tv")) {
    const now = new Date();
    // Nur alle paar Sekunden schreiben.
    if (!tvSeen || now.getTime() - Date.parse(tvSeen) > 4000) {
      tvSeen = now.toISOString();
      if (data) await supabase.from("tv_state").update({ tv_seen: tvSeen }).eq("id", 1);
      else await supabase.from("tv_state").upsert({ id: 1, state: {}, tv_seen: tvSeen });
    }
  }

  return answer(data?.state, tvSeen);
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const patch = await request.json().catch(() => null);
  if (!patch || typeof patch !== "object") return fail("Ungültige Anfrage.", 400);

  const { data, error } = await load();
  if (error) return fail(error.message, 500);

  const state = mergeTv(data?.state, patch);
  const { error: saveError } = await supabase
    .from("tv_state")
    .upsert({ id: 1, state, updated_at: new Date().toISOString() });
  if (saveError) return fail(saveError.message, 500);

  return answer(state, data?.tv_seen ?? null);
}
