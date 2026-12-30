// Merkt sich im Browser, welchen Raum der Host leitet, damit er nach dem
// Neuladen der Seite im Spiel bleibt.
const KEY = "baudiful_host_room";

export function loadHostRoomCode() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function saveHostRoomCode(code: string) {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // Ohne Speicher (privater Modus) geht nur das Wiederfinden verloren.
  }
}
