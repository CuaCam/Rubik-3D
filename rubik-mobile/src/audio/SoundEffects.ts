/** Âm thanh tổng hợp bằng Web Audio, không cần tệp âm thanh. */
export class SoundEffects {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  constructor(public enabled: boolean) {
    // Trình duyệt chỉ cho phát tiếng sau khi người dùng chạm vào trang.
    const unlock = () => {
      if (this.enabled) void this.ready()?.resume();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  /** Tiếng "tách" khi xoay một lớp. */
  public turn(delay = 0): void {
    const audio = this.ready();
    if (!audio || !this.noise) return;
    const at = audio.currentTime + delay;
    const source = audio.createBufferSource();
    source.buffer = this.noise;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1600 + Math.random() * 700;
    filter.Q.value = 1.2;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(at);
  }

  public scramble(): void {
    for (let i = 0; i < 8; i++) this.turn(i * 0.045);
  }

  /** Hợp âm đi lên khi giải xong. */
  public solved(): void {
    const audio = this.ready();
    if (!audio) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
      const at = audio.currentTime + 0.08 + i * 0.09;
      const oscillator = audio.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.4);
    });
  }

  private ready(): AudioContext | null {
    if (!this.enabled || typeof AudioContext === "undefined") return null;

    if (!this.context) {
      this.context = new AudioContext();
      const length = Math.floor(this.context.sampleRate * 0.07);
      this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }

    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }
}
