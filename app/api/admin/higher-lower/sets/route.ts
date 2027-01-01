import { isAdminRequest } from "@/lib/adminRequest";
import { fail, ok } from "@/lib/higherLower/server";
import { fromRow, prepareSet, type HlSetRow } from "@/lib/higherLower/sets";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const { data, error } = await supabase.from("hl_sets").select("*").order("title");
  if (error) return fail(error.message, 500);

  return ok((data as HlSetRow[]).map(fromRow));
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const { row, errors } = prepareSet(input);
  if (!row) return fail(errors.join(" "));

  const id = typeof input?.id === "string" ? input.id : "";
  const query = id
    ? supabase
        .from("hl_sets")
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq("id", id)
    : supabase.from("hl_sets").insert(row);

  const { data, error } = await query.select("*").maybeSingle();
  if (error) return fail(error.message, 500);
  if (!data) return fail("Set nicht gefunden.", 404);

  return ok(fromRow(data as HlSetRow));
}

export async function DELETE(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return fail("Set fehlt.");

  // Die Bilder bleiben im Speicher; Kopien eines Sets nutzen sie weiter.
  const { error } = await supabase.from("hl_sets").delete().eq("id", id);
  if (error) return fail(error.message, 500);

  return ok(true);
}
