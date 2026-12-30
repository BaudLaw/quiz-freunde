// Ein Video im Bildfeld macht aus einer Frage eine Videofrage, bei der alle buzzern.
export function isVideoUrl(url: unknown): boolean {
  return typeof url === "string" && /\.(mp4|webm)(\?.*)?$/i.test(url.trim());
}

export type MediaCommand = {
  id: number;
  action: "play" | "pause" | "restart";
};

export function runMediaCommand(
  media: HTMLMediaElement,
  command: MediaCommand
) {
  if (command.action === "pause") {
    media.pause();
    return Promise.resolve();
  }

  if (command.action === "restart") media.currentTime = 0;
  return media.play();
}
