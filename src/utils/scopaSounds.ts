export const SOUND_MUTED_STORAGE_KEY = "sweeper_sound_muted";

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      void sharedAudioContext.resume();
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export function loadSoundMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_MUTED_STORAGE_KEY, muted ? "true" : "false");
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}

function playNoiseFlick(
  ctx: AudioContext,
  startTime: number,
  durationSec: number,
  filterFreq: number,
  gainPeak: number,
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const decay = 1 - i / sampleCount;
    channel[i] = (Math.random() * 2 - 1) * decay;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(1.2, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + durationSec);
}

/**
 * Synthesizes a clean, glassy bell/coin chime using pure sine fundamentals
 * and a soft upper harmonic (zero harsh sawtooth buzz).
 */
function playCoinChime(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  durationSec: number,
  gainPeak: number,
): void {
  // Fundamental pure sine
  const fundamental = ctx.createOscillator();
  const fundGain = ctx.createGain();
  fundamental.type = "sine";
  fundamental.frequency.setValueAtTime(freq, startTime);
  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.006);
  fundGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
  fundamental.connect(fundGain);
  fundGain.connect(ctx.destination);
  fundamental.start(startTime);
  fundamental.stop(startTime + durationSec + 0.02);

  // Delicate bright metallic overtone (2.76x harmonic, decays quickly)
  const overtone = ctx.createOscillator();
  const overGain = ctx.createGain();
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(freq * 2.76, startTime);
  overGain.gain.setValueAtTime(0.0001, startTime);
  overGain.gain.linearRampToValueAtTime(gainPeak * 0.22, startTime + 0.004);
  overGain.gain.exponentialRampToValueAtTime(
    0.0001,
    startTime + Math.min(0.14, durationSec * 0.4),
  );
  overtone.connect(overGain);
  overGain.connect(ctx.destination);
  overtone.start(startTime);
  overtone.stop(startTime + Math.min(0.16, durationSec * 0.45));
}

/**
 * Soft muffled wooden-table thud underneath a card slap.
 */
function playWoodTap(
  ctx: AudioContext,
  startTime: number,
  gainPeak: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(165, startTime);
  osc.frequency.exponentialRampToValueAtTime(68, startTime + 0.055);

  gain.gain.setValueAtTime(gainPeak, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + 0.07);
}

/**
 * Subtle tactile tap when selecting a card in hand.
 */
export function playCardSelect(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playNoiseFlick(ctx, ctx.currentTime, 0.028, 1800, 0.08);
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Short paper-on-felt flick when placing/discarding a card onto the table.
 */
export function playCardPlace(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playNoiseFlick(ctx, now, 0.055, 1150, 0.14);
    playWoodTap(ctx, now + 0.005, 0.06);
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Organic double card-gather flick + soft wood-table tap on captures (no electronic beeps).
 */
export function playCardCapture(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playNoiseFlick(ctx, now, 0.048, 1350, 0.15);
    playWoodTap(ctx, now + 0.006, 0.08);
    // Quick crisp gather-swish right after the slap
    playNoiseFlick(ctx, now + 0.065, 0.075, 950, 0.11);
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Quick staggered card flicks when dealing a fresh hand or round.
 */
export function playCardDeal(muted: boolean, count: number = 3): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      playNoiseFlick(ctx, now + i * 0.07, 0.04, 1500, 0.1);
    }
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Synthesizes a warm brass/trumpet note using detuned oscillators through a
 * blooming lowpass filter (models the air-pressure brass attack without harshness).
 */
function playTrumpetNote(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  durationSec: number,
  gainPeak: number,
  options?: { vibrato?: boolean; slideToFreq?: number },
): void {
  const oscMain = ctx.createOscillator();
  const oscDetune = ctx.createOscillator();
  const detuneGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  oscMain.type = "sawtooth";
  oscMain.frequency.setValueAtTime(freq, startTime);

  oscDetune.type = "sawtooth";
  oscDetune.frequency.setValueAtTime(freq * 1.004, startTime);
  detuneGain.gain.setValueAtTime(0.45, startTime);

  if (options?.slideToFreq) {
    const slideStart = startTime + Math.min(0.06, durationSec * 0.25);
    oscMain.frequency.setValueAtTime(freq, slideStart);
    oscMain.frequency.exponentialRampToValueAtTime(
      options.slideToFreq,
      startTime + durationSec,
    );
    oscDetune.frequency.setValueAtTime(freq * 1.004, slideStart);
    oscDetune.frequency.exponentialRampToValueAtTime(
      options.slideToFreq * 1.004,
      startTime + durationSec,
    );
  }

  // Subtle brass vibrato on sustained final note
  if (options?.vibrato) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(5.5, startTime);
    lfoGain.gain.setValueAtTime(4.2, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(oscMain.frequency);
    lfoGain.connect(oscDetune.frequency);
    lfo.start(startTime + 0.08);
    lfo.stop(startTime + durationSec + 0.04);
  }

  // Brass filter envelope: starts warm, blooms bright on attack, settles smoothly
  filter.type = "lowpass";
  filter.Q.setValueAtTime(2.0, startTime);
  filter.frequency.setValueAtTime(freq * 1.3, startTime);
  filter.frequency.exponentialRampToValueAtTime(
    Math.min(freq * 4.2, 3000),
    startTime + Math.min(0.038, durationSec * 0.4),
  );
  filter.frequency.exponentialRampToValueAtTime(
    freq * 2.2,
    startTime + durationSec,
  );

  // Crisp tongued brass amplitude envelope
  const attackEnd = startTime + 0.018;
  const releaseStart = Math.max(attackEnd, startTime + durationSec - 0.055);
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gainPeak, attackEnd);
  env.gain.linearRampToValueAtTime(gainPeak * 0.82, releaseStart);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  oscMain.connect(filter);
  oscDetune.connect(detuneGain);
  detuneGain.connect(filter);
  filter.connect(env);
  env.connect(ctx.destination);

  oscMain.start(startTime);
  oscDetune.start(startTime);
  oscMain.stop(startTime + durationSec + 0.03);
  oscDetune.stop(startTime + durationSec + 0.03);
}

/**
 * Crisp card sweep + celebratory 4-note brass trumpet fanfare (G4-C5-E5-G5!)
 * when the player scores a Scopa.
 */
export function playScopaSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Crisp table sweep whoosh
    playNoiseFlick(ctx, now, 0.1, 1400, 0.12);
    // Classic 4-note bugle/trumpet fanfare: G4 -> C5 -> E5 -> G5!
    playTrumpetNote(ctx, 392.0, now + 0.02, 0.105, 0.085);
    playTrumpetNote(ctx, 523.25, now + 0.13, 0.105, 0.09);
    playTrumpetNote(ctx, 659.25, now + 0.24, 0.105, 0.095);
    playTrumpetNote(ctx, 783.99, now + 0.36, 0.42, 0.11, { vibrato: true });
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Playful descending brass "wah-wah-waaah" sting when the CPU scores a Scopa.
 */
export function playCpuScopaSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Crisp table sweep whoosh
    playNoiseFlick(ctx, now, 0.1, 1200, 0.11);
    // Chromatic low-brass descent: D4 -> Db4 -> C4 sliding gently down to B3
    playTrumpetNote(ctx, 293.66, now + 0.03, 0.16, 0.085);
    playTrumpetNote(ctx, 277.18, now + 0.2, 0.16, 0.085);
    playTrumpetNote(ctx, 261.63, now + 0.37, 0.36, 0.09, {
      slideToFreq: 246.94,
    });
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Soft two-note chime when a non-final round finishes and the score summary appears.
 */
export function playRoundCompleteSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playCoinChime(ctx, 659.25, now, 0.32, 0.055); // E5
    playCoinChime(ctx, 880.0, now + 0.1, 0.42, 0.055); // A5
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Crisp vintage cash-register "ka-ching!" (drawer latch + bright metallic bell + coin clink)
 * when the Settebello (7 of Coins) is claimed.
 */
export function playSettebelloSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // "Ka-" mechanical drawer latch & slide clack
    playNoiseFlick(ctx, now, 0.045, 2900, 0.14);
    playNoiseFlick(ctx, now + 0.048, 0.04, 4300, 0.13);
    playCoinChime(ctx, 1120, now + 0.015, 0.045, 0.04);

    // "-Ching!" bright metallic register bell (fundamental + inharmonic bell partials)
    const bellStart = now + 0.095;
    playNoiseFlick(ctx, bellStart, 0.018, 5200, 0.09); // crisp hammer ping
    const bellPartials: Array<[number, number, number]> = [
      [1318.51, 0.65, 0.085], // E6 fundamental
      [2637.02, 0.45, 0.042], // E7 octave shimmer
      [3639.0, 0.3, 0.028], // 2.76x metallic bell ring
      [5210.0, 0.16, 0.016], // high brass brilliance
    ];
    for (const [freq, duration, peak] of bellPartials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, bellStart);
      gain.gain.setValueAtTime(0.0001, bellStart);
      gain.gain.linearRampToValueAtTime(peak, bellStart + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, bellStart + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(bellStart);
      osc.stop(bellStart + duration + 0.02);
    }

    // Subtle trailing coin clink right behind the bell
    playCoinChime(ctx, 1975.53, bellStart + 0.08, 0.26, 0.032); // B6
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Clean celebratory coin-bell chord when the player wins the match.
 */
export function playMatchWinSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playCoinChime(ctx, freq, now + idx * 0.07, 0.5, 0.065);
    });
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Soft, mellow descending two-note chime when the Computer wins the match.
 */
export function playMatchLoseSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playCoinChime(ctx, 440.0, now, 0.35, 0.055); // A4
    playCoinChime(ctx, 349.23, now + 0.14, 0.48, 0.055); // F4
  } catch {
    // Ignore audio synthesis errors
  }
}
