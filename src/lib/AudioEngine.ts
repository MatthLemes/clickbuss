class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.value = 0.3;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume: number = 0.5) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playCollect() {
    this.init();
    this.playTone(523.25, 0.2, 'square', 0.2); // C5
    setTimeout(() => this.playTone(659.25, 0.2, 'square', 0.2), 50); // E5
  }

  playHit() {
    this.init();
    this.playTone(150, 0.3, 'sawtooth', 0.3);
    this.playTone(100, 0.3, 'sawtooth', 0.3);
  }

  playWin() {
    this.init();
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C Major arpeggio
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.5, 'sine', 0.2), i * 150);
    });
  }

  private isMusicPlaying = false;

  // Simple background rhythm
  startMusic() {
    if (this.isMusicPlaying) return;
    this.init();
    this.isMusicPlaying = true;
    
    const loop = () => {
      if (!this.ctx || !this.isMusicPlaying) return;
      const now = this.ctx.currentTime;
      
      // Kick drum (simple)
      this.playTone(60, 0.1, 'sine', 0.4);
      
      // Snare-ish
      setTimeout(() => {
        if (this.isMusicPlaying) this.playTone(400, 0.05, 'triangle', 0.1);
      }, 500);
      
      // Latin-pop synth syncopation
      setTimeout(() => {
        if (this.isMusicPlaying) this.playTone(440, 0.1, 'sine', 0.05);
      }, 250);
      setTimeout(() => {
        if (this.isMusicPlaying) this.playTone(523, 0.1, 'sine', 0.05);
      }, 750);
      
      setTimeout(loop, 1000);
    };
    loop();
  }

  stopMusic() {
    this.isMusicPlaying = false;
  }
}

export const audioEngine = new AudioEngine();
