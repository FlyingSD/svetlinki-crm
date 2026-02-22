/**
 * Game Feedback - Sounds & Haptics for game feel
 *
 * @description Simple utilities for:
 * - Haptic vibration (mobile)
 * - Sound effects via Web Audio API (no files needed!)
 */

// Audio context (lazy init)
let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null
  }
  if (!audioCtx) {
    audioCtx = new (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    )()
  }
  return audioCtx
}

/**
 * Play a simple tone
 */
function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.3
) {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }

  const oscillator = ctx.createOscillator()
  const gainNode = ctx.createGain()

  oscillator.connect(gainNode)
  gainNode.connect(ctx.destination)

  oscillator.frequency.value = frequency
  oscillator.type = type

  // Fade out for smoother sound
  gainNode.gain.setValueAtTime(volume, ctx.currentTime)
  gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration)

  oscillator.start(ctx.currentTime)
  oscillator.stop(ctx.currentTime + duration)
}

/**
 * Play a sequence of tones (for melodies)
 */
function playSequence(notes: Array<{ freq: number; dur: number }>, type: OscillatorType = 'sine') {
  const ctx = getAudioContext()
  if (!ctx) {
    return
  }

  let time = ctx.currentTime
  notes.forEach(({ freq, dur }) => {
    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)

    oscillator.frequency.value = freq
    oscillator.type = type

    gainNode.gain.setValueAtTime(0.2, time)
    gainNode.gain.exponentialRampToValueAtTime(0.01, time + dur)

    oscillator.start(time)
    oscillator.stop(time + dur)

    time += dur * 0.8 // Slight overlap for smoother sound
  })
}

/**
 * Sound effects
 */
export const sounds = {
  // Light tap - short high click
  tap: () => playTone(800, 0.05, 'square', 0.1),

  // Coin collect - classic Mario coin sound
  coin: () => {
    playTone(987, 0.1, 'square', 0.2) // B5
    setTimeout(() => playTone(1319, 0.15, 'square', 0.2), 80) // E6
  },

  // Success - simple pleasant chime
  success: () => playTone(1047, 0.2, 'sine', 0.15), // C6 - higher bell

  // Level up - triumphant fanfare
  levelUp: () =>
    playSequence(
      [
        { freq: 523, dur: 0.1 }, // C5
        { freq: 659, dur: 0.1 }, // E5
        { freq: 784, dur: 0.1 }, // G5
        { freq: 1047, dur: 0.3 }, // C6
      ],
      'triangle'
    ),

  // Error - low buzz
  error: () => playTone(200, 0.2, 'sawtooth', 0.15),
}

/**
 * Trigger haptic feedback (mobile only)
 */
export function haptic(type: 'light' | 'medium' | 'heavy' = 'light') {
  if (!navigator.vibrate) {
    return
  }

  const patterns = {
    light: 10,
    medium: 25,
    heavy: 50,
  }

  navigator.vibrate(patterns[type])
}

/**
 * Haptic patterns for specific actions
 */
export const hapticPatterns = {
  tap: () => haptic('light'),
  success: () => haptic('medium'),
  levelUp: () => navigator.vibrate?.([50, 30, 50, 30, 100]),
  error: () => navigator.vibrate?.([100, 50, 100]),
  coins: () => navigator.vibrate?.([10, 20, 10, 20, 10]),
}

/**
 * Combined feedback - sound + haptic
 */
export const feedback = {
  tap: () => {
    sounds.tap()
    hapticPatterns.tap()
  },
  coin: () => {
    sounds.coin()
    hapticPatterns.coins()
  },
  success: () => {
    sounds.success()
    hapticPatterns.success()
  },
  levelUp: () => {
    sounds.levelUp()
    hapticPatterns.levelUp()
  },
  error: () => {
    sounds.error()
    hapticPatterns.error()
  },
}
