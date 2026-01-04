/**
 * ParentVideoPage - Mobile-first video player for parents
 *
 * @description Displays accessible videos for the selected child
 * - True accordion behavior: only one video open at a time
 * - Auto-scroll to opened video
 * - Responsive YouTube player (16:9)
 * - Mobile-first dark theme matching parent portal
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Play, Clock, ChevronDown, Film, X } from 'lucide-react'

// Hooks
import { useChildContext } from '@/components/parent/ParentLayout'
import { useStudentAccessibleVideos, formatVideoDuration } from '@/hooks/useVideoSystem'

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring' as const,
      stiffness: 120,
      damping: 14,
    },
  },
}


// Character colors (matching parent portal theme)
const characterColors = [
  { name: 'Искрица', color: '#FFD832', border: '#FFE566', glow: 'rgba(255, 216, 50, 0.3)' },
  { name: 'Жара', color: '#FF8C00', border: '#FFA033', glow: 'rgba(255, 140, 0, 0.3)' },
  { name: 'Лъчко', color: '#00CDB8', border: '#33D9C7', glow: 'rgba(0, 205, 184, 0.3)' },
  { name: 'Сияна', color: '#6E8EF0', border: '#8BA5F5', glow: 'rgba(110, 142, 240, 0.3)' },
]

export default function ParentVideoPage() {
  const { selectedChildId, selectedChild } = useChildContext()
  const { accessibleVideos, loading } = useStudentAccessibleVideos(selectedChildId || '')

  const [expandedVideoId, setExpandedVideoId] = useState<string | null>(null)
  const videoRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // Defensive: ensure videos is always an array
  const safeVideos = accessibleVideos || []

  // Get color theme based on video order
  const getColorTheme = (index: number) => {
    return characterColors[index % characterColors.length]
  }

  // Handle accordion toggle with auto-scroll
  const handleToggle = useCallback((videoId: string) => {
    setExpandedVideoId((prev) => {
      const newId = prev === videoId ? null : videoId
      return newId
    })
  }, [])

  // Scroll to expanded video after animation
  useEffect(() => {
    if (expandedVideoId) {
      // Small delay to let the accordion expand
      const timer = setTimeout(() => {
        const element = videoRefs.current[expandedVideoId]
        if (element) {
          element.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        }
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [expandedVideoId])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#FDD649] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/60" style={{ fontFamily: 'Quicksand, sans-serif' }}>
            Зареждане на видеа...
          </p>
        </div>
      </div>
    )
  }

  if (safeVideos.length === 0) {
    return (
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="flex flex-col items-center justify-center h-full text-center px-6"
      >
        <motion.div variants={itemVariants}>
          <div
            className="w-24 h-24 rounded-full mx-auto mb-6 flex items-center justify-center"
            style={{
              background: 'rgba(110, 142, 240, 0.1)',
              border: '2px dashed rgba(110, 142, 240, 0.3)',
            }}
          >
            <Film className="w-12 h-12 text-[#6E8EF0]/40" />
          </div>
        </motion.div>
        <motion.h2
          variants={itemVariants}
          className="text-xl font-bold text-white mb-2"
          style={{ fontFamily: 'Nunito, sans-serif' }}
        >
          Няма налични видеа
        </motion.h2>
        <motion.p
          variants={itemVariants}
          className="text-white/50"
          style={{ fontFamily: 'Quicksand, sans-serif' }}
        >
          Учителят все още не е добавил видеа за {selectedChild?.name?.split(' ')[0] || 'ученика'}
        </motion.p>
      </motion.div>
    )
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-3 pb-4"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-2">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{
            background: 'linear-gradient(135deg, #FF8C00, #FFA033)',
            boxShadow: '0 0 15px rgba(255, 140, 0, 0.3)',
          }}
        >
          <Film className="w-4 h-4 text-white" />
        </div>
        <h3 className="text-lg font-bold text-white" style={{ fontFamily: 'Nunito, sans-serif' }}>
          Видеа
        </h3>
        <span className="text-white/40 text-sm">({safeVideos.length})</span>
      </motion.div>

      {/* Video Accordion List */}
      <div className="space-y-2">
        {safeVideos.map((video, index) => {
          const isExpanded = expandedVideoId === video.id
          const colorTheme = getColorTheme(index)

          return (
            <motion.div
              key={video.id}
              variants={itemVariants}
              ref={(el) => {
                videoRefs.current[video.id] = el
              }}
              className="scroll-mt-4"
            >
              <div
                className={`glass-panel rounded-xl overflow-hidden transition-all ${
                  isExpanded ? 'ring-2' : ''
                }`}
                style={
                  {
                    borderLeft: `3px solid ${isExpanded ? colorTheme.color : 'transparent'}`,
                    boxShadow: isExpanded
                      ? `0 4px 20px rgba(0, 0, 0, 0.4), 0 0 0 1px ${colorTheme.glow} inset`
                      : undefined,
                    '--ring-color': colorTheme.color,
                  } as React.CSSProperties
                }
              >
                {/* Accordion Header (clickable) */}
                <button
                  onClick={() => handleToggle(video.id)}
                  className="w-full p-3 flex items-center gap-3 text-left transition-all active:scale-[0.99]"
                >
                  {/* Thumbnail */}
                  <div className="relative w-16 h-10 rounded-lg overflow-hidden bg-black/40 flex-shrink-0">
                    {video.thumbnailUrl ? (
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Play className="w-4 h-4 text-white/40" />
                      </div>
                    )}
                    {/* Play overlay */}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center"
                        style={{
                          background: isExpanded
                            ? `linear-gradient(135deg, ${colorTheme.color}, ${colorTheme.border})`
                            : 'rgba(255, 255, 255, 0.2)',
                        }}
                      >
                        <Play className="w-3 h-3 text-white ml-0.5" />
                      </div>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div
                      className={`font-bold text-sm truncate ${
                        isExpanded ? 'text-white' : 'text-white/80'
                      }`}
                      style={{ fontFamily: 'Quicksand, sans-serif' }}
                    >
                      {video.title}
                    </div>
                    <div className="text-xs text-white/40 flex items-center gap-2 mt-0.5">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                        style={{
                          background: `${colorTheme.color}20`,
                          color: colorTheme.color,
                        }}
                      >
                        #{video.order}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatVideoDuration(video.duration)}
                      </span>
                    </div>
                  </div>

                  {/* Expand/Collapse Icon */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                      isExpanded ? 'bg-white/10 rotate-180' : 'bg-white/5'
                    }`}
                  >
                    <ChevronDown
                      className={`w-5 h-5 transition-colors ${
                        isExpanded ? 'text-white' : 'text-white/40'
                      }`}
                    />
                  </div>
                </button>

                {/* Expandable Content (Video Player) */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      {/* YouTube Player */}
                      <div className="relative w-full aspect-video bg-black">
                        <iframe
                          src={`https://www.youtube.com/embed/${video.youtubeId}?rel=0&modestbranding=1&autoplay=1`}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full"
                        />
                      </div>

                      {/* Video Description */}
                      {video.description && (
                        <div className="p-3 pt-2 border-t border-white/5">
                          <p
                            className="text-sm text-white/70 leading-relaxed"
                            style={{ fontFamily: 'Quicksand, sans-serif' }}
                          >
                            {video.description}
                          </p>
                        </div>
                      )}

                      {/* Close Button */}
                      <div className="px-3 pb-3">
                        <button
                          onClick={() => setExpandedVideoId(null)}
                          className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                        >
                          <X className="w-4 h-4" />
                          Затвори
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Total Duration */}
      <motion.div variants={itemVariants}>
        <div className="glass-panel rounded-xl p-4 flex items-center justify-between">
          <span className="text-white/60 text-sm" style={{ fontFamily: 'Quicksand, sans-serif' }}>
            Общо времетраене:
          </span>
          <span className="font-bold text-[#FDD649]" style={{ fontFamily: 'Nunito, sans-serif' }}>
            {formatVideoDuration(safeVideos.reduce((sum, v) => sum + v.duration, 0))}
          </span>
        </div>
      </motion.div>
    </motion.div>
  )
}
