/**
 * StudentInfoCard - Clean glassmorphism student identity card
 *
 * @description Shows student info with:
 * - Student name prominently displayed
 * - Group info
 * - Clean glassmorphism design
 */

import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'

interface StudentInfoCardProps {
  name: string
  group?: string
  studyType?: string
}

export function StudentInfoCard({
  name,
  group,
}: StudentInfoCardProps) {
  return (
    <motion.div
      className="glass-panel p-4 rounded-2xl relative overflow-hidden"
      style={{
        borderLeft: '3px solid #6E8EF0',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(110, 142, 240, 0.3) inset',
      }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
    >
      {/* Subtle glow accent */}
      <div className="absolute -right-4 -top-4 w-24 h-24 bg-blue-500/20 blur-2xl rounded-full pointer-events-none" />

      <div className="flex items-center gap-3 relative z-10">
        {/* Icon */}
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
            boxShadow: '0 0 15px rgba(110, 142, 240, 0.4)',
          }}
        >
          <Sparkles className="w-6 h-6 text-white" strokeWidth={2.5} />
        </div>

        {/* Name and group */}
        <div className="flex-1 min-w-0">
          <h2
            className="text-xl text-white truncate drop-shadow-glow font-extrabold"
            style={{ fontFamily: 'Nunito, sans-serif' }}
          >
            {name}
          </h2>
          {group && (
            <div
              className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-lg"
              style={{
                background: 'rgba(110, 142, 240, 0.2)',
                border: '1px solid rgba(110, 142, 240, 0.4)',
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#6E8EF0' }}
              />
              <p
                className="text-xs font-bold"
                style={{
                  fontFamily: 'Quicksand, sans-serif',
                  color: '#FFFFFF',
                }}
              >
                {group}
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
