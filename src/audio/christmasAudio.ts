/// <reference types="vite/client" />

export interface AudioTrack {
  id: string;
  title: string;
  url: string;
}

export interface BeatMetrics {
  /** Overall punchy beat pulse (0..1) */
  beat: number;
  /** Low-end bass kick energy (0..1) */
  bass: number;
  /** High-frequency sparkle/bell/vocal energy (0..1) */
  treble: number;
  /** True while music is actively playing & unmuted */
  active: boolean;
}

export interface AudioUiSnapshot {
  tracks: readonly AudioTrack[];
  trackIndex: number;
  track: AudioTrack | null;
  isPlaying: boolean;
  needsGestureToUnmute: boolean;
  currentTimeSec: number;
  durationSec: number;
  musicMuted: boolean;
  musicVolume: number;
  beatLevel: number;
  unlocked: boolean;
}

const discoveredModules = import.meta.glob(
  [
    '../assets/**/*.{wav,mp3,ogg,m4a,flac,aac}',
    './**/*.{wav,mp3,ogg,m4a,flac,aac}',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
) as Record<string, string>;

const seenTitles = new Set<string>();
const DISCOVERED_TRACKS: AudioTrack[] = Object.entries(discoveredModules)
  .map(([path, url]) => {
    const file = path.split('/').pop() ?? path;
    const title = file.replace(/\.[^.]+$/, '');
    return { id: path, title, url };
  })
  .filter((t) => {
    const key = t.title.toLowerCase();
    if (seenTitles.has(key)) return false;
    seenTitles.add(key);
    return true;
  })
  .sort((a, b) => a.title.localeCompare(b.title));

const EMPTY_BEAT: BeatMetrics = {
  beat: 0,
  bass: 0,
  treble: 0,
  active: false,
};

class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSrc: MediaElementAudioSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBins = new Uint8Array(0);

  private tracks: AudioTrack[] = DISCOVERED_TRACKS;
  private trackIndex = 0;
  private wantsPlayback = true;
  private needsGestureToUnmute = false;
  private introSeekedForTrack = false;
  private musicMuted = false;
  private musicVolume = 0.1;

  private rollingBass = 0.15;
  private rollingTreble = 0.12;
  private beatLevel = 0;
  private bassPulse = 0;
  private treblePulse = 0;
  private lastBeatEvalMs = 0;

  private listeners = new Set<() => void>();
  private unlockInstalled = false;
  private uiPollId: number | null = null;

  constructor() {
    if (typeof window !== 'undefined' && this.tracks.length > 0) {
      this.initAudioElement();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    this.listeners.forEach((cb) => cb());
  }

  private getTrackStartSec(track = this.tracks[this.trackIndex]): number {
    if (!track) return 0;
    return track.title.toLowerCase().includes('all i want for christmas')
      ? 3.0
      : 0;
  }

  private clampAudioToIntroStart() {
    if (!this.audioEl || this.audioEl.readyState < 1) return;
    const startSec = this.getTrackStartSec();
    if (startSec > 0 && !this.introSeekedForTrack && this.audioEl.currentTime < startSec) {
      this.audioEl.currentTime = startSec;
      this.introSeekedForTrack = true;
    }
  }

  private tryAutoStart() {
    if (!this.audioEl || !this.wantsPlayback || this.tracks.length === 0) return;
    this.clampAudioToIntroStart();

    // First attempt immediate unmuted autoplay
    this.audioEl.muted = this.musicMuted;
    const p = this.audioEl.play();
    if (p && typeof p.then === 'function') {
      void p
        .then(() => {
          this.needsGestureToUnmute = false;
          this.emit();
        })
        .catch(() => {
          if (!this.wantsPlayback || !this.audioEl) return;
          // Fallback: start streaming silently so timeline & beat dot start immediately,
          // and unmute cleanly on the very first click/tap/keypress anywhere on the page.
          this.needsGestureToUnmute = true;
          this.audioEl.muted = true;
          void this.audioEl
            .play()
            .then(() => this.emit())
            .catch(() => this.emit());
          this.emit();
        });
    }
  }

  private initAudioElement() {
    if (this.audioEl || this.tracks.length === 0) return;

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = this.musicMuted ? 0 : this.musicVolume;
    audio.src = this.tracks[this.trackIndex].url;

    audio.addEventListener('timeupdate', () => this.emit());
    audio.addEventListener('loadedmetadata', () => {
      this.clampAudioToIntroStart();
      if (this.wantsPlayback && audio.paused) {
        this.tryAutoStart();
      }
      this.emit();
    });
    audio.addEventListener('canplay', () => {
      this.clampAudioToIntroStart();
      if (this.wantsPlayback && audio.paused) {
        this.tryAutoStart();
      }
    });
    audio.addEventListener('play', () => this.emit());
    audio.addEventListener('pause', () => this.emit());
    audio.addEventListener('ended', () => {
      if (this.tracks.length <= 1) {
        this.introSeekedForTrack = false;
        this.clampAudioToIntroStart();
        void audio.play().catch(() => {});
      } else {
        this.nextTrack();
      }
    });

    this.audioEl = audio;
  }

  private ensureWebAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.initAudioElement();

    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;

      const ctx = new AudioCtor();

      const musicGain = ctx.createGain();
      musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.56;

      musicGain.connect(ctx.destination);

      this.ctx = ctx;
      this.musicGain = musicGain;
      this.analyser = analyser;
      this.analyserBins = new Uint8Array(analyser.frequencyBinCount);
    }

    // Only route MediaElementAudioSourceNode once AudioContext is running,
    // so a suspended AudioContext never mutes native <audio> autoplay on page load.
    if (
      this.ctx.state === 'running' &&
      this.audioEl &&
      !this.mediaSrc &&
      this.analyser &&
      this.musicGain
    ) {
      try {
        const mediaSrc = this.ctx.createMediaElementSource(this.audioEl);
        this.audioEl.volume = 1;
        this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume;
        mediaSrc.connect(this.analyser);
        mediaSrc.connect(this.musicGain);
        this.mediaSrc = mediaSrc;
      } catch {
        // Ignore if already attached
      }
    }

    if (this.uiPollId === null) {
      this.uiPollId = window.setInterval(() => {
        if (this.isPlaying()) {
          this.emit();
        }
      }, 120);
    }

    return this.ctx;
  }

  private unlockFromGesture = () => {
    this.initAudioElement();
    const audio = this.audioEl;
    if (!audio || this.tracks.length === 0) return;

    // IMPORTANT: Unmute and call play() SYNCHRONOUSLY inside the user gesture handler
    // so Chrome/Safari keep the transient user activation token!
    if (this.wantsPlayback || this.needsGestureToUnmute) {
      this.wantsPlayback = true;
      this.needsGestureToUnmute = false;
      audio.muted = this.musicMuted;
      if (!this.mediaSrc) {
        audio.volume = this.musicMuted ? 0 : this.musicVolume;
      }
      this.clampAudioToIntroStart();
      if (audio.paused) {
        void audio.play().catch(() => {});
      }
    }

    const ctx = this.ensureWebAudioGraph();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.ensureWebAudioGraph();
        this.emit();
      });
    } else if (ctx && ctx.state === 'running') {
      this.ensureWebAudioGraph();
    }
    this.emit();
  };

  installUnlockHook() {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;

    this.initAudioElement();
    this.tryAutoStart();

    const onGesture = () => {
      this.unlockFromGesture();
      if (
        this.audioEl &&
        !this.audioEl.paused &&
        !this.needsGestureToUnmute &&
        this.ctx &&
        this.ctx.state === 'running'
      ) {
        window.removeEventListener('click', onGesture, true);
        window.removeEventListener('pointerup', onGesture, true);
        window.removeEventListener('touchend', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
      }
    };

    // Capture phase ensures unlock runs even if child handlers call stopPropagation()
    window.addEventListener('click', onGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', onGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  }

  togglePlay() {
    this.ensureWebAudioGraph();
    if (!this.audioEl || this.tracks.length === 0) return;

    if (this.needsGestureToUnmute || this.audioEl.paused) {
      this.wantsPlayback = true;
      this.unlockFromGesture();
      return;
    }

    this.wantsPlayback = false;
    this.audioEl.pause();
    this.emit();
  }

  selectTrack(index: number) {
    if (index < 0 || index >= this.tracks.length) return;
    this.trackIndex = index;
    this.introSeekedForTrack = false;
    this.wantsPlayback = true;
    this.needsGestureToUnmute = false;
    if (this.audioEl) {
      this.audioEl.src = this.tracks[this.trackIndex].url;
      this.audioEl.muted = this.musicMuted;
      void this.audioEl.play().catch(() => {});
    }
    const ctx = this.ensureWebAudioGraph();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.ensureWebAudioGraph();
        this.emit();
      });
    }
    this.emit();
  }

  nextTrack() {
    if (this.tracks.length === 0) return;
    if (this.tracks.length === 1 && this.audioEl) {
      this.audioEl.currentTime = this.getTrackStartSec();
      this.wantsPlayback = true;
      void this.audioEl.play().catch(() => {});
      this.emit();
      return;
    }
    this.selectTrack((this.trackIndex + 1) % this.tracks.length);
  }

  prevTrack() {
    if (this.tracks.length === 0 || !this.audioEl) return;
    const startSec = this.getTrackStartSec();
    if (this.audioEl.currentTime - startSec > 3 || this.tracks.length === 1) {
      this.seekTo(0);
      return;
    }
    this.selectTrack(
      (this.trackIndex - 1 + this.tracks.length) % this.tracks.length
    );
  }

  seekTo(timeSec: number) {
    if (!this.audioEl) return;
    const dur = Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : 0;
    if (dur <= 0) return;
    const startSec = this.getTrackStartSec();
    const usableDur = Math.max(0, dur - startSec);
    const target = startSec + Math.max(0, Math.min(usableDur - 0.05, timeSec));
    this.audioEl.currentTime = Math.min(dur - 0.05, target);
    this.emit();
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicVolume > 0 && this.musicMuted) {
      this.musicMuted = false;
    }
    this.needsGestureToUnmute = false;
    const targetVol = this.musicMuted ? 0 : this.musicVolume;
    if (this.audioEl) {
      this.audioEl.muted = this.musicMuted;
      if (!this.mediaSrc) {
        this.audioEl.volume = targetVol;
      }
    }
    this.ensureWebAudioGraph();
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.025);
    }
    this.emit();
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    this.needsGestureToUnmute = false;
    const targetVol = this.musicMuted ? 0 : this.musicVolume;
    if (this.audioEl) {
      this.audioEl.muted = this.musicMuted;
      if (!this.mediaSrc) {
        this.audioEl.volume = targetVol;
      }
    }
    this.ensureWebAudioGraph();
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.025);
    }
    if (!this.musicMuted && this.audioEl && this.audioEl.paused) {
      this.wantsPlayback = true;
      this.clampAudioToIntroStart();
      void this.audioEl.play().catch(() => {});
    }
    this.emit();
  }

  isPlaying(): boolean {
    return !!(this.audioEl && !this.audioEl.paused && !this.needsGestureToUnmute);
  }

  /**
   * Computes high-contrast bass & treble onset pulses at any playback timestamp.
   */
  getBeatMetrics(): BeatMetrics {
    if (!this.isPlaying() || this.musicMuted || this.musicVolume <= 0.01) {
      this.beatLevel = 0;
      this.bassPulse = 0;
      this.treblePulse = 0;
      return EMPTY_BEAT;
    }

    if (
      !this.mediaSrc ||
      !this.analyser ||
      this.analyserBins.length === 0 ||
      !this.ctx ||
      this.ctx.state !== 'running'
    ) {
      // Smooth tempo-synced shimmer while native <audio> plays pre-gesture
      const t = this.audioEl ? this.audioEl.currentTime : 0;
      const pulse = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.5)), 2);
      this.beatLevel = pulse * 0.72;
      return {
        beat: this.beatLevel,
        bass: pulse * 0.68,
        treble: pulse * 0.55,
        active: true,
      };
    }

    const now = performance.now();
    const dtSec = Math.min(
      0.08,
      Math.max(0.004, (now - this.lastBeatEvalMs) / 1000)
    );
    this.lastBeatEvalMs = now;

    this.analyser.getByteFrequencyData(this.analyserBins);

    // Kick & bass punch (~20–300 Hz)
    let bassSum = 0;
    const bassEnd = Math.min(4, this.analyserBins.length);
    for (let i = 0; i < bassEnd; i++) {
      bassSum += this.analyserBins[i];
    }
    const rawBass = bassSum / (Math.max(1, bassEnd) * 255);

    // Snare, chimes, bells & bright vocals (~1.8–6.5 kHz)
    let trebSum = 0;
    const trebStart = Math.min(20, this.analyserBins.length - 1);
    const trebEnd = Math.min(76, this.analyserBins.length);
    for (let i = trebStart; i < trebEnd; i++) {
      trebSum += this.analyserBins[i];
    }
    const rawTreble = trebSum / (Math.max(1, trebEnd - trebStart) * 255);

    // Fast-adapting baseline so even compressed pop songs have punchy beat spikes
    this.rollingBass = this.rollingBass * 0.90 + rawBass * 0.10;
    this.rollingTreble = this.rollingTreble * 0.90 + rawTreble * 0.10;

    const bassSpike = Math.max(
      0,
      (rawBass - this.rollingBass * 0.96) / Math.max(0.08, this.rollingBass)
    );
    const trebSpike = Math.max(
      0,
      (rawTreble - this.rollingTreble * 0.95) / Math.max(0.06, this.rollingTreble)
    );

    const targetBass = Math.min(1, bassSpike * 2.4 + Math.pow(rawBass, 2.2) * 0.55);
    const targetTreble = Math.min(
      1,
      trebSpike * 2.6 + Math.pow(rawTreble, 1.8) * 0.5
    );

    const decay = Math.exp(-dtSec / 0.13);
    this.bassPulse = Math.max(this.bassPulse * decay, targetBass);
    this.treblePulse = Math.max(this.treblePulse * decay, targetTreble);
    this.beatLevel = Math.min(1, this.bassPulse * 0.68 + this.treblePulse * 0.45);

    return {
      beat: this.beatLevel,
      bass: this.bassPulse,
      treble: this.treblePulse,
      active: true,
    };
  }

  getSnapshot(): AudioUiSnapshot {
    const track = this.tracks[this.trackIndex] ?? null;
    const startSec = this.getTrackStartSec(track ?? undefined);
    const rawDur =
      this.audioEl && Number.isFinite(this.audioEl.duration)
        ? this.audioEl.duration
        : 0;
    const rawCur = this.audioEl ? this.audioEl.currentTime : 0;
    const dur = Math.max(0, rawDur - startSec);
    const cur = Math.max(0, rawCur - startSec);

    return {
      tracks: this.tracks,
      trackIndex: this.trackIndex,
      track,
      isPlaying: !!(this.audioEl && !this.audioEl.paused && !this.needsGestureToUnmute),
      needsGestureToUnmute: this.needsGestureToUnmute,
      currentTimeSec: cur,
      durationSec: dur,
      musicMuted: this.musicMuted,
      musicVolume: this.musicVolume,
      beatLevel: this.beatLevel,
      unlocked: !!(this.audioEl && (!this.audioEl.paused || (this.ctx && this.ctx.state === 'running'))),
    };
  }
}

export const christmasAudio = new ChristmasAudioEngine();
