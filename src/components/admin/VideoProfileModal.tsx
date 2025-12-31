/**
 * 📹 VideoProfileModal - Add/Edit video access profile
 *
 * Profile types:
 * - 'all': Access to all active videos
 * - 'range': Access to videos from order N to M
 * - 'custom': Access to specific selected videos
 * - 'progressive': Unlock videos based on lessons attended
 */

import { useState, useEffect, useMemo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Shield, AlertTriangle, Users, TrendingUp } from 'lucide-react'
import {
  useAddVideoProfile,
  useUpdateVideoProfile,
  useVideos,
  formatVideoDuration,
} from '@/hooks/useVideoSystem'
import type { VideoAccessProfile, VideoAccessProfileFormValues } from '@/types'

interface VideoProfileModalProps {
  profile?: VideoAccessProfile | null
  onClose: () => void
}

export default function VideoProfileModal({ profile, onClose }: VideoProfileModalProps) {
  // Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addProfile = useAddVideoProfile()
  const updateProfile = useUpdateVideoProfile()
  const { videos, loading: videosLoading } = useVideos()

  const [formData, setFormData] = useState<VideoAccessProfileFormValues>({
    name: '',
    description: '',
    type: 'all',
    videoRange: { from: 1, to: 10 },
    videoIds: [],
    progressiveSettings: {
      startingVideos: 2,
      lessonsPerUnlock: 5,
      videosPerUnlock: 1,
    },
    isDefault: false,
  })

  // Load profile data if editing
  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        description: profile.description || '',
        type: profile.type,
        videoRange: profile.videoRange || { from: 1, to: 10 },
        videoIds: profile.videoIds || [],
        progressiveSettings: profile.progressiveSettings || {
          startingVideos: 2,
          lessonsPerUnlock: 5,
          videosPerUnlock: 1,
        },
        isDefault: profile.isDefault,
      })
    }
  }, [profile])

  // Get active videos sorted by order
  const activeVideos = videos.filter((v) => v.isActive).sort((a, b) => a.order - b.order)

  // Get max order for range validation
  const maxOrder = activeVideos.length > 0 ? Math.max(...activeVideos.map((v) => v.order)) : 10

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (profile) {
      await updateProfile.mutateAsync({
        id: profile.id,
        data: formData,
      })
    } else {
      await addProfile.mutateAsync(formData)
    }

    onClose()
  }

  const handleVideoToggle = (videoId: string) => {
    setFormData((prev) => ({
      ...prev,
      videoIds: prev.videoIds?.includes(videoId)
        ? prev.videoIds.filter((id) => id !== videoId)
        : [...(prev.videoIds || []), videoId],
    }))
  }

  const isLoading = addProfile.isPending || updateProfile.isPending

  // Count videos that would be accessible with current settings
  const accessibleCount = (() => {
    switch (formData.type) {
      case 'all':
        return activeVideos.length
      case 'range':
        return activeVideos.filter(
          (v) =>
            v.order >= (formData.videoRange?.from || 1) &&
            v.order <= (formData.videoRange?.to || 10)
        ).length
      case 'custom':
        return formData.videoIds?.length || 0
      case 'progressive':
        // За progressive показваме стартовите видеа
        return formData.progressiveSettings?.startingVideos || 0
      default:
        return 0
    }
  })()

  // Progressive unlock preview - показва как се отключват видеа на различни етапи
  const progressivePreview = useMemo(() => {
    if (formData.type !== 'progressive' || !formData.progressiveSettings) {
      return []
    }

    const { startingVideos, lessonsPerUnlock, videosPerUnlock } = formData.progressiveSettings
    const preview: { lessons: number; videos: number }[] = []

    // Start (0 lessons)
    preview.push({ lessons: 0, videos: Math.min(startingVideos, activeVideos.length) })

    // Show first 5 unlock milestones
    for (let i = 1; i <= 5; i++) {
      const lessons = i * lessonsPerUnlock
      const unlocked = startingVideos + i * videosPerUnlock
      if (unlocked > activeVideos.length) {
        preview.push({ lessons, videos: activeVideos.length })
        break
      }
      preview.push({ lessons, videos: unlocked })
    }

    return preview
  }, [formData.type, formData.progressiveSettings, activeVideos.length])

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
        aria-labelledby="video-profile-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="video-profile-modal-title" className="text-xl font-bold text-white">
                {profile ? 'Редактиране на профил' : 'Нов профил за достъп'}
              </h2>
              <p className="text-white/80 text-sm">
                {profile
                  ? 'Променете настройките за достъп'
                  : 'Създайте нов профил за видео достъп'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-xl transition-colors">
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-4">
            {/* Warning if profile has students */}
            {profile && profile.studentCount > 0 && (
              <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800">
                    Внимание: {profile.studentCount} ученика използват този профил
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    Промените ще се приложат автоматично за всички тях.
                  </p>
                </div>
              </div>
            )}

            {/* Name */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Име на профила</h3>
              </div>
              <input
                type="text"
                required
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                placeholder="напр. Начинаещи, Напреднали, VIP"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            {/* Description */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-gray-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Описание (опционално)</h3>
              </div>
              <textarea
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                placeholder="Кратко описание на профила..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            {/* Access Type */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Тип достъп</h3>
              </div>

              <div className="space-y-3">
                {/* All Videos */}
                <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors">
                  <input
                    type="radio"
                    name="accessType"
                    value="all"
                    checked={formData.type === 'all'}
                    onChange={() => setFormData({ ...formData, type: 'all' })}
                    className="w-5 h-5 text-emerald-500 mt-0.5"
                  />
                  <div>
                    <span className="font-medium text-gray-700">Всички видеа</span>
                    <p className="text-xs text-gray-500 mt-1">
                      Достъп до всички активни видеа ({activeVideos.length} видеа)
                    </p>
                  </div>
                </label>

                {/* Range */}
                <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors">
                  <input
                    type="radio"
                    name="accessType"
                    value="range"
                    checked={formData.type === 'range'}
                    onChange={() => setFormData({ ...formData, type: 'range' })}
                    className="w-5 h-5 text-emerald-500 mt-0.5"
                  />
                  <div className="flex-1">
                    <span className="font-medium text-gray-700">Диапазон</span>
                    <p className="text-xs text-gray-500 mt-1 mb-3">
                      Достъп до видеа от номер X до номер Y
                    </p>

                    {formData.type === 'range' && (
                      <div className="flex items-center gap-3 mt-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-600">От:</span>
                          <input
                            type="number"
                            min="1"
                            max={maxOrder}
                            className="w-20 px-3 py-2 border border-gray-200 rounded-lg text-center focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                            value={formData.videoRange?.from || 1}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                videoRange: {
                                  ...formData.videoRange!,
                                  from: Number(e.target.value) || 1,
                                },
                              })
                            }
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-600">До:</span>
                          <input
                            type="number"
                            min="1"
                            max={maxOrder}
                            className="w-20 px-3 py-2 border border-gray-200 rounded-lg text-center focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                            value={formData.videoRange?.to || 10}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                videoRange: {
                                  ...formData.videoRange!,
                                  to: Number(e.target.value) || 10,
                                },
                              })
                            }
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>

                {/* Custom Selection */}
                <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors">
                  <input
                    type="radio"
                    name="accessType"
                    value="custom"
                    checked={formData.type === 'custom'}
                    onChange={() => setFormData({ ...formData, type: 'custom' })}
                    className="w-5 h-5 text-emerald-500 mt-0.5"
                  />
                  <div>
                    <span className="font-medium text-gray-700">Конкретни видеа</span>
                    <p className="text-xs text-gray-500 mt-1">
                      Ръчен избор на видеа ({formData.videoIds?.length || 0} избрани)
                    </p>
                  </div>
                </label>

                {/* Progressive Unlock */}
                <label className="flex items-start gap-3 p-4 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200 cursor-pointer hover:from-purple-100 hover:to-indigo-100 transition-colors">
                  <input
                    type="radio"
                    name="accessType"
                    value="progressive"
                    checked={formData.type === 'progressive'}
                    onChange={() => setFormData({ ...formData, type: 'progressive' })}
                    className="w-5 h-5 text-purple-500 mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-700">Прогресивно отключване</span>
                      <TrendingUp className="w-4 h-4 text-purple-500" />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Видеата се отключват автоматично с посещение на уроци
                    </p>

                    {formData.type === 'progressive' && (
                      <div className="mt-4 space-y-4" onClick={(e) => e.stopPropagation()}>
                        {/* Starting Videos */}
                        <div className="flex items-center gap-3">
                          <label className="text-sm text-gray-600 whitespace-nowrap min-w-[140px]">
                            Стартови видеа:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className="w-20 px-3 py-2 border border-gray-200 rounded-lg text-center focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
                            value={formData.progressiveSettings?.startingVideos ?? ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9]/g, '')
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  startingVideos:
                                    val === '' ? ('' as unknown as number) : parseInt(val, 10),
                                },
                              })
                            }}
                            onBlur={(e) => {
                              const val = parseInt(e.target.value, 10)
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  startingVideos:
                                    isNaN(val) || val < 0
                                      ? 0
                                      : Math.min(val, activeVideos.length || 999),
                                },
                              })
                            }}
                          />
                          <span className="text-xs text-gray-500">видеа от старта</span>
                        </div>

                        {/* Lessons Per Unlock */}
                        <div className="flex items-center gap-3">
                          <label className="text-sm text-gray-600 whitespace-nowrap min-w-[140px]">
                            Уроци за отключване:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className="w-20 px-3 py-2 border border-gray-200 rounded-lg text-center focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
                            value={formData.progressiveSettings?.lessonsPerUnlock ?? ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9]/g, '')
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  lessonsPerUnlock:
                                    val === '' ? ('' as unknown as number) : parseInt(val, 10),
                                },
                              })
                            }}
                            onBlur={(e) => {
                              const val = parseInt(e.target.value, 10)
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  lessonsPerUnlock: isNaN(val) || val < 1 ? 1 : Math.min(val, 100),
                                },
                              })
                            }}
                          />
                          <span className="text-xs text-gray-500">урока</span>
                        </div>

                        {/* Videos Per Unlock */}
                        <div className="flex items-center gap-3">
                          <label className="text-sm text-gray-600 whitespace-nowrap min-w-[140px]">
                            Видеа на стъпка:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className="w-20 px-3 py-2 border border-gray-200 rounded-lg text-center focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white"
                            value={formData.progressiveSettings?.videosPerUnlock ?? ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9]/g, '')
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  videosPerUnlock:
                                    val === '' ? ('' as unknown as number) : parseInt(val, 10),
                                },
                              })
                            }}
                            onBlur={(e) => {
                              const val = parseInt(e.target.value, 10)
                              setFormData({
                                ...formData,
                                progressiveSettings: {
                                  ...formData.progressiveSettings!,
                                  videosPerUnlock:
                                    isNaN(val) || val < 1
                                      ? 1
                                      : Math.min(val, activeVideos.length || 999),
                                },
                              })
                            }}
                          />
                          <span className="text-xs text-gray-500">видеа се отключват</span>
                        </div>

                        {/* Preview */}
                        {progressivePreview.length > 0 && (
                          <div className="mt-4 p-3 bg-white rounded-lg border border-purple-100">
                            <p className="text-xs font-medium text-purple-700 mb-2">
                              Преглед на прогресията:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {progressivePreview.map((step, idx) => (
                                <div
                                  key={idx}
                                  className="px-2 py-1 bg-purple-50 rounded text-xs text-purple-700"
                                >
                                  {step.lessons === 0 ? (
                                    <span>
                                      Старт: <strong>{step.videos}</strong> видеа
                                    </span>
                                  ) : (
                                    <span>
                                      {step.lessons} урока → <strong>{step.videos}</strong> видеа
                                    </span>
                                  )}
                                </div>
                              ))}
                              {progressivePreview[progressivePreview.length - 1]?.videos <
                                activeVideos.length && (
                                <div className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-500">
                                  ...до {activeVideos.length} видеа
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>

            {/* Custom Video Selection */}
            {formData.type === 'custom' && (
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-900">Изберете видеа</h3>
                  <span className="text-sm text-gray-500">
                    {formData.videoIds?.length || 0} от {activeVideos.length}
                  </span>
                </div>

                {videosLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : activeVideos.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">Няма налични видеа</p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {activeVideos.map((video) => (
                      <label
                        key={video.id}
                        className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={formData.videoIds?.includes(video.id) || false}
                          onChange={() => handleVideoToggle(video.id)}
                          className="w-5 h-5 text-emerald-500 rounded"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-700 block truncate">
                            {video.order}. {video.title}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatVideoDuration(video.duration)}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Default Profile Toggle */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-colors">
                <input
                  type="checkbox"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="w-5 h-5 text-emerald-500 rounded focus:ring-emerald-500"
                />
                <div>
                  <span className="font-medium text-gray-700">Профил по подразбиране</span>
                  <p className="text-xs text-gray-500">
                    Новите ученици автоматично получават този профил
                  </p>
                </div>
              </label>
            </div>

            {/* Summary */}
            {formData.type === 'progressive' ? (
              <div className="flex items-start gap-3 p-4 bg-purple-50 border border-purple-200 rounded-xl">
                <TrendingUp className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-purple-800">
                    Този профил отключва видеа <strong>прогресивно</strong>
                  </p>
                  <p className="text-xs text-purple-600 mt-1">
                    Старт: {formData.progressiveSettings?.startingVideos || 0} видеа, после +
                    {formData.progressiveSettings?.videosPerUnlock || 1} на всеки{' '}
                    {formData.progressiveSettings?.lessonsPerUnlock || 5} урока
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                <Users className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <p className="text-sm text-emerald-800">
                  Този профил дава достъп до <strong>{accessibleCount}</strong> видеа
                </p>
              </div>
            )}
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
              className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all font-medium shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {profile ? 'Запази промените' : 'Създай профил'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
