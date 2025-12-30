/**
 * 📹 VideoSettingsTab - Admin tab for video access management
 *
 * Sections:
 * 1. Video Access Profiles - CRUD for profiles
 * 2. Default Profile Settings - For new students
 * 3. Video Management - CRUD for videos
 */

import { useState } from 'react'
import {
  Video,
  Users,
  Plus,
  Pencil,
  Trash2,
  Play,
  Settings,
  UserCheck,
  Eye,
  EyeOff,
  Clock,
  Search,
  Film,
  Layers,
} from 'lucide-react'
import {
  useVideos,
  useVideoProfiles,
  useVideoSettings,
  useDeleteVideo,
  useDeleteVideoProfile,
  useUpdateVideoSettings,
  formatVideoDuration,
} from '@/hooks/useVideoSystem'
import VideoModal from './VideoModal'
import VideoProfileModal from './VideoProfileModal'
import BulkAssignProfileModal from './BulkAssignProfileModal'
import type { Video as VideoType, VideoAccessProfile } from '@/types'
import toast from 'react-hot-toast'

export default function VideoSettingsTab() {
  // Data hooks
  const { videos, loading: videosLoading } = useVideos()
  const { profiles, loading: profilesLoading } = useVideoProfiles()
  const { settings, loading: settingsLoading } = useVideoSettings()

  // Mutations
  const deleteVideo = useDeleteVideo()
  const deleteProfile = useDeleteVideoProfile()
  const updateSettings = useUpdateVideoSettings()

  // Modal states
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [editingVideo, setEditingVideo] = useState<VideoType | null>(null)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [editingProfile, setEditingProfile] = useState<VideoAccessProfile | null>(null)
  const [bulkAssignProfile, setBulkAssignProfile] = useState<VideoAccessProfile | null>(null)

  // Search
  const [videoSearch, setVideoSearch] = useState('')

  // Filtered videos
  const filteredVideos = videos
    .filter((v) => v.title.toLowerCase().includes(videoSearch.toLowerCase()))
    .sort((a, b) => a.order - b.order)

  // Loading state
  const isLoading = videosLoading || profilesLoading || settingsLoading

  // Handlers
  const handleEditVideo = (video: VideoType) => {
    setEditingVideo(video)
    setShowVideoModal(true)
  }

  const handleDeleteVideo = async (video: VideoType) => {
    // eslint-disable-next-line no-alert
    if (!confirm(`Сигурни ли сте, че искате да изтриете "${video.title}"?`)) {return}
    await deleteVideo.mutateAsync(video.id)
  }

  const handleEditProfile = (profile: VideoAccessProfile) => {
    setEditingProfile(profile)
    setShowProfileModal(true)
  }

  const handleDeleteProfile = async (profile: VideoAccessProfile) => {
    if (profile.studentCount > 0) {
      toast.error(`Този профил има ${profile.studentCount} ученика. Първо ги преместете в друг профил.`)
      return
    }
    // eslint-disable-next-line no-alert
    if (!confirm(`Сигурни ли сте, че искате да изтриете профил "${profile.name}"?`)) {return}
    await deleteProfile.mutateAsync(profile.id)
  }

  const handleDefaultProfileChange = async (profileId: string) => {
    await updateSettings.mutateAsync({ defaultProfileId: profileId || undefined })
  }

  const closeVideoModal = () => {
    setShowVideoModal(false)
    setEditingVideo(null)
  }

  const closeProfileModal = () => {
    setShowProfileModal(false)
    setEditingProfile(null)
  }

  // Get profile type label
  const getProfileTypeLabel = (profile: VideoAccessProfile) => {
    switch (profile.type) {
      case 'all':
        return 'Всички видеа'
      case 'range':
        return `Диапазон: ${profile.videoRange?.from} - ${profile.videoRange?.to}`
      case 'custom':
        return `${profile.videoIds?.length || 0} избрани видеа`
      case 'progressive':
        return `Прогресивно: +${profile.progressiveSettings?.videosPerUnlock || 1} на ${profile.progressiveSettings?.lessonsPerUnlock || 5} урока`
      default:
        return 'Неизвестен'
    }
  }

  // Get next order number for new video
  const nextVideoOrder = videos.length > 0 ? Math.max(...videos.map((v) => v.order)) + 1 : 1

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на видео настройки...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Видео достъп</h2>
          <p className="text-gray-600 mt-1">
            Управление на видеа и профили за достъп
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowProfileModal(true)}
            className="btn btn-secondary"
          >
            <Layers className="w-5 h-5" />
            Нов профил
          </button>
          <button
            onClick={() => setShowVideoModal(true)}
            className="btn btn-primary bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 border-0"
          >
            <Plus className="w-5 h-5" />
            Добави видео
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left Column - Profiles */}
        <div className="xl:col-span-1 space-y-6">
          {/* Video Access Profiles Section */}
          <div className="card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-violet-100 rounded-lg">
                <Users className="w-6 h-6 text-violet-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Профили за достъп</h3>
                <p className="text-sm text-gray-600">{profiles.length} профила</p>
              </div>
            </div>

            {profiles.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>Няма създадени профили</p>
                <button
                  onClick={() => setShowProfileModal(true)}
                  className="mt-3 text-sm text-violet-600 hover:text-violet-700 font-medium"
                >
                  + Създай първи профил
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {profiles.map((profile) => (
                  <div
                    key={profile.id}
                    className={`p-4 rounded-xl border transition-all ${
                      profile.isDefault
                        ? 'bg-violet-50 border-violet-200'
                        : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-gray-900 truncate">
                            {profile.name}
                          </h4>
                          {profile.isDefault && (
                            <span className="px-2 py-0.5 bg-violet-100 text-violet-700 text-xs rounded-full">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          {getProfileTypeLabel(profile)}
                        </p>
                        <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{profile.studentCount} ученика</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setBulkAssignProfile(profile)}
                          className="p-2 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"
                          title="Приложи към ученици"
                        >
                          <UserCheck className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditProfile(profile)}
                          className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Редактирай"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProfile(profile)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Изтрий"
                          disabled={profile.studentCount > 0}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Default Profile Settings */}
          <div className="card">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <Settings className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Профил по подразбиране</h3>
                <p className="text-sm text-gray-600">За нови ученици</p>
              </div>
            </div>

            <select
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-gray-50"
              value={settings?.defaultProfileId || ''}
              onChange={(e) => handleDefaultProfileChange(e.target.value)}
            >
              <option value="">Без профил (ръчно задаване)</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-2">
              Новите ученици автоматично ще получат този профил
            </p>
          </div>
        </div>

        {/* Right Column - Videos */}
        <div className="xl:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-100 rounded-lg">
                  <Film className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Управление на видеа</h3>
                  <p className="text-sm text-gray-600">{videos.length} видеа</p>
                </div>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Търси..."
                  className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:border-transparent w-48"
                  value={videoSearch}
                  onChange={(e) => setVideoSearch(e.target.value)}
                />
              </div>
            </div>

            {filteredVideos.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Video className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                {videoSearch ? (
                  <>
                    <p className="text-lg font-medium">Няма намерени видеа</p>
                    <p className="text-sm mt-1">Опитайте с друга дума за търсене</p>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-medium">Няма добавени видеа</p>
                    <button
                      onClick={() => setShowVideoModal(true)}
                      className="mt-4 px-4 py-2 bg-rose-500 text-white rounded-lg hover:bg-rose-600 transition-colors inline-flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Добави първо видео
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                      <th className="pb-3 font-medium w-12">#</th>
                      <th className="pb-3 font-medium">Видео</th>
                      <th className="pb-3 font-medium w-24">Времетраене</th>
                      <th className="pb-3 font-medium w-24 text-center">Статус</th>
                      <th className="pb-3 font-medium w-28 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredVideos.map((video) => (
                      <tr key={video.id} className="group hover:bg-gray-50">
                        <td className="py-3">
                          <span className="flex items-center justify-center w-8 h-8 bg-gray-100 text-gray-600 text-sm font-medium rounded-lg">
                            {video.order}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-3">
                            <div className="relative flex-shrink-0 w-20 h-12 rounded-lg overflow-hidden bg-gray-100">
                              {video.thumbnailUrl ? (
                                <img
                                  src={video.thumbnailUrl}
                                  alt={video.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Play className="w-5 h-5 text-gray-400" />
                                </div>
                              )}
                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Play className="w-4 h-4 text-white" />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-medium text-gray-900 truncate max-w-xs">
                                {video.title}
                              </h4>
                              <p className="text-xs text-gray-500 truncate max-w-xs">
                                {video.description}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1 text-sm text-gray-600">
                            <Clock className="w-3.5 h-3.5" />
                            {formatVideoDuration(video.duration)}
                          </div>
                        </td>
                        <td className="py-3 text-center">
                          {video.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full">
                              <Eye className="w-3 h-3" />
                              Активно
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                              <EyeOff className="w-3 h-3" />
                              Скрито
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center justify-end gap-1">
                            <a
                              href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Отвори в YouTube"
                            >
                              <Play className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => handleEditVideo(video)}
                              className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Редактирай"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteVideo(video)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Изтрий"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Stats Footer */}
            {videos.length > 0 && (
              <div className="mt-6 pt-4 border-t border-gray-200 flex items-center justify-between text-sm text-gray-500">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <Eye className="w-4 h-4 text-emerald-500" />
                    {videos.filter((v) => v.isActive).length} активни
                  </span>
                  <span className="flex items-center gap-1">
                    <EyeOff className="w-4 h-4 text-gray-400" />
                    {videos.filter((v) => !v.isActive).length} скрити
                  </span>
                </div>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Общо: {formatVideoDuration(videos.reduce((sum, v) => sum + v.duration, 0))}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {showVideoModal && (
        <VideoModal
          video={editingVideo}
          onClose={closeVideoModal}
          nextOrder={nextVideoOrder}
        />
      )}

      {showProfileModal && (
        <VideoProfileModal
          profile={editingProfile}
          onClose={closeProfileModal}
        />
      )}

      {bulkAssignProfile && (
        <BulkAssignProfileModal
          profile={bulkAssignProfile}
          onClose={() => setBulkAssignProfile(null)}
        />
      )}
    </div>
  )
}
