// Kleine Helfer fuer Aufrufe aus dem Browser.
export async function api<T>(url: string, body?: unknown, method = body ? "POST" : "GET") {
  try {
    const response = await fetch(url, {
      method,
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = (await response.json().catch(() => null)) as {
      data: T | null;
      error: { message: string } | null;
    } | null;

    if (result?.data != null) return { data: result.data, error: "", status: response.status };
    return {
      data: null,
      error: result?.error?.message || `Fehler ${response.status}.`,
      status: response.status,
    };
  } catch {
    return { data: null, error: "Keine Verbindung zum Server.", status: 0 };
  }
}
