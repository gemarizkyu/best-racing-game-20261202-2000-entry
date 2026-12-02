// Synthesised sound, no audio files: a two-oscillator engine hum whose pitch
// follows the player's speed, countdown beeps, and a finish fanfare. Everything
// is guarded so the game plays silently until the first user gesture creates
// the audio context (browsers require one).

export function createAudio() {
  const audio = {
    context: null,
    engineOscillator: null,
    engineOscillator2: null,
    engineGain: null,
    muted: false,
    ensure() {
      if (audio.context) {
        if (audio.context.state === 'suspended') audio.context.resume();
        return;
      }
      try {
        const Context = window.AudioContext || window.webkitAudioContext;
        audio.context = new Context();
        audio.engineOscillator = audio.context.createOscillator();
        audio.engineOscillator.type = 'sawtooth';
        audio.engineOscillator2 = audio.context.createOscillator();
        audio.engineOscillator2.type = 'square';
        audio.engineGain = audio.context.createGain();
        audio.engineGain.gain.value = 0;
        const filter = audio.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        audio.engineOscillator.connect(filter);
        audio.engineOscillator2.connect(filter);
        filter.connect(audio.engineGain);
        audio.engineGain.connect(audio.context.destination);
        audio.engineOscillator.start();
        audio.engineOscillator2.start();
      } catch {
        audio.context = null;
      }
    },
    /** Keep the engine hum in step with the player's speed (0..1 of top speed). */
    engine(speedRatio, racing) {
      if (!audio.context || !audio.engineOscillator || audio.muted) return;
      const base = 55 + speedRatio * 165;
      audio.engineOscillator.frequency.setTargetAtTime(base, audio.context.currentTime, 0.05);
      audio.engineOscillator2.frequency.setTargetAtTime(base * 1.5 + 3, audio.context.currentTime, 0.05);
      audio.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, audio.context.currentTime, 0.1);
    },
    beep(final) {
      if (!audio.context || audio.muted) return;
      const oscillator = audio.context.createOscillator();
      const gain = audio.context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = final ? 880 : 440;
      gain.gain.setValueAtTime(0.12, audio.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.context.currentTime + (final ? 0.5 : 0.18));
      oscillator.connect(gain);
      gain.connect(audio.context.destination);
      oscillator.start();
      oscillator.stop(audio.context.currentTime + (final ? 0.5 : 0.2));
    },
    fanfare() {
      if (!audio.context || audio.muted) return;
      [523, 659, 784, 1047].forEach((frequency, index) => {
        const oscillator = audio.context.createOscillator();
        const gain = audio.context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.value = frequency;
        const start = audio.context.currentTime + index * 0.12;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
        oscillator.connect(gain);
        gain.connect(audio.context.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.55);
      });
    },
    toggleMute() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
  };
  return audio;
}
