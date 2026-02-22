/**
 * NotesSheet - Notebook Stack Display for Teacher Notes
 *
 * @description Shows teacher notes as colorful notebook pages:
 * - Each note is a glass card with character color accent
 * - Stacked vertically with slight rotation
 * - Math symbol decorations
 * - Playful, game-like aesthetic matching Svetlinki design
 */

import { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, PenLine, Sparkles } from 'lucide-react'
import { format } from 'date-fns'
import { bg } from 'date-fns/locale'
import type { ParentNote } from '@/types'

interface NotesSheetProps {
  isOpen: boolean
  onClose: () => void
  notes: ParentNote[]
  childName?: string
}

// Character colors for cycling through notes
const characterColors = [
  {
    name: 'Искрица',
    color: '#FFD832',
    border: '#FFE566',
    glow: 'rgba(255, 216, 50, 0.3)',
    symbol: '✨',
  },
  {
    name: 'Жара',
    color: '#FF8C00',
    border: '#FFA033',
    glow: 'rgba(255, 140, 0, 0.3)',
    symbol: '🔥',
  },
  {
    name: 'Лъчко',
    color: '#00CDB8',
    border: '#33D9C7',
    glow: 'rgba(0, 205, 184, 0.3)',
    symbol: '💚',
  },
  {
    name: 'Сияна',
    color: '#6E8EF0',
    border: '#8BA5F5',
    glow: 'rgba(110, 142, 240, 0.3)',
    symbol: '💙',
  },
]

const mathDoodles = ['∞', 'π', '√', '∑', '△', '○', '÷', '×', '≈', '≠']

export function NotesSheet({ isOpen, onClose, notes, childName }: NotesSheetProps) {
  // Sort notes by date (newest first)
  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => {
      const dateA =
        a.createdAt instanceof Date
          ? a.createdAt
          : 'toDate' in a.createdAt
            ? a.createdAt.toDate()
            : new Date()
      const dateB =
        b.createdAt instanceof Date
          ? b.createdAt
          : 'toDate' in b.createdAt
            ? b.createdAt.toDate()
            : new Date()
      return dateB.getTime() - dateA.getTime() // Newest first
    })
  }, [notes])

  if (!isOpen) {
    return null
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            role="presentation"
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] overflow-hidden rounded-t-3xl bg-[#1A254F] border-t border-white/20 shadow-2xl glass-panel animate-slide-up"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#1A254F]/95 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #FFD832, #FF8C00)',
                    boxShadow: '0 0 20px rgba(255, 216, 50, 0.4)',
                  }}
                >
                  <PenLine className="w-5 h-5 text-white" strokeWidth={2.5} />
                </div>
                <div>
                  <h2
                    className="text-lg font-bold text-white"
                    style={{ fontFamily: 'Nunito, sans-serif' }}
                  >
                    Бележки от учителя
                  </h2>
                  {childName && (
                    <p
                      className="text-xs text-white/60"
                      style={{ fontFamily: 'Quicksand, sans-serif' }}
                    >
                      за {childName}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notes content */}
            <div className="p-5 overflow-y-auto max-h-[calc(85vh-80px)] no-scrollbar">
              {sortedNotes.length === 0 ? (
                /* Empty state */
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center py-12 text-center"
                >
                  <div
                    className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
                    style={{
                      background: 'rgba(255, 216, 50, 0.1)',
                      border: '2px dashed rgba(255, 216, 50, 0.3)',
                    }}
                  >
                    <Sparkles className="w-10 h-10 text-[#FFD832]/40" />
                  </div>
                  <h3
                    className="text-white/70 font-bold mb-2 text-base"
                    style={{ fontFamily: 'Nunito, sans-serif' }}
                  >
                    Все още няма бележки
                  </h3>
                  <p
                    className="text-white/50 text-sm max-w-[240px]"
                    style={{ fontFamily: 'Quicksand, sans-serif' }}
                  >
                    Когато учителят напише нещо важно, то ще се появи тук като бележка
                  </p>
                </motion.div>
              ) : (
                /* Notebook Stack */
                <div className="space-y-4 pb-4">
                  {sortedNotes.map((note, index) => {
                    const noteDate =
                      note.createdAt instanceof Date
                        ? note.createdAt
                        : 'toDate' in note.createdAt
                          ? note.createdAt.toDate()
                          : new Date()

                    const formattedDate = format(noteDate, 'd MMMM yyyy', { locale: bg })
                    const formattedTime = format(noteDate, 'HH:mm')

                    // Cycle through character colors
                    const colorTheme = characterColors[index % characterColors.length]

                    // Math doodle for decoration
                    const doodle = mathDoodles[index % mathDoodles.length]

                    return (
                      <motion.div
                        key={note.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: index * 0.06,
                          type: 'spring',
                          stiffness: 120,
                          damping: 18,
                        }}
                      >
                        {/* Clean Note Card - matching History sheet style */}
                        <div
                          className="relative glass-panel p-4 rounded-2xl overflow-hidden"
                          style={{
                            borderLeft: `3px solid ${colorTheme.color}`,
                            boxShadow: `0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px ${colorTheme.glow} inset`,
                          }}
                        >
                          {/* Math doodle decoration - subtle */}
                          <div
                            className="absolute top-2 right-2 text-xl opacity-10 select-none"
                            style={{
                              color: colorTheme.color,
                              fontFamily: 'Nunito, sans-serif',
                              fontWeight: 900,
                            }}
                          >
                            {doodle}
                          </div>

                          <div className="relative z-10">
                            {/* Header with icon and date */}
                            <div className="flex items-center gap-3 mb-3">
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                                style={{
                                  background: `linear-gradient(135deg, ${colorTheme.color}, ${colorTheme.border})`,
                                  boxShadow: `0 0 15px ${colorTheme.glow}`,
                                  color: '#1A254F',
                                  fontFamily: 'Nunito, sans-serif',
                                }}
                              >
                                {note.createdByName?.charAt(0).toUpperCase() || 'У'}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div
                                  className="text-sm font-bold text-white"
                                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                                >
                                  {note.createdByName}
                                </div>
                                <div
                                  className="text-xs text-white/50"
                                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                                >
                                  {formattedDate} • {formattedTime}
                                </div>
                              </div>
                            </div>

                            {/* Note content */}
                            <p
                              className="text-white text-sm leading-relaxed"
                              style={{
                                fontFamily: 'Quicksand, sans-serif',
                                fontWeight: 600,
                              }}
                            >
                              {note.text}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}

                  {/* End indicator */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: sortedNotes.length * 0.08 + 0.2 }}
                    className="flex items-center justify-center gap-3 py-6"
                  >
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-3 h-3 text-[#FFD832]/60" />
                      <span
                        className="text-[10px] text-white/40 uppercase tracking-wider font-bold"
                        style={{ fontFamily: 'Quicksand, sans-serif' }}
                      >
                        Всички бележки
                      </span>
                      <Sparkles className="w-3 h-3 text-[#00CDB8]/60" />
                    </div>
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  </motion.div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
