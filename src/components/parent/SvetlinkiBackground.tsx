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

// Reduced from 20 to 8 symbols for better performance
// Strategically placed to cover corners and edges (visible around cards)
const mathSymbols: MathSymbol[] = [
  { symbol: '∞', left: '5%', top: '12%', size: 32, delay: 0, opacity: 0.3, rotate: -5 },
  { symbol: 'π', left: '92%', top: '18%', size: 30, delay: 1, opacity: 0.28, rotate: 12 },
  { symbol: '√', left: '8%', top: '85%', size: 34, delay: 2, opacity: 0.32, rotate: -8 },
  { symbol: 'α', left: '88%', top: '82%', size: 32, delay: 3, opacity: 0.3, rotate: 10 },
  { symbol: '×', left: '15%', top: '45%', size: 28, delay: 1.5, opacity: 0.25, rotate: -12 },
  { symbol: '+', left: '85%', top: '50%', size: 30, delay: 2.5, opacity: 0.27, rotate: 15 },
  { symbol: '÷', left: '50%', top: '8%', size: 26, delay: 0.5, opacity: 0.22, rotate: 8 },
  { symbol: '≠', left: '48%', top: '92%', size: 28, delay: 3.5, opacity: 0.25, rotate: -10 },
]

// Reduced from 15 to 5 particles for better performance
// Positioned at corners for subtle ambient effect
const particles: Particle[] = [
  { left: '5%', top: '15%', size: 3, duration: 10, delay: 0 },
  { left: '92%', top: '20%', size: 2, duration: 12, delay: 2 },
  { left: '8%', top: '80%', size: 4, duration: 9, delay: 1 },
  { left: '90%', top: '75%', size: 3, duration: 11, delay: 3 },
  { left: '50%', top: '5%', size: 2, duration: 14, delay: 1.5 },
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
          style={
            {
              // Core positioning (inline as fallback)
              position: 'absolute',
              left: s.left,
              top: s.top,
              fontSize: `${s.size}px`,
              animationDelay: `${s.delay}s`,
              '--base-opacity': s.opacity,
              '--rotate': `${s.rotate}deg`,
            } as React.CSSProperties
          }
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
