import { supabase } from "@/lib/supabaseServer";
import { mergeTv } from "./state";

// Spieleinstellungen aus dem Zahnrad; ohne Eintrag gelten die Standardwerte.
export async function gameSettings() {
  const { data } = await supabase.from("tv_state").select("state").eq("id", 1).maybeSingle();
  return mergeTv(data?.state, null);
}
