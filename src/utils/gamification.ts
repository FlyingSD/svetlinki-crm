/**
 * Gamification Utilities
 *
 * Helper functions for the GameCenter/Parent Portal gamification system.
 * Handles token calculations, streak logic, level progression, and more.
 *
 * @module utils/gamification
 */

import type {
  StudyAgeGroup,
  GameSettings,
  StudentGameProfile,
  TokenTransaction,
  TokenTransactionType,
  TodaysLesson,
  Group,
  Student,
} from '@/types'

// ============================================================================
// DEFAULT GAME SETTINGS
// ============================================================================

/**
 * Default game settings (used when no custom settings exist)
 */
export const DEFAULT_GAME_SETTINGS: Omit<GameSettings, 'id' | 'updatedBy' | 'updatedAt'> = {
  // Token rewards
  tokensPerHomeworkRow: 1,
  streakBonus2Days: 2,
  streakBonus4Days: 3,
  streakBonusPerfectWeek: 5,
  levelUpBonus: 10,
  // Level system per age group (lessons for Level 1)
  lessonsLevel1_5to6: 26,
  lessonsLevel1_7to8: 16,
  lessonsLevel1_9to12: 10,
  lessonsLevel2Plus: 15, // For all age groups after Level 1
  // Leaderboard settings
  leaderboardEnabled: true,
  leaderboardShowTokens: true,
  leaderboardShowLevel: true,
  // Shop settings
  shopEnabled: true,
}

// ============================================================================
// LEVEL CALCULATIONS
// ============================================================================

/**
 * Get the number of lessons required for a specific level based on age group
 *
 * @param level - Current level (1, 2, 3...)
 * @param ageGroup - Student's age group
 * @param settings - Game settings (optional, uses defaults)
 * @returns Number of lessons required for that level
 *
 * @example
 * getLessonsForLevel(1, '5-6') // Returns 26
 * getLessonsForLevel(1, '7-8') // Returns 16
 * getLessonsForLevel(2, '5-6') // Returns 15 (Level 2+ is same for all)
 */
export function getLessonsForLevel(
  level: number,
  ageGroup: StudyAgeGroup,
  settings: Partial<GameSettings> = DEFAULT_GAME_SETTINGS
): number {
  // Level 2+ uses the same count for all age groups
  if (level > 1) {
    return settings.lessonsLevel2Plus ?? DEFAULT_GAME_SETTINGS.lessonsLevel2Plus
  }

  // Level 1 varies by age group
  switch (ageGroup) {
    case '5-6':
      return settings.lessonsLevel1_5to6 ?? DEFAULT_GAME_SETTINGS.lessonsLevel1_5to6
    case '7-8':
      return settings.lessonsLevel1_7to8 ?? DEFAULT_GAME_SETTINGS.lessonsLevel1_7to8
    case '9-12':
      return settings.lessonsLevel1_9to12 ?? DEFAULT_GAME_SETTINGS.lessonsLevel1_9to12
    default:
      return DEFAULT_GAME_SETTINGS.lessonsLevel2Plus
  }
}

/**
 * Calculate level progress percentage
 *
 * @param lessonsCompleted - Lessons completed in current level
 * @param lessonsForNextLevel - Total lessons needed for next level
 * @returns Progress percentage (0-100)
 *
 * @example
 * calculateLevelProgress(5, 26) // Returns ~19.2
 */
export function calculateLevelProgress(
  lessonsCompleted: number,
  lessonsForNextLevel: number
): number {
  if (lessonsForNextLevel <= 0) {
    return 100
  }
  const progress = (lessonsCompleted / lessonsForNextLevel) * 100
  return Math.min(Math.round(progress * 10) / 10, 100) // Round to 1 decimal, max 100
}

/**
 * Check if student should level up
 *
 * @param profile - Student game profile
 * @returns true if student should level up
 */
export function shouldLevelUp(profile: StudentGameProfile): boolean {
  return profile.lessonsCompleted >= profile.lessonsForNextLevel
}

/**
 * Check if student is ready for exam (completed all lessons for current level)
 *
 * @description Returns true when lessonsCompleted >= lessonsForNextLevel.
 * This means the student has completed all required lessons and is ready
 * to take the exam to advance to the next level.
 *
 * @param profile - Student game profile
 * @returns true if ready for exam
 *
 * @example
 * const profile = { lessonsCompleted: 16, lessonsForNextLevel: 16, ... }
 * isReadyForExam(profile) // Returns true - ready to take exam!
 */
export function isReadyForExam(profile: StudentGameProfile): boolean {
  return profile.lessonsCompleted >= profile.lessonsForNextLevel
}

/**
 * Get "Ready for Exam" badge info
 *
 * @param profile - Student game profile
 * @returns Badge info object or null if not ready
 */
export function getExamReadyBadge(profile: StudentGameProfile): {
  isReady: boolean
  label: string
  nextLevel: number
  nextLevelName: string
} | null {
  if (!isReadyForExam(profile)) {
    return null
  }

  const nextLevel = profile.currentLevel + 1
  return {
    isReady: true,
    label: 'ГОТОВ ЗА ИЗПИТ',
    nextLevel,
    nextLevelName: getLevelName(nextLevel),
  }
}

/**
 * Calculate new profile after level up
 *
 * @param profile - Current profile
 * @param settings - Game settings
 * @returns Updated profile data (not the full profile, just changed fields)
 */
export function calculateLevelUp(
  profile: StudentGameProfile,
  settings: Partial<GameSettings> = DEFAULT_GAME_SETTINGS
): Partial<StudentGameProfile> {
  const newLevel = profile.currentLevel + 1
  const lessonsForNextLevel = getLessonsForLevel(newLevel, profile.studyAgeGroup, settings)
  const remainingLessons = profile.lessonsCompleted - profile.lessonsForNextLevel

  return {
    currentLevel: newLevel,
    lessonsCompleted: Math.max(0, remainingLessons), // Carry over excess lessons
    lessonsForNextLevel,
  }
}

// ============================================================================
// STREAK CALCULATIONS
// ============================================================================

/**
 * Check if a date is today
 */
function isToday(date: Date): boolean {
  const today = new Date()
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  )
}

/**
 * Check if a date is yesterday
 */
function isYesterday(date: Date): boolean {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  return (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  )
}

/**
 * Calculate streak status based on last homework date
 *
 * Streak rules:
 * - Consecutive calendar days (any day of the week)
 * - If logged yesterday → continue streak
 * - If logged today → no change
 * - More than 1 day gap → reset streak
 *
 * @param lastHomeworkDate - Date of last completed homework
 * @param currentStreak - Current streak count
 * @returns Updated streak info
 */
export function calculateStreakStatus(
  lastHomeworkDate: Date | null,
  currentStreak: number
): {
  currentStreak: number
  shouldReset: boolean
  shouldIncrement: boolean
} {
  if (!lastHomeworkDate) {
    return { currentStreak: 0, shouldReset: false, shouldIncrement: true }
  }

  if (isToday(lastHomeworkDate)) {
    // Already did homework today - no change
    return { currentStreak, shouldReset: false, shouldIncrement: false }
  }

  if (isYesterday(lastHomeworkDate)) {
    // Did homework yesterday - continue streak
    return { currentStreak, shouldReset: false, shouldIncrement: true }
  }

  // More than 1 day gap - reset streak
  return { currentStreak: 0, shouldReset: true, shouldIncrement: true }
}

/**
 * Calculate streak bonus tokens based on streak length
 *
 * Bonus structure:
 * - 2 consecutive days: +2 tokens
 * - 4 consecutive days: +3 additional tokens
 * - 5 consecutive days: +5 total (perfect week bonus)
 *
 * @param streakDays - Number of consecutive days
 * @param settings - Game settings
 * @returns Bonus tokens to award
 *
 * @example
 * calculateStreakBonus(1) // Returns 0
 * calculateStreakBonus(2) // Returns 2
 * calculateStreakBonus(4) // Returns 5 (2 + 3)
 * calculateStreakBonus(5) // Returns 10 (2 + 3 + 5 for perfect week)
 */
export function calculateStreakBonus(
  streakDays: number,
  settings: Partial<GameSettings> = DEFAULT_GAME_SETTINGS
): number {
  let bonus = 0

  // 2+ days streak bonus
  if (streakDays >= 2) {
    bonus += settings.streakBonus2Days ?? DEFAULT_GAME_SETTINGS.streakBonus2Days
  }

  // 4+ days additional bonus
  if (streakDays >= 4) {
    bonus += settings.streakBonus4Days ?? DEFAULT_GAME_SETTINGS.streakBonus4Days
  }

  // Perfect week (5 days) bonus - awarded every 5 days
  if (streakDays >= 5 && streakDays % 5 === 0) {
    bonus += settings.streakBonusPerfectWeek ?? DEFAULT_GAME_SETTINGS.streakBonusPerfectWeek
  }

  return bonus
}

/**
 * Get human-readable streak description
 *
 * @param streakDays - Number of consecutive days
 * @returns Description in Bulgarian
 */
export function getStreakDescription(streakDays: number): string {
  if (streakDays === 0) {
    return 'Няма серия'
  }
  if (streakDays === 1) {
    return '1 ден'
  }
  if (streakDays < 5) {
    return `${streakDays} дни поред`
  }
  if (streakDays === 5) {
    return 'Перфектна седмица! 🔥'
  }
  if (streakDays < 10) {
    return `${streakDays} дни поред!`
  }
  if (streakDays === 10) {
    return '2 перфектни седмици! 🔥🔥'
  }
  if (streakDays < 30) {
    return `${streakDays} дни поред! 🔥`
  }
  return `${streakDays} дни поред! Невероятно! 🔥🔥🔥`
}

// ============================================================================
// TOKEN CALCULATIONS
// ============================================================================

/**
 * Calculate total tokens from a list of transactions
 *
 * @param transactions - Array of token transactions
 * @returns Total balance
 */
export function calculateTokenBalance(transactions: TokenTransaction[]): number {
  return transactions.reduce((sum, tx) => sum + tx.amount, 0)
}

/**
 * Calculate tokens by type (for statistics)
 *
 * @param transactions - Array of token transactions
 * @returns Object with totals per type
 */
export function calculateTokensByType(
  transactions: TokenTransaction[]
): Record<TokenTransactionType, number> {
  const result: Record<TokenTransactionType, number> = {
    homework_completed: 0,
    homework_row_completed: 0,
    streak_bonus: 0,
    level_up_bonus: 0,
    teacher_bonus: 0,
    reward_purchase: 0,
    admin_adjustment: 0,
  }

  transactions.forEach((tx) => {
    result[tx.type] = (result[tx.type] || 0) + tx.amount
  })

  return result
}

/**
 * Create a token transaction description
 *
 * @param type - Transaction type
 * @param details - Additional details (e.g., homework title, streak days)
 * @returns Human-readable description in Bulgarian
 */
export function createTransactionDescription(
  type: TokenTransactionType,
  details?: {
    homeworkTitle?: string
    streakDays?: number
    rewardName?: string
    teacherName?: string
  }
): string {
  switch (type) {
    case 'homework_completed':
      return details?.homeworkTitle
        ? `Домашно завършено: ${details.homeworkTitle}`
        : 'Домашно завършено'
    case 'homework_row_completed':
      return details?.homeworkTitle
        ? `Ред от домашно: ${details.homeworkTitle}`
        : 'Ред от домашно завършен'
    case 'streak_bonus':
      return details?.streakDays ? `Бонус за ${details.streakDays}-дневна серия` : 'Бонус за серия'
    case 'level_up_bonus':
      return 'Бонус за ново ниво'
    case 'teacher_bonus':
      return details?.teacherName ? `Бонус от ${details.teacherName}` : 'Бонус от учител'
    case 'reward_purchase':
      return details?.rewardName ? `Закупена награда: ${details.rewardName}` : 'Закупена награда'
    case 'admin_adjustment':
      return 'Корекция от администратор'
    default:
      return 'Токен транзакция'
  }
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validate if purchase is possible
 *
 * @param currentTokens - Current token balance
 * @param price - Item price
 * @param stock - Item stock (undefined = unlimited)
 * @returns Validation result
 */
export function validatePurchase(
  currentTokens: number,
  price: number,
  stock?: number
): { canPurchase: boolean; reason?: string } {
  if (currentTokens < price) {
    return {
      canPurchase: false,
      reason: `Недостатъчно токени. Нужни: ${price}, налични: ${currentTokens}`,
    }
  }

  if (stock !== undefined && stock <= 0) {
    return {
      canPurchase: false,
      reason: 'Артикулът не е наличен',
    }
  }

  return { canPurchase: true }
}

/**
 * Validate age group
 *
 * @param ageGroup - Age group string to validate
 * @returns true if valid StudyAgeGroup
 */
export function isValidAgeGroup(ageGroup: string): ageGroup is StudyAgeGroup {
  return ['5-6', '7-8', '9-12'].includes(ageGroup)
}

/**
 * Get age group from birth date
 *
 * @param birthDate - Student's birth date
 * @returns Appropriate StudyAgeGroup
 */
export function getAgeGroupFromBirthDate(birthDate: Date): StudyAgeGroup {
  const today = new Date()
  let age = today.getFullYear() - birthDate.getFullYear()

  // Adjust if birthday hasn't occurred yet this year
  const monthDiff = today.getMonth() - birthDate.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--
  }

  if (age <= 6) {
    return '5-6'
  }
  if (age <= 8) {
    return '7-8'
  }
  return '9-12'
}

// ============================================================================
// FORMATTING
// ============================================================================

/**
 * Format token amount with sign
 *
 * @param amount - Token amount
 * @returns Formatted string with + or - sign
 *
 * @example
 * formatTokenAmount(5) // Returns '+5'
 * formatTokenAmount(-3) // Returns '-3'
 */
export function formatTokenAmount(amount: number): string {
  if (amount > 0) {
    return `+${amount}`
  }
  return amount.toString()
}

/**
 * Format level display
 *
 * @param level - Current level
 * @returns Formatted level string
 */
export function formatLevel(level: number): string {
  return `Ниво ${level}`
}

/**
 * Level names in Bulgarian (themed around light/fire progression)
 */
const LEVEL_NAMES: Record<number, string> = {
  1: 'ИСКРИЦА', // Little Spark
  2: 'ПЛАМЪЧЕ', // Little Flame
  3: 'ОГЪНЧЕ', // Little Fire
  4: 'СВЕТУЛКА', // Firefly
  5: 'ФАКЛА', // Torch
  6: 'ОГНЕНА БУРЯ', // Fire Storm
  7: 'СЛЪНЦЕ', // Sun
  8: 'СВРЪХНОВА', // Supernova
  9: 'ГАЛАКТИКА', // Galaxy
  10: 'КОСМОС', // Cosmos
}

/**
 * Get level name in Bulgarian
 *
 * @param level - Current level (1-10+)
 * @returns Bulgarian level name
 *
 * @example
 * getLevelName(1) // Returns 'ИСКРИЦА'
 * getLevelName(4) // Returns 'СВЕТУЛКА'
 * getLevelName(15) // Returns 'ЛЕГЕНДА 15'
 */
export function getLevelName(level: number): string {
  if (level <= 0) {
    return 'ИСКРИЦА'
  }
  if (level <= 10) {
    return LEVEL_NAMES[level] || 'ИСКРИЦА'
  }
  return `ЛЕГЕНДА ${level}` // For levels beyond 10
}

/**
 * Get level badge color based on level
 *
 * @param level - Current level
 * @returns Tailwind color class
 */
export function getLevelColor(level: number): string {
  if (level <= 1) {
    return 'bg-gray-500'
  }
  if (level <= 3) {
    return 'bg-green-500'
  }
  if (level <= 5) {
    return 'bg-blue-500'
  }
  if (level <= 7) {
    return 'bg-purple-500'
  }
  if (level <= 10) {
    return 'bg-yellow-500'
  }
  return 'bg-red-500' // Level 11+
}

/**
 * Get streak fire emoji based on streak length
 *
 * @param streakDays - Number of consecutive days
 * @returns Fire emoji string (more fires = longer streak)
 */
export function getStreakEmoji(streakDays: number): string {
  if (streakDays === 0) {
    return ''
  }
  if (streakDays < 3) {
    return '🔥'
  }
  if (streakDays < 5) {
    return '🔥🔥'
  }
  if (streakDays < 10) {
    return '🔥🔥🔥'
  }
  return '🔥🔥🔥🔥'
}

// ============================================================================
// PROFILE INITIALIZATION
// ============================================================================

/**
 * Create initial game profile for a student
 *
 * @param studentId - Student ID
 * @param ageGroup - Student's age group
 * @param isIndividual - Whether student is in individual lessons
 * @param settings - Game settings
 * @returns Initial StudentGameProfile (without id and timestamps)
 */
export function createInitialGameProfile(
  studentId: string,
  ageGroup: StudyAgeGroup,
  isIndividual: boolean = false,
  settings: Partial<GameSettings> = DEFAULT_GAME_SETTINGS
): Omit<StudentGameProfile, 'createdAt' | 'updatedAt'> {
  return {
    studentId,
    tokens: 0,
    pendingTokens: 0,
    totalEarned: 0,
    totalSpent: 0,
    currentLevel: 1,
    lessonsCompleted: 0,
    lessonsForNextLevel: getLessonsForLevel(1, ageGroup, settings),
    currentStreak: 0,
    longestStreak: 0,
    studyAgeGroup: ageGroup,
    isIndividual,
  }
}

// ============================================================================
// TODAY'S LESSONS
// ============================================================================

/**
 * Bulgarian day of week names to JS day index mapping
 */
const BULGARIAN_DAY_TO_INDEX: Record<string, number> = {
  Неделя: 0,
  Понеделник: 1,
  Вторник: 2,
  Сряда: 3,
  Четвъртък: 4,
  Петък: 5,
  Събота: 6,
}

/**
 * Convert Firestore Timestamp or Date to Date object
 */
function toDate(value: Date | { toDate: () => Date } | string | undefined | null): Date | null {
  if (!value) {
    return null
  }
  if (value instanceof Date) {
    return value
  }
  if (typeof value === 'string') {
    return new Date(value)
  }
  if (typeof value === 'object' && 'toDate' in value) {
    return value.toDate()
  }
  return null
}

/**
 * Check if a date is within a period (inclusive)
 *
 * @param date - Date to check
 * @param startDate - Period start date (optional - if missing, no start limit)
 * @param endDate - Period end date (optional - if missing, no end limit)
 * @returns true if date is within the period
 */
function isDateWithinPeriod(
  date: Date,
  startDate?: Date | { toDate: () => Date } | string | null,
  endDate?: Date | { toDate: () => Date } | string | null
): boolean {
  // If no period is set, consider it always valid
  const start = toDate(startDate)
  const end = toDate(endDate)

  if (!start && !end) {
    return true
  }

  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate())

  if (start) {
    const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate())
    if (dateOnly < startDate) {
      return false
    }
  }

  if (end) {
    const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate())
    if (dateOnly > endDate) {
      return false
    }
  }

  return true
}

/**
 * Get today's lessons from groups and individual students
 *
 * @param groups - All groups to filter
 * @param students - All students (for lesson range and individual schedules)
 * @param studentsByGroup - Map of group ID to students in that group
 * @returns Array of today's lessons sorted by time
 *
 * @description
 * A lesson is shown only if:
 * 1. Group is active (status === 'active')
 * 2. Today's day of week matches the schedule
 * 3. Today's date is within the group's period (startDate - endDate)
 *
 * @example
 * const lessons = getTodaysLessons(groups, students, studentsByGroup)
 * // Returns [{ type: 'group', name: 'Начинаещи', time: '17:00', studentCount: 5, ... }]
 */
export function getTodaysLessons(
  groups: Group[],
  students: Student[],
  studentsByGroup: Map<string, Student[]>
): TodaysLesson[] {
  const today = new Date()
  const todayDayIndex = today.getDay() // 0 = Sunday, 1 = Monday, etc.

  const lessons: TodaysLesson[] = []

  // Filter active groups with schedule on today AND within period
  groups.forEach((group) => {
    if (group.status !== 'active' || !group.schedule) {
      return
    }

    // Check if today is within the group's period
    if (!isDateWithinPeriod(today, group.startDate, group.endDate)) {
      return
    }

    // Find ALL schedule entries for today (a group can have multiple lessons per day)
    const todaySchedules = group.schedule.filter((s) => {
      const dayIndex = BULGARIAN_DAY_TO_INDEX[s.dayOfWeek]
      return dayIndex === todayDayIndex
    })

    // Create a lesson for EACH schedule entry
    todaySchedules.forEach((todaySchedule) => {
      // Get students in this group for lesson range calculation
      // NOTE: Students store group NAME (not ID), so we use group.name here
      const groupStudents = studentsByGroup.get(group.name) || []

      lessons.push({
        type: 'group',
        id: group.name, // Use group NAME since students store group name, not ID
        name: group.name,
        time: todaySchedule.startTime,
        endTime: todaySchedule.endTime,
        location: todaySchedule.location,
        studentCount: group.currentStudents || groupStudents.length,
        lessonRange: calculateLessonRange(groupStudents),
        teacherId: group.teacherId,
        teacherName: group.teacherName,
        status: 'scheduled',
      })
    })
  })

  // TODO: Add individual students with individualSchedule on today
  // This would require extending the Student type with individualSchedule

  // Sort by time
  return lessons.sort((a, b) => a.time.localeCompare(b.time))
}

/**
 * Calculate the lesson range for a group of students
 *
 * @param students - Students in the group
 * @returns Lesson range string (e.g., "12-14" or "12" if all same)
 */
function calculateLessonRange(students: Student[]): string | undefined {
  if (students.length === 0) {
    return undefined
  }

  // TODO: This would require StudentGameProfile to be loaded
  // For now, return undefined - will be enhanced when game profiles are loaded
  return undefined
}

/**
 * Get Bulgarian day name from JS day index
 *
 * @param dayIndex - JS day index (0 = Sunday)
 * @returns Bulgarian day name
 */
export function getBulgarianDayName(dayIndex: number): string {
  const days = ['Неделя', 'Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота']
  return days[dayIndex] || ''
}

/**
 * Check if a time is in the past today
 *
 * @param timeString - Time in HH:MM format
 * @returns true if time has passed today
 */
export function isTimePassedToday(timeString: string): boolean {
  const [hours, minutes] = timeString.split(':').map(Number)
  const now = new Date()
  const lessonTime = new Date()
  lessonTime.setHours(hours, minutes, 0, 0)
  return now > lessonTime
}
