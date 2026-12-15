/**
 * Zero-download gentle ambient chord synthesizer loaded strictly on user tap.
 * Never autoplays; cleans up oscillator nodes on pause.
 */
export function createAmbientMusic() {
  let ctx: AudioContext | null = null;
  let playing = false;
  let timer: number | null = null;

  const chords = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ];
  let step = 0;

  const playChord = () => {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    const notes = chords[step % chords.length];
    step++;

    notes.forEach((freq, idx) => {
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;

      const t0 = now + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.028, t0 + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 3.5);
    });
  };

  return {
    async toggle(): Promise<boolean> {
      if (!ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      playing = !playing;
      if (playing) {
        playChord();
        timer = window.setInterval(playChord, 3400);
      } else if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      return playing;
    },
  };
}
