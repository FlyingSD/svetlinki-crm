/**
 * SvetlinkiBackground Component
 *
 * Creates the animated background effect from svetlinki.com
 * - Radial gradient glow
 * - Floating math symbols
 * - Floating particles
 */

import { useMemo } from 'react'
import './SvetlinkiBackground.css'

interface MathSymbol {
  symbol: string
  left: string
  top: string
  size: number
  delay: number
  opacity: number
  rotate: number
}

interface Particle {
  left: string
  top: string
  size: number
  duration: number
  delay: number
}

const mathSymbols: MathSymbol[] = [
  { symbol: '∞', left: '5%', top: '12%', size: 32, delay: 0, opacity: 0.3, rotate: -5 },
  { symbol: 'π', left: '15%', top: '65%', size: 28, delay: 1.2, opacity: 0.25, rotate: 12 },
  { symbol: '√', left: '25%', top: '25%', size: 36, delay: 2.4, opacity: 0.35, rotate: -8 },
  { symbol: '42', left: '35%', top: '78%', size: 30, delay: 3.6, opacity: 0.28, rotate: 15 },
  { symbol: 'α', left: '42%', top: '18%', size: 34, delay: 4.8, opacity: 0.32, rotate: -12 },
  { symbol: '≠', left: '52%', top: '55%', size: 29, delay: 6, opacity: 0.27, rotate: 8 },
  { symbol: '÷', left: '62%', top: '32%', size: 33, delay: 0.8, opacity: 0.3, rotate: -10 },
  { symbol: '+', left: '72%', top: '70%', size: 31, delay: 1.6, opacity: 0.29, rotate: 18 },
  { symbol: '×', left: '78%', top: '15%', size: 35, delay: 2.8, opacity: 0.33, rotate: -15 },
  { symbol: '∫', left: '88%', top: '48%', size: 30, delay: 4, opacity: 0.26, rotate: 10 },
  { symbol: '≡', left: '8%', top: '82%', size: 32, delay: 5.2, opacity: 0.31, rotate: -7 },
  { symbol: '△', left: '18%', top: '38%', size: 28, delay: 6.4, opacity: 0.24, rotate: 14 },
  { symbol: '▽', left: '28%', top: '88%', size: 34, delay: 0.4, opacity: 0.34, rotate: -9 },
  { symbol: '○', left: '38%', top: '42%', size: 29, delay: 1.8, opacity: 0.28, rotate: 11 },
  { symbol: '∞', left: '48%', top: '75%', size: 33, delay: 3.2, opacity: 0.32, rotate: -13 },
  { symbol: 'π', left: '58%', top: '22%', size: 31, delay: 4.4, opacity: 0.3, rotate: 16 },
  { symbol: '√', left: '68%', top: '58%', size: 35, delay: 5.6, opacity: 0.29, rotate: -11 },
  { symbol: 'α', left: '82%', top: '85%', size: 30, delay: 6.8, opacity: 0.27, rotate: 9 },
  { symbol: '≠', left: '92%', top: '28%', size: 32, delay: 1.4, opacity: 0.31, rotate: -14 },
  { symbol: '÷', left: '12%', top: '52%', size: 28, delay: 2.6, opacity: 0.25, rotate: 7 },
]

const particles: Particle[] = [
  { left: '3%', top: '10%', size: 3, duration: 8, delay: 0 },
  { left: '12%', top: '45%', size: 2, duration: 11, delay: 1.5 },
  { left: '22%', top: '78%', size: 4, duration: 9, delay: 3 },
  { left: '31%', top: '22%', size: 1, duration: 13, delay: 4.5 },
  { left: '39%', top: '56%', size: 5, duration: 7, delay: 6 },
  { left: '47%', top: '88%', size: 3, duration: 12, delay: 0.8 },
  { left: '56%', top: '15%', size: 2, duration: 10, delay: 2.3 },
  { left: '64%', top: '62%', size: 4, duration: 14, delay: 3.8 },
  { left: '73%', top: '35%', size: 1, duration: 9, delay: 5.3 },
  { left: '81%', top: '72%', size: 3, duration: 11, delay: 1.2 },
  { left: '89%', top: '8%', size: 5, duration: 8, delay: 2.7 },
  { left: '95%', top: '51%', size: 2, duration: 13, delay: 4.2 },
  { left: '7%', top: '92%', size: 4, duration: 7, delay: 5.7 },
  { left: '16%', top: '28%', size: 3, duration: 15, delay: 0.5 },
  { left: '26%', top: '68%', size: 1, duration: 10, delay: 2 },
]

interface SvetlinkiBackgroundProps {
  showParticles?: boolean
  showSymbols?: boolean
}

export default function SvetlinkiBackground({
  showParticles = true,
  showSymbols = true,
}: SvetlinkiBackgroundProps) {
  // Memoize to prevent re-renders
  const symbolElements = useMemo(
    () =>
      mathSymbols.map((s, i) => (
        <div
          key={`symbol-${i}`}
          className="academic-symbol"
          style={{
            // Core positioning (inline as fallback)
            position: 'absolute',
            left: s.left,
            top: s.top,
            fontSize: `${s.size}px`,
            animationDelay: `${s.delay}s`,
            '--base-opacity': s.opacity,
            '--rotate': `${s.rotate}deg`,
          } as React.CSSProperties}
        >
          {s.symbol}
        </div>
      )),
    []
  )

  const particleElements = useMemo(
    () =>
      particles.map((p, i) => (
        <div
          key={`particle-${i}`}
          className="particle"
          style={{
            // Core positioning (inline as fallback)
            position: 'absolute',
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      )),
    []
  )

  // Inline style fallbacks for critical positioning
  const fixedFullScreen: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    overflow: 'hidden',
  }

  return (
    <>
      {/* Background gradient layer */}
      <div className="svetlinki-bg-layer" style={{ ...fixedFullScreen, zIndex: -2 }} />

      {/* Optional glow overlay */}
      <div className="svetlinki-glow-overlay" style={{ ...fixedFullScreen, zIndex: -1 }} />

      {/* Floating math symbols */}
      {showSymbols && (
        <div className="floating-symbols" style={{ ...fixedFullScreen, zIndex: 0 }}>
          {symbolElements}
        </div>
      )}

      {/* Floating particles */}
      {showParticles && (
        <div className="floating-particles" style={{ ...fixedFullScreen, zIndex: 0 }}>
          {particleElements}
        </div>
      )}
    </>
  )
}
