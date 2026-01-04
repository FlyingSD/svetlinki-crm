/**
 * ParentHomePage - Mobile Dashboard for Parents
 *
 * @description Main dashboard showing child's progress:
 * - GameCenter status (level, tokens, streak)
 * - Homework widget with row tracking
 * - Upcoming events
 *
 * @features
 * - Real data from Firestore
 * - Framer Motion animations
 * - Confetti on homework completion
 * - Responsive design for mobile
 */

import { useMemo } from 'react'
import { motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import toast from 'react-hot-toast'

// Hooks
import { getLevelName } from '@/utils/gamification'
import { useParentLogHomework } from '@/hooks/useStudentGameProfile'
import { useEventsByGroup } from '@/hooks/useEvents'
import { feedback } from '@/utils/gameFeedback'

// Type-safe context hook from parent layout
import { useChildContext } from '@/components/parent/ParentLayout'

// UI Components
import {
  StudentInfoCard,
  GameStatusCard,
  HomeworkWidget,
  EventsSection,
  NextLessonCard,
} from '@/components/parent/ui'

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.05,
    },
  },
} as const

const cardVariants = {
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

export default function ParentHomePage() {
  // Use the type-safe context hook (single source of truth in ParentLayout)
  const { selectedChild, gameProfile, selectedChildId, groupSchedule } = useChildContext()

  // Data hooks
  const logHomework = useParentLogHomework()
  const { events: groupEvents, loading: eventsLoading } = useEventsByGroup(
    selectedChild?.group || ''
  )

  // Filter upcoming events (next 7 days)
  const upcomingEvents = useMemo(() => {
    if (!groupEvents) {
      return []
    }
    const now = new Date()
    const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    return groupEvents
      .filter((event) => {
        const eventDate =
          event.startTime instanceof Date
            ? event.startTime
            : event.startTime && 'toDate' in event.startTime
              ? event.startTime.toDate()
              : new Date(event.startTime as string)
        return eventDate >= now && eventDate <= weekLater
      })
      .sort((a, b) => {
        const dateA =
          a.startTime instanceof Date
            ? a.startTime
            : a.startTime && 'toDate' in a.startTime
              ? a.startTime.toDate()
              : new Date()
        const dateB =
          b.startTime instanceof Date
            ? b.startTime
            : b.startTime && 'toDate' in b.startTime
              ? b.startTime.toDate()
              : new Date()
        return dateA.getTime() - dateB.getTime()
      })
      .slice(0, 3)
  }, [groupEvents])

  // Check if logged today
  const loggedToday = useMemo(() => {
    if (!gameProfile?.lastHomeworkDate) {
      return false
    }

    const lastDate =
      gameProfile.lastHomeworkDate instanceof Date
        ? gameProfile.lastHomeworkDate
        : 'toDate' in gameProfile.lastHomeworkDate
          ? gameProfile.lastHomeworkDate.toDate()
          : null

    if (!lastDate) {
      return false
    }

    const today = new Date()
    return (
      lastDate.getDate() === today.getDate() &&
      lastDate.getMonth() === today.getMonth() &&
      lastDate.getFullYear() === today.getFullYear()
    )
  }, [gameProfile?.lastHomeworkDate])

  // Student data with fallbacks
  const studentData = {
    level: gameProfile?.currentLevel || selectedChild?.level || 1,
    levelName: getLevelName(gameProfile?.currentLevel || 1),
    tokens: gameProfile?.tokens || selectedChild?.tokens || 0,
    pendingTokens: gameProfile?.pendingTokens || selectedChild?.pendingTokens || 0,
    currentLesson: gameProfile?.lessonsCompleted || 0,
    totalLessons: gameProfile?.lessonsForNextLevel || 15,
    streak: gameProfile?.currentStreak || selectedChild?.streak || 0,
  }

  // Handle homework save
  const handleSaveRows = async (rows: number) => {
    if (rows > 0 && selectedChildId) {
      try {
        await logHomework.mutateAsync({
          studentId: selectedChildId,
          rows,
        })

        const newMarkedRows = (selectedChild?.activeHomework?.markedRows || 0) + rows
        const totalRows = selectedChild?.activeHomework?.totalRows || 0

        if (newMarkedRows >= totalRows && totalRows > 0) {
          // Homework complete - big celebration!
          feedback.levelUp()
          void confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#FFD832', '#FF8C00', '#00CDB8', '#6E8EF0'],
          })
          toast.success('Браво! Домашното е завършено! 🎉🎊')
        } else {
          // Regular save - coin feeling
          feedback.coin()
          toast.success(`${rows} реда записани! 🎉`)
        }
      } catch {
        feedback.error()
        toast.error('Грешка при записване')
      }
    }
  }

  // No child selected
  if (!selectedChild) {
    return (
      <div className="flex items-center justify-center h-full text-white/60">
        <p>Изберете дете от менюто</p>
      </div>
    )
  }

  return (
    <motion.div
      className="space-y-4"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Student Info Card */}
      <motion.div variants={cardVariants}>
        <StudentInfoCard name={selectedChild.name} group={selectedChild.group} />
      </motion.div>

      {/* Next Lesson Card */}
      <motion.div variants={cardVariants}>
        <NextLessonCard schedule={groupSchedule ?? null} />
      </motion.div>

      {/* GameCenter Status Card */}
      <motion.div variants={cardVariants}>
        <GameStatusCard
          level={studentData.level}
          levelName={studentData.levelName}
          tokens={studentData.tokens}
          pendingTokens={studentData.pendingTokens}
          currentLesson={studentData.currentLesson}
          totalLessons={studentData.totalLessons}
          streak={studentData.streak}
          loggedToday={loggedToday}
        />
      </motion.div>

      {/* Homework Widget */}
      <motion.div variants={cardVariants}>
        <HomeworkWidget
          homework={selectedChild.activeHomework}
          streak={studentData.streak}
          pendingTokens={studentData.pendingTokens}
          onSaveRows={handleSaveRows}
          isSaving={logHomework.isPending}
          loggedToday={loggedToday}
        />
      </motion.div>

      {/* Upcoming Events */}
      <motion.div variants={cardVariants}>
        <EventsSection events={upcomingEvents} loading={eventsLoading} />
      </motion.div>
    </motion.div>
  )
}
