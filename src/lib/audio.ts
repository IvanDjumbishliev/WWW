export interface AudioSettings {
  muted: boolean;
  master: number;
  effects: number;
}

export const defaultAudio: AudioSettings = {
  muted: false,
  master: 0.72,
  effects: 0.85,
};

export type SoundCue =
  | 'start'
  | 'yourTurn'
  | 'passStandard'
  | 'passCharged'
  | 'passSurge'
  | 'passOverdrive'
  | 'lifeGain'
  | 'reject'
  | 'blast'
  | 'victory';

let ctx: AudioContext | undefined;
let masterBus: GainNode | undefined;
let noiseBuffer: AudioBuffer | undefined;
const activeNodes = new Set<AudioScheduledSourceNode>();

function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return win.AudioContext ?? win.webkitAudioContext;
}

function createNoiseBuffer(audio: AudioContext): AudioBuffer {
  const length = Math.floor(audio.sampleRate * 0.45);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const decay = Math.pow(1 - i / length, 1.8);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  return buffer;
}

function ensureContext(): AudioContext | undefined {
  if (ctx) return ctx;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return undefined;
  try {
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.14;

    masterBus = ctx.createGain();
    masterBus.gain.value = 0;
    masterBus.connect(compressor);
    compressor.connect(ctx.destination);

    noiseBuffer = createNoiseBuffer(ctx);
    return ctx;
  } catch {
    return undefined;
  }
}

export function prepareAudio(settings: AudioSettings): void {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === 'suspended') {
    void audio.resume().catch(() => undefined);
  }
  applyAudio(settings);
}

export function applyAudio(settings: AudioSettings): void {
  if (!ctx || !masterBus) return;
  const gain = settings.muted ? 0 : Math.min(1, Math.max(0, settings.master * settings.effects));
  masterBus.gain.setTargetAtTime(gain, ctx.currentTime, 0.025);
}

function trimVoices(): void {
  if (activeNodes.size < 20) return;
  const first = activeNodes.values().next().value;
  if (first) {
    try {
      first.stop();
    } catch {
      // Ignore already-stopped nodes.
    }
    activeNodes.delete(first);
  }
}

function scheduleTone(
  audio: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFrequency?: number,
): void {
  if (!masterBus) return;
  trimVoices();
  const start = audio.currentTime + startOffset;
  const osc = audio.createOscillator();
  const gain = audio.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (endFrequency && endFrequency > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  }

  const attack = Math.min(0.018, duration * 0.22);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(masterBus);

  activeNodes.add(osc);
  osc.onended = () => {
    activeNodes.delete(osc);
    osc.disconnect();
    gain.disconnect();
  };

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function scheduleNoiseBurst(
  audio: AudioContext,
  startOffset: number,
  duration: number,
  volume: number,
  centerFreq: number,
  q = 1.1,
): void {
  if (!masterBus || !noiseBuffer) return;
  trimVoices();
  const start = audio.currentTime + startOffset;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();

  source.buffer = noiseBuffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, start);
  filter.Q.setValueAtTime(q, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterBus);

  activeNodes.add(source);
  source.onended = () => {
    activeNodes.delete(source);
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };

  source.start(start);
  source.stop(start + duration + 0.02);
}

export function passCueForPoints(points: number): SoundCue {
  if (points >= 100) return 'passOverdrive';
  if (points >= 85) return 'passSurge';
  if (points >= 60) return 'passCharged';
  return 'passStandard';
}

export function playCue(event: SoundCue, settings: AudioSettings): void {
  if (settings.muted || settings.master <= 0 || settings.effects <= 0) return;
  const audio = ensureContext();
  if (!audio || !masterBus) return;
  if (audio.state === 'suspended') {
    void audio.resume().catch(() => undefined);
  }
  applyAudio(settings);

  switch (event) {
    case 'start':
      // Containment lock-in power-up
      scheduleTone(audio, 130.81, 0, 0.24, 0.14, 'triangle', 196);
      scheduleTone(audio, 293.66, 0.04, 0.22, 0.12, 'sine');
      scheduleTone(audio, 440, 0.11, 0.28, 0.13, 'sine');
      scheduleTone(audio, 587.33, 0.18, 0.34, 0.11, 'triangle');
      break;

    case 'yourTurn':
      // Sharp dual-tone tungsten alert ping
      scheduleTone(audio, 587.33, 0, 0.12, 0.13, 'triangle');
      scheduleTone(audio, 880, 0.075, 0.22, 0.15, 'sine');
      scheduleTone(audio, 1760, 0.075, 0.12, 0.035, 'sine');
      break;

    case 'passStandard':
      // Crisp relay lock + warm dyad
      scheduleTone(audio, 392, 0, 0.14, 0.11, 'triangle');
      scheduleTone(audio, 523.25, 0.055, 0.2, 0.12, 'sine');
      break;

    case 'passCharged':
      // 60pt Emerald charge triad
      scheduleTone(audio, 440, 0, 0.18, 0.11, 'sine');
      scheduleTone(audio, 554.37, 0.06, 0.22, 0.12, 'sine');
      scheduleTone(audio, 659.25, 0.12, 0.3, 0.13, 'triangle');
      scheduleTone(audio, 1318.5, 0.12, 0.18, 0.03, 'sine');
      break;

    case 'passSurge':
      // 85pt Violet surge arpeggio
      scheduleTone(audio, 440, 0, 0.18, 0.11, 'triangle');
      scheduleTone(audio, 554.37, 0.055, 0.22, 0.12, 'sine');
      scheduleTone(audio, 659.25, 0.11, 0.26, 0.13, 'sine');
      scheduleTone(audio, 880, 0.17, 0.38, 0.14, 'triangle');
      scheduleTone(audio, 1760, 0.17, 0.22, 0.035, 'sine');
      break;

    case 'passOverdrive':
      // 100pt Golden overdrive fanfare
      scheduleTone(audio, 261.63, 0, 0.35, 0.12, 'triangle');
      scheduleTone(audio, 523.25, 0, 0.2, 0.12, 'sine');
      scheduleTone(audio, 659.25, 0.06, 0.24, 0.13, 'sine');
      scheduleTone(audio, 783.99, 0.12, 0.28, 0.14, 'sine');
      scheduleTone(audio, 1046.5, 0.18, 0.46, 0.15, 'triangle');
      scheduleTone(audio, 2093, 0.19, 0.26, 0.035, 'sine');
      break;

    case 'lifeGain':
      // Uplifting emerald extra-life recharge
      scheduleTone(audio, 523.25, 0, 0.16, 0.1, 'sine');
      scheduleTone(audio, 659.25, 0.06, 0.18, 0.11, 'sine');
      scheduleTone(audio, 783.99, 0.12, 0.22, 0.12, 'sine');
      scheduleTone(audio, 1046.5, 0.18, 0.32, 0.13, 'sine');
      scheduleTone(audio, 1318.5, 0.24, 0.42, 0.11, 'triangle');
      break;

    case 'reject':
      // Tight mechanical lockout buzz
      scheduleTone(audio, 196, 0, 0.11, 0.14, 'sawtooth', 162);
      scheduleTone(audio, 146.83, 0.08, 0.15, 0.14, 'triangle', 124);
      break;

    case 'blast':
      // Containment breach impact
      scheduleNoiseBurst(audio, 0, 0.32, 0.22, 340, 0.75);
      scheduleTone(audio, 165, 0, 0.42, 0.22, 'sawtooth', 42);
      scheduleTone(audio, 311.13, 0.04, 0.2, 0.1, 'triangle', 220);
      scheduleTone(audio, 220, 0.14, 0.32, 0.11, 'triangle', 130.81);
      break;

    case 'victory':
      // Studio champion chord resolution
      scheduleTone(audio, 196, 0, 0.65, 0.12, 'triangle');
      scheduleTone(audio, 392, 0, 0.26, 0.12, 'sine');
      scheduleTone(audio, 493.88, 0.08, 0.3, 0.12, 'sine');
      scheduleTone(audio, 587.33, 0.16, 0.34, 0.13, 'sine');
      scheduleTone(audio, 783.99, 0.24, 0.62, 0.15, 'triangle');
      scheduleTone(audio, 987.77, 0.3, 0.56, 0.08, 'sine');
      break;
  }
}
