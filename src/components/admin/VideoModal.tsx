/**
 * 📹 VideoModal - Add/Edit video modal
 *
 * Features:
 * - YouTube ID input with auto-thumbnail generation
 * - Preview of video thumbnail
 * - Duration input in minutes:seconds format
 * - Order number for sorting
 * - Active/Inactive toggle
 */

import { useState, useEffect } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Video, FileText, Hash, ToggleLeft, Clock, Play, ExternalLink } from 'lucide-react'
import {
  useAddVideo,
  useUpdateVideo,
  extractYouTubeId,
  getYouTubeThumbnail,
  formatVideoDuration,
} from '@/hooks/useVideoSystem'
import type { Video as VideoType, VideoFormValues } from '@/types'

interface VideoModalProps {
  video?: VideoType | null
  onClose: () => void
  nextOrder?: number // For new videos - suggested order number
}

export default function VideoModal({ video, onClose, nextOrder = 1 }: VideoModalProps) {
  // Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addVideo = useAddVideo()
  const updateVideo = useUpdateVideo()

  // Duration in minutes and seconds for easier input
  const [durationMinutes, setDurationMinutes] = useState(0)
  const [durationSeconds, setDurationSeconds] = useState(0)

  const [formData, setFormData] = useState<VideoFormValues>({
    title: '',
    description: '',
    youtubeId: '',
    thumbnailUrl: '',
    duration: 0,
    order: nextOrder,
    isActive: true,
  })

  // YouTube URL/ID input field (can paste full URL or just ID)
  const [youtubeInput, setYoutubeInput] = useState('')

  // Load video data if editing
  useEffect(() => {
    if (video) {
      setFormData({
        title: video.title,
        description: video.description,
        youtubeId: video.youtubeId,
        thumbnailUrl: video.thumbnailUrl || '',
        duration: video.duration,
        order: video.order,
        isActive: video.isActive,
      })
      setYoutubeInput(video.youtubeId)
      // Convert duration to minutes:seconds
      const mins = Math.floor(video.duration / 60)
      const secs = video.duration % 60
      setDurationMinutes(mins)
      setDurationSeconds(secs)
    }
  }, [video])

  // Update duration when minutes/seconds change
  useEffect(() => {
    const totalSeconds = durationMinutes * 60 + durationSeconds
    setFormData((prev) => ({ ...prev, duration: totalSeconds }))
  }, [durationMinutes, durationSeconds])

  // Handle YouTube input change (extract ID from URL if needed)
  const handleYoutubeInputChange = (value: string) => {
    setYoutubeInput(value)
    const extractedId = extractYouTubeId(value)
    if (extractedId) {
      setFormData((prev) => ({
        ...prev,
        youtubeId: extractedId,
        thumbnailUrl: getYouTubeThumbnail(extractedId, 'hq'),
      }))
    } else {
      setFormData((prev) => ({
        ...prev,
        youtubeId: value,
        thumbnailUrl: value ? getYouTubeThumbnail(value, 'hq') : '',
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.youtubeId) {
      return
    }

    if (video) {
      await updateVideo.mutateAsync({
        id: video.id,
        data: formData,
      })
    } else {
      await addVideo.mutateAsync(formData)
    }

    onClose()
  }

  const isLoading = addVideo.isPending || updateVideo.isPending

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-rose-500 to-pink-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Video className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="video-modal-title" className="text-xl font-bold text-white">
                {video ? 'Редактиране на видео' : 'Ново видео'}
              </h2>
              <p className="text-white/80 text-sm">
                {video ? 'Променете данните за видеото' : 'Добавете ново видео в системата'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-xl transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-4">
            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* Title */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                    <Video className="w-4 h-4 text-rose-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Заглавие</h3>
                </div>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Урок 1: Въведение"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>

              {/* YouTube ID with Preview */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <Play className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">YouTube видео</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50"
                      placeholder="YouTube URL или ID (напр. dQw4w9WgXcQ)"
                      value={youtubeInput}
                      onChange={(e) => handleYoutubeInputChange(e.target.value)}
                    />
                    <p className="text-xs text-gray-500">
                      Поставете YouTube линк или само ID на видеото
                    </p>
                    {formData.youtubeId && (
                      <a
                        href={`https://www.youtube.com/watch?v=${formData.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm text-rose-600 hover:text-rose-700"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Отвори в YouTube
                      </a>
                    )}
                  </div>

                  {/* Thumbnail Preview */}
                  <div className="flex items-center justify-center">
                    {formData.thumbnailUrl ? (
                      <div className="relative rounded-xl overflow-hidden shadow-lg">
                        <img
                          src={formData.thumbnailUrl}
                          alt="Video thumbnail"
                          className="w-full max-w-[240px] aspect-video object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://via.placeholder.com/320x180?text=No+Preview'
                          }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <div className="w-12 h-12 bg-white/90 rounded-full flex items-center justify-center">
                            <Play className="w-6 h-6 text-rose-600 ml-1" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full max-w-[240px] aspect-video bg-gray-100 rounded-xl flex items-center justify-center">
                        <p className="text-gray-400 text-sm">Превю на видеото</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-gray-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Описание</h3>
                </div>
                <textarea
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50 min-h-[100px] resize-y"
                  placeholder="Описание на съдържанието на видеото..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              {/* Duration */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Clock className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Времетраене</h3>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="999"
                    className="w-20 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50 text-center"
                    placeholder="0"
                    value={durationMinutes || ''}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                  />
                  <span className="text-gray-500 font-medium">:</span>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    className="w-20 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50 text-center"
                    placeholder="00"
                    value={durationSeconds || ''}
                    onChange={(e) => setDurationSeconds(Math.min(59, Number(e.target.value) || 0))}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Формат: минути : секунди
                  {formData.duration > 0 && (
                    <span className="ml-2 text-rose-600">
                      ({formatVideoDuration(formData.duration)})
                    </span>
                  )}
                </p>
              </div>

              {/* Order */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Hash className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Пореден номер</h3>
                </div>
                <input
                  type="number"
                  required
                  min="1"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="1"
                  value={formData.order || ''}
                  onChange={(e) => setFormData({ ...formData, order: Number(e.target.value) || 1 })}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Определя подредбата в списъка
                </p>
              </div>

              {/* Active Status */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <ToggleLeft className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Статус</h3>
                </div>
                <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="w-5 h-5 text-rose-500 rounded focus:ring-rose-500"
                  />
                  <div>
                    <span className="font-medium text-gray-700">Видеото е активно</span>
                    <p className="text-xs text-gray-500">
                      Неактивните видеа не се показват на учениците
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="sticky bottom-0 z-20 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
            >
              Отказ
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-xl hover:from-rose-600 hover:to-pink-600 transition-all font-medium shadow-lg shadow-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {video ? 'Запази промените' : 'Добави видео'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
