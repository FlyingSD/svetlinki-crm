/**
 * ParentVideoPage - Mobile-first video player for parents
 *
 * @description Displays accessible videos for the selected child
 * - Responsive YouTube player (16:9)
 * - Video playlist with thumbnails
 * - Mobile-first dark theme matching parent portal
 */

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Play, Clock, ChevronRight, Film, PlayCircle } from 'lucide-react'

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

  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null)

  // Defensive: ensure videos is always an array
  const safeVideos = accessibleVideos || []

  // Auto-select first video when loaded
  const selectedVideo = useMemo(() => {
    if (!safeVideos.length) {
      return null
    }
    if (selectedVideoId) {
      return safeVideos.find((v) => v.id === selectedVideoId) || null
    }
    return safeVideos[0]
  }, [selectedVideoId, safeVideos])

  // Get color theme based on video order
  const getColorTheme = (index: number) => {
    return characterColors[index % characterColors.length]
  }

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
      className="space-y-4"
    >
      {/* Video Player Section */}
      <motion.div variants={itemVariants}>
        <div className="glass-panel rounded-2xl overflow-hidden">
          {/* YouTube Player */}
          <div className="relative w-full aspect-video bg-black">
            {selectedVideo ? (
              <iframe
                src={`https://www.youtube.com/embed/${selectedVideo.youtubeId}?rel=0&modestbranding=1`}
                title={selectedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <PlayCircle className="w-16 h-16 text-white/20" />
              </div>
            )}
          </div>

          {/* Current Video Info */}
          {selectedVideo && (
            <div className="p-4">
              <h2
                className="text-lg font-bold text-white mb-1"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                {selectedVideo.title}
              </h2>
              <div className="flex items-center gap-3 text-sm text-white/50">
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatVideoDuration(selectedVideo.duration)}
                </span>
                <span>•</span>
                <span>Видео #{selectedVideo.order}</span>
              </div>
              {selectedVideo.description && (
                <p
                  className="text-sm text-white/70 mt-3 leading-relaxed"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  {selectedVideo.description}
                </p>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Video Playlist */}
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-2 mb-3">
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
            Всички видеа
          </h3>
          <span className="text-white/40 text-sm">({safeVideos.length})</span>
        </div>

        <div className="space-y-2">
          {safeVideos.map((video, index) => {
            const isSelected = selectedVideo?.id === video.id
            const colorTheme = getColorTheme(index)

            return (
              <motion.button
                key={video.id}
                variants={itemVariants}
                onClick={() => setSelectedVideoId(video.id)}
                className={`w-full glass-panel rounded-xl p-3 flex items-center gap-3 text-left transition-all active:scale-[0.98] ${
                  isSelected ? 'ring-2' : ''
                }`}
                style={
                  {
                    borderLeft: isSelected
                      ? `3px solid ${colorTheme.color}`
                      : '3px solid transparent',
                    boxShadow: isSelected
                      ? `0 4px 16px rgba(0, 0, 0, 0.3), 0 0 0 1px ${colorTheme.glow} inset`
                      : undefined,
                    '--ring-color': colorTheme.color,
                  } as React.CSSProperties
                }
              >
                {/* Thumbnail */}
                <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-black/40 flex-shrink-0">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Play className="w-5 h-5 text-white/40" />
                    </div>
                  )}
                  {/* Play overlay */}
                  <div
                    className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                      isSelected ? 'bg-black/40' : 'bg-black/20'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center"
                      style={{
                        background: isSelected
                          ? `linear-gradient(135deg, ${colorTheme.color}, ${colorTheme.border})`
                          : 'rgba(255, 255, 255, 0.2)',
                      }}
                    >
                      <Play className="w-4 h-4 text-white ml-0.5" />
                    </div>
                  </div>
                  {/* Duration badge */}
                  <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/70 rounded text-[10px] text-white font-bold">
                    {formatVideoDuration(video.duration)}
                  </div>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div
                    className={`font-bold text-sm truncate ${
                      isSelected ? 'text-white' : 'text-white/80'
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
                    {video.description && (
                      <span className="truncate">{video.description.slice(0, 30)}...</span>
                    )}
                  </div>
                </div>

                {/* Arrow */}
                <ChevronRight
                  className={`w-5 h-5 flex-shrink-0 transition-colors ${
                    isSelected ? 'text-white' : 'text-white/30'
                  }`}
                />
              </motion.button>
            )
          })}
        </div>
      </motion.div>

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
