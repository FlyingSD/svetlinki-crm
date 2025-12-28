/**
 * MathCelebration - Colorful math symbols confetti animation
 *
 * @description Creates a confetti-like explosion of math symbols
 * when the child saves homework rows. Uses Svetlinki character colors
 * for a playful, rewarding visual feedback.
 */

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// Math symbols to use in celebration
const MATH_SYMBOLS = ['π', '∑', '∞', '÷', '×', '√', '=', '+', '−', 'Δ', 'α', 'β', '%', '∫', '≈']

// Svetlinki character colors - bright and saturated
const COLORS = [
  '#FFD832', // Искрица Yellow
  '#FF8C00', // Жара Orange
  '#00CDB8', // Лъчко Teal
  '#6E8EF0', // Сияна Blue
  '#FF6B9D', // Pink accent
  '#A855F7', // Purple accent
  '#10B981', // Green
]

interface Particle {
  id: number
  symbol: string
  color: string
  startX: number
  startY: number
  endX: number
  endY: number
  rotation: number
  scale: number
  delay: number
}

interface MathCelebrationProps {
  trigger: boolean
  onComplete?: () => void
  particleCount?: number
}

/**
 * Generate random particles for confetti-like celebration
 */
function generateParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    // Random angle for spread (biased upward initially)
    const angle = (Math.random() * 180 - 90) * (Math.PI / 180) // -90 to 90 degrees (upward fan)
    const velocity = 150 + Math.random() * 200 // How far particles travel

    return {
      id: i,
      symbol: MATH_SYMBOLS[Math.floor(Math.random() * MATH_SYMBOLS.length)],
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      // Start from center
      startX: (Math.random() - 0.5) * 40,
      startY: 0,
      // End position - spread out and fall down
      endX: Math.cos(angle) * velocity * (Math.random() > 0.5 ? 1 : -1),
      endY: Math.sin(angle) * velocity * -1 + 200, // Go up then gravity pulls down
      rotation: Math.random() * 1080 - 540, // Multiple spins
      scale: 0.8 + Math.random() * 0.6, // Larger scale
      delay: Math.random() * 0.1, // Quick stagger
    }
  })
}

export function MathCelebration({
  trigger,
  onComplete,
  particleCount = 20,
}: MathCelebrationProps) {
  const [particles, setParticles] = useState<Particle[]>([])
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    if (trigger) {
      setParticles(generateParticles(particleCount))
      setIsActive(true)

      // Clean up after animation
      const timer = setTimeout(() => {
        setIsActive(false)
        onComplete?.()
      }, 2000)

      return () => clearTimeout(timer)
    }
  }, [trigger, particleCount, onComplete])

  return (
    <AnimatePresence>
      {isActive && (
        <div className="math-celebration-container">
          {particles.map((particle) => (
            <motion.span
              key={particle.id}
              className="math-particle"
              style={{
                color: particle.color,
                textShadow: `0 0 8px ${particle.color}`,
                fontSize: `${particle.scale * 28}px`,
                fontWeight: 900,
              }}
              initial={{
                x: particle.startX,
                y: particle.startY,
                scale: 0,
                rotate: 0,
                opacity: 1,
              }}
              animate={{
                x: [particle.startX, particle.endX * 0.6, particle.endX],
                y: [particle.startY, particle.endY * -0.3, particle.endY],
                scale: [0, particle.scale * 1.2, particle.scale],
                rotate: particle.rotation,
                opacity: [1, 1, 1, 0],
              }}
              transition={{
                duration: 1.5,
                delay: particle.delay,
                ease: [0.25, 0.46, 0.45, 0.94],
                times: [0, 0.3, 0.7, 1], // Keyframe timing for opacity
              }}
            >
              {particle.symbol}
            </motion.span>
          ))}
        </div>
      )}
    </AnimatePresence>
  )
}
