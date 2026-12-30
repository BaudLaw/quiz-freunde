// Effekttoene ohne Verzoegerung: einmal laden, dekodiert im Speicher halten und
// sofort abspielen. Die Stille am Anfang einer Datei wird uebersprungen.
// Verhaelt sich so weit noetig wie ein HTMLAudioElement.

type Clip = { buffer: AudioBuffer; lead: number };

let context: AudioContext | null = null;
const clips = new Map<string, Promise<Clip | null>>();
const ready = new Map<string, Clip>();

function getContext() {
  if (!context && typeof AudioContext !== "undefined") {
    context = new AudioContext({ latencyHint: "interactive" });
    // Browser erlauben Ton erst nach einem Klick auf der Seite.
    window.addEventListener("pointerdown", () => context?.resume());
  }
  return context;
}

function leadingSilence(buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  const first = samples.findIndex((value) => Math.abs(value) > 0.01);
  return Math.max(0, first / buffer.sampleRate - 0.01);
}

export function preloadSound(src: string) {
  let clip = clips.get(src);

  if (!clip) {
    clip = (async () => {
      const audio = getContext();
      if (!audio) return null;

      const response = await fetch(src);
      if (!response.ok) throw new Error(`${src}: ${response.status}`);
      const buffer = await audio.decodeAudioData(await response.arrayBuffer());
      const loaded = { buffer, lead: leadingSilence(buffer) };
      ready.set(src, loaded);
      return loaded;
    })().catch(() => {
      clips.delete(src);
      return null;
    });
    clips.set(src, clip);
  }

  return clip;
}

export class Sound {
  loop = false;
  private level = 1;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private element: HTMLAudioElement | null = null;
  // Zaehlt jedes Stoppen, damit ein spaet geladener Ton nicht noch startet.
  private run = 0;
  private starting = false;

  constructor(private src: string) {
    preloadSound(src);
  }

  set volume(value: number) {
    this.level = value;
    if (this.gain) this.gain.gain.value = value;
    if (this.element) this.element.volume = value;
  }

  set currentTime(value: number) {
    if (value === 0) this.pause();
  }

  async play() {
    if (this.starting || this.source) return;

    const run = this.run;
    this.starting = true;
    const clip = ready.get(this.src) ?? (await preloadSound(this.src));
    if (run !== this.run) return;

    const audio = getContext();
    if (audio && audio.state !== "running") audio.resume().catch(() => {});
    this.starting = false;

    if (!clip || !audio || audio.state !== "running") {
      // Ersatzweg, falls der Browser den schnellen Weg (noch) nicht erlaubt.
      this.element ??= new Audio(this.src);
      this.element.loop = this.loop;
      this.element.volume = this.level;
      return this.element.play();
    }

    const source = audio.createBufferSource();
    source.buffer = clip.buffer;
    source.loop = this.loop;
    this.gain = audio.createGain();
    this.gain.gain.value = this.level;
    source.connect(this.gain).connect(audio.destination);
    source.onended = () => {
      if (this.source === source) this.source = null;
    };
    this.source = source;
    source.start(0, this.loop ? 0 : clip.lead);
  }

  pause() {
    this.run++;
    this.starting = false;
    this.source?.stop();
    this.source = null;
    this.element?.pause();
    if (this.element) this.element.currentTime = 0;
  }
}
