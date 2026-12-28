// Ein Video im Bildfeld macht aus einer Frage eine Videofrage, bei der alle buzzern.
export function isVideoUrl(url: unknown): boolean {
  return typeof url === "string" && /\.(mp4|webm)(\?.*)?$/i.test(url.trim());
}
