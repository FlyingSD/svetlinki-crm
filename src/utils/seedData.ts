/**
 * Seed Data Generator
 * Creates realistic Bulgarian CRM data for 3-4 months simulation
 *
 * Data generated:
 * - 25-30 students with Bulgarian names
 * - 20-25 parents linked to students
 * - 4-5 groups (Guitar, Abacus, Drawing, English, Robotics)
 * - 3-4 months of lessons/events (Sep-Dec 2024)
 * - Attendance records for each lesson
 * - Monthly payments for each student
 * - Homework assignments
 * - Expenses
 * - Inventory items and stock transactions
 */

import {
  collection,
  addDoc,
  writeBatch,
  doc,
  Timestamp,
  getDocs,
  deleteDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { CURRENCY } from '@/constants/appConstants'

// Bulgarian first names
const BULGARIAN_FIRST_NAMES_MALE = [
  'Александър',
  'Борис',
  'Виктор',
  'Георги',
  'Димитър',
  'Емил',
  'Живко',
  'Иван',
  'Калоян',
  'Лъчезар',
  'Мартин',
  'Николай',
  'Петър',
  'Радослав',
  'Стефан',
  'Тодор',
  'Христо',
  'Явор',
  'Ангел',
  'Васил',
]

const BULGARIAN_FIRST_NAMES_FEMALE = [
  'Александра',
  'Боряна',
  'Виктория',
  'Габриела',
  'Дарина',
  'Елена',
  'Жана',
  'Ивана',
  'Калина',
  'Лилия',
  'Мария',
  'Надежда',
  'Петя',
  'Радостина',
  'Силвия',
  'Теодора',
  'Христина',
  'Яна',
  'Ана',
  'Весела',
]

const BULGARIAN_LAST_NAMES = [
  'Иванов',
  'Петров',
  'Георгиев',
  'Димитров',
  'Тодоров',
  'Николов',
  'Христов',
  'Стоянов',
  'Ангелов',
  'Василев',
  'Атанасов',
  'Колев',
  'Попов',
  'Митков',
  'Радев',
  'Костов',
  'Йорданов',
  'Маринов',
  'Симеонов',
  'Павлов',
]

const BULGARIAN_CITIES = ['София', 'Пловдив', 'Варна', 'Бургас', 'Русе', 'Стара Загора', 'Плевен']

const STREETS = [
  'ул. Витоша',
  'бул. България',
  'ул. Раковски',
  'ул. Граф Игнатиев',
  'ул. Славянска',
  'бул. Черни връх',
  'ул. Цар Борис III',
  'ул. Патриарх Евтимий',
]

// Group definitions
const GROUPS_CONFIG = [
  {
    name: 'Китара - Начинаещи',
    subject: 'Китара',
    level: 'Начинаещи',
    price: 120,
    capacity: 8,
    schedule: [
      { dayOfWeek: 'Понеделник', startTime: '16:00', endTime: '17:00', location: 'Зала 1' },
      { dayOfWeek: 'Сряда', startTime: '16:00', endTime: '17:00', location: 'Зала 1' },
    ],
    color: '#3B82F6',
  },
  {
    name: 'Абакус - Напреднали',
    subject: 'Абакус',
    level: 'Напреднали',
    price: 100,
    capacity: 10,
    schedule: [
      { dayOfWeek: 'Вторник', startTime: '17:00', endTime: '18:00', location: 'Зала 2' },
      { dayOfWeek: 'Четвъртък', startTime: '17:00', endTime: '18:00', location: 'Зала 2' },
    ],
    color: '#8B5CF6',
  },
  {
    name: 'Рисуване',
    subject: 'Рисуване',
    level: 'Смесено',
    price: 90,
    capacity: 12,
    schedule: [
      { dayOfWeek: 'Петък', startTime: '15:00', endTime: '16:30', location: 'Арт студио' },
    ],
    color: '#F97316',
  },
  {
    name: 'Английски език',
    subject: 'Английски',
    level: 'Начинаещи',
    price: 150,
    capacity: 8,
    schedule: [
      { dayOfWeek: 'Понеделник', startTime: '18:00', endTime: '19:00', location: 'Зала 3' },
      { dayOfWeek: 'Сряда', startTime: '18:00', endTime: '19:00', location: 'Зала 3' },
    ],
    color: '#10B981',
  },
  {
    name: 'Роботика',
    subject: 'Роботика',
    level: 'Напреднали',
    price: 180,
    capacity: 6,
    schedule: [
      { dayOfWeek: 'Събота', startTime: '10:00', endTime: '12:00', location: 'Лаборатория' },
    ],
    color: '#EF4444',
  },
]

// Expense categories
const EXPENSE_CATEGORIES = [
  { category: 'Наем', minAmount: 800, maxAmount: 1200 },
  { category: 'Ток', minAmount: 100, maxAmount: 300 },
  { category: 'Вода', minAmount: 30, maxAmount: 80 },
  { category: 'Интернет', minAmount: 40, maxAmount: 60 },
  { category: 'Офис консумативи', minAmount: 50, maxAmount: 200 },
  { category: 'Почистване', minAmount: 150, maxAmount: 250 },
  { category: 'Материали за уроци', minAmount: 100, maxAmount: 400 },
]

// Inventory items
const INVENTORY_ITEMS = [
  {
    name: 'Абакус 13 реда',
    sku: 'ABA-001',
    category: 'Абакуси',
    purchasePrice: 25,
    salePrice: 45,
    stock: 20,
  },
  {
    name: 'Абакус 17 реда',
    sku: 'ABA-002',
    category: 'Абакуси',
    purchasePrice: 35,
    salePrice: 60,
    stock: 15,
  },
  {
    name: 'Учебник Абакус 1',
    sku: 'BOOK-001',
    category: 'Учебници',
    purchasePrice: 12,
    salePrice: 20,
    stock: 30,
  },
  {
    name: 'Учебник Абакус 2',
    sku: 'BOOK-002',
    category: 'Учебници',
    purchasePrice: 14,
    salePrice: 22,
    stock: 25,
  },
  {
    name: 'Комплект моливи',
    sku: 'ART-001',
    category: 'Арт материали',
    purchasePrice: 8,
    salePrice: 15,
    stock: 50,
  },
  {
    name: 'Скицник A4',
    sku: 'ART-002',
    category: 'Арт материали',
    purchasePrice: 5,
    salePrice: 10,
    stock: 40,
  },
  {
    name: 'Arduino Starter Kit',
    sku: 'ROB-001',
    category: 'Роботика',
    purchasePrice: 80,
    salePrice: 120,
    stock: 10,
  },
]

// Homework titles by subject
const HOMEWORK_TITLES: Record<string, string[]> = {
  Китара: [
    'Упражнение за акорди Am, Em, G',
    'Изсвирване на "Smoke on the Water"',
    'Практика на баре акорди',
    'Упражнение за пръсти - хроматична гама',
  ],
  Абакус: [
    'Събиране и изваждане до 100',
    'Умножение на едноцифрени числа',
    'Флаш карти - скорост',
    'Ментална аритметика - ниво 2',
  ],
  Рисуване: [
    'Скица на плодове',
    'Рисуване с акварел - пейзаж',
    'Портрет с молив',
    'Цветова палитра - топли и студени цветове',
  ],
  Английски: [
    'Упражнения от учебника - стр. 45-48',
    'Писане на есе "My Family"',
    'Изучаване на нови думи - Unit 5',
    'Граматика - Present Simple упражнения',
  ],
  Роботика: [
    'Програмиране на LED индикатор',
    'Сглобяване на робот-кола',
    'Сензор за разстояние - проект',
    'Scratch програмиране - игра',
  ],
}

// Helper functions
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randomElements<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random())
  return shuffled.slice(0, count)
}

function generateStudentCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // No O, I
  const nums = '23456789' // No 0, 1
  let code = ''
  for (let i = 0; i < 3; i++) {
    code += chars[randomInt(0, chars.length - 1)]
  }
  for (let i = 0; i < 3; i++) {
    code += nums[randomInt(0, nums.length - 1)]
  }
  return code
}

function generatePhone(): string {
  const prefixes = ['087', '088', '089', '098']
  return `${randomElement(prefixes)}${randomInt(1000000, 9999999)}`
}

function generateVAT(): string {
  return `BG${randomInt(100000000, 999999999)}`
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function getWeekdayNumber(dayName: string): number {
  const days: Record<string, number> = {
    Неделя: 0,
    Понеделник: 1,
    Вторник: 2,
    Сряда: 3,
    Четвъртък: 4,
    Петък: 5,
    Събота: 6,
  }
  return days[dayName] || 0
}

// Get all lesson dates for a group in a date range
function getLessonDates(
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[],
  startDate: Date,
  endDate: Date
): { date: Date; startTime: string; endTime: string }[] {
  const lessons: { date: Date; startTime: string; endTime: string }[] = []

  for (const slot of schedule) {
    const targetDay = getWeekdayNumber(slot.dayOfWeek)
    const current = new Date(startDate)

    // Find first occurrence of this day
    while (current.getDay() !== targetDay) {
      current.setDate(current.getDate() + 1)
    }

    // Add all occurrences
    while (current <= endDate) {
      lessons.push({
        date: new Date(current),
        startTime: slot.startTime,
        endTime: slot.endTime,
      })
      current.setDate(current.getDate() + 7)
    }
  }

  return lessons.sort((a, b) => a.date.getTime() - b.date.getTime())
}

export interface SeedProgress {
  step: string
  current: number
  total: number
  message: string
}

export type SeedProgressCallback = (progress: SeedProgress) => void

export interface SeedConfig {
  studentCount: number
  monthsToSimulate: number
  startDate: Date
  clearExisting: boolean
}

const DEFAULT_CONFIG: SeedConfig = {
  studentCount: 25,
  monthsToSimulate: 4,
  startDate: new Date('2024-09-01'),
  clearExisting: false,
}

/**
 * Clear all existing data from collections
 */
async function clearCollections(
  collections: string[],
  onProgress?: SeedProgressCallback
): Promise<void> {
  for (let i = 0; i < collections.length; i++) {
    const collName = collections[i]
    onProgress?.({
      step: 'clear',
      current: i + 1,
      total: collections.length,
      message: `Изтриване на ${collName}...`,
    })

    const snapshot = await getDocs(collection(db, collName))
    const batch = writeBatch(db)
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref)
    })
    await batch.commit()
  }
}

/**
 * Main seed function - generates all data
 */
export async function seedDatabase(
  userId: string,
  userName: string,
  config: Partial<SeedConfig> = {},
  onProgress?: SeedProgressCallback
): Promise<{ success: boolean; message: string; stats: Record<string, number> }> {
  const cfg = { ...DEFAULT_CONFIG, ...config }
  const stats: Record<string, number> = {}

  try {
    const endDate = addDays(cfg.startDate, cfg.monthsToSimulate * 30)

    // Clear existing data if requested
    if (cfg.clearExisting) {
      onProgress?.({ step: 'clear', current: 0, total: 1, message: 'Подготовка за изтриване...' })
      await clearCollections(
        [
          'students',
          'parents',
          'groups',
          'events',
          'attendance',
          'payments',
          'paymentItems',
          'homework',
          'expenses',
          'inventory',
          'stockTransactions',
          'discounts',
        ],
        onProgress
      )
    }

    // ==================== 1. CREATE GROUPS ====================
    onProgress?.({
      step: 'groups',
      current: 0,
      total: GROUPS_CONFIG.length,
      message: 'Създаване на групи...',
    })

    const groupIds: string[] = []
    const groupsRef = collection(db, 'groups')

    for (let i = 0; i < GROUPS_CONFIG.length; i++) {
      const g = GROUPS_CONFIG[i]
      const groupDoc = await addDoc(groupsRef, {
        name: g.name,
        description: `${g.subject} за деца`,
        subject: g.subject,
        level: g.level,
        price: g.price,
        priceEUR: Math.round(g.price / CURRENCY.BGN_TO_EUR_RATE),
        capacity: g.capacity,
        currentStudents: 0,
        schedule: g.schedule,
        status: 'active',
        startDate: Timestamp.fromDate(cfg.startDate),
        createdBy: userId,
        createdAt: Timestamp.now(),
      })
      groupIds.push(groupDoc.id)
      onProgress?.({
        step: 'groups',
        current: i + 1,
        total: GROUPS_CONFIG.length,
        message: `Създадена група: ${g.name}`,
      })
    }
    stats.groups = groupIds.length

    // ==================== 2. CREATE STUDENTS ====================
    onProgress?.({
      step: 'students',
      current: 0,
      total: cfg.studentCount,
      message: 'Създаване на ученици...',
    })

    const studentsRef = collection(db, 'students')
    const studentData: Array<{ id: string; name: string; groups: string[]; fee: number }> = []
    const usedCodes = new Set<string>()

    for (let i = 0; i < cfg.studentCount; i++) {
      const isMale = Math.random() > 0.5
      const firstName = isMale
        ? randomElement(BULGARIAN_FIRST_NAMES_MALE)
        : randomElement(BULGARIAN_FIRST_NAMES_FEMALE)
      const lastName = randomElement(BULGARIAN_LAST_NAMES) + (isMale ? '' : 'а')
      const name = `${firstName} ${lastName}`

      // Generate unique code
      let code = generateStudentCode()
      while (usedCodes.has(code)) {
        code = generateStudentCode()
      }
      usedCodes.add(code)

      // Assign 1-2 groups randomly
      const assignedGroups = randomElements(groupIds, randomInt(1, 2))

      // Calculate fee based on groups
      const fee = assignedGroups.reduce((sum, gid) => {
        const gIdx = groupIds.indexOf(gid)
        return sum + GROUPS_CONFIG[gIdx].price
      }, 0)

      // Random birth date (6-14 years old)
      const birthYear = new Date().getFullYear() - randomInt(6, 14)
      const birthDate = new Date(birthYear, randomInt(0, 11), randomInt(1, 28))

      const studentDoc = await addDoc(studentsRef, {
        studentCode: code,
        name,
        dateOfBirth: Timestamp.fromDate(birthDate),
        groups: assignedGroups,
        group: assignedGroups[0], // Legacy field
        baseFee: fee,
        fee,
        feeEUR: Math.round(fee / CURRENCY.BGN_TO_EUR_RATE),
        dueDate: Timestamp.fromDate(
          new Date(cfg.startDate.getFullYear(), cfg.startDate.getMonth(), 5)
        ),
        status: 'active',
        studyType: assignedGroups.length > 1 ? 'Групово' : 'Индивидуално',
        parentIds: [],
        notes: '',
        createdBy: userId,
        createdAt: Timestamp.now(),
      })

      studentData.push({
        id: studentDoc.id,
        name,
        groups: assignedGroups,
        fee,
      })

      onProgress?.({
        step: 'students',
        current: i + 1,
        total: cfg.studentCount,
        message: `Създаден ученик: ${name}`,
      })
    }
    stats.students = studentData.length

    // ==================== 3. CREATE PARENTS ====================
    onProgress?.({
      step: 'parents',
      current: 0,
      total: cfg.studentCount,
      message: 'Създаване на родители...',
    })

    const parentsRef = collection(db, 'parents')
    const parentData: Array<{ id: string; studentIds: string[] }> = []

    // Group students into families (some siblings)
    const families: string[][] = []
    let currentFamily: string[] = []

    for (const student of studentData) {
      currentFamily.push(student.id)
      // 20% chance of sibling, max 3 per family
      if (Math.random() > 0.2 || currentFamily.length >= 3) {
        families.push([...currentFamily])
        currentFamily = []
      }
    }
    if (currentFamily.length > 0) {
      families.push(currentFamily)
    }

    for (let i = 0; i < families.length; i++) {
      const family = families[i]
      const lastName = randomElement(BULGARIAN_LAST_NAMES)

      // Create mother
      const motherName = `${randomElement(BULGARIAN_FIRST_NAMES_FEMALE)} ${lastName}а`
      const motherDoc = await addDoc(parentsRef, {
        name: motherName,
        email: `${motherName.toLowerCase().replace(' ', '.')}@email.bg`,
        phone: generatePhone(),
        phone2: Math.random() > 0.7 ? generatePhone() : undefined,
        address: `${randomElement(STREETS)} ${randomInt(1, 150)}`,
        city: randomElement(BULGARIAN_CITIES),
        studentIds: family,
        relationship: 'Майка',
        paymentMethod: randomElement(['Кеш', 'ПОС', 'Банков път']),
        notes: '',
        createdAt: Timestamp.now(),
      })
      parentData.push({ id: motherDoc.id, studentIds: family })

      // 60% chance to also add father
      if (Math.random() > 0.4) {
        const fatherName = `${randomElement(BULGARIAN_FIRST_NAMES_MALE)} ${lastName}`
        const fatherDoc = await addDoc(parentsRef, {
          name: fatherName,
          email: `${fatherName.toLowerCase().replace(' ', '.')}@email.bg`,
          phone: generatePhone(),
          address: `${randomElement(STREETS)} ${randomInt(1, 150)}`,
          city: randomElement(BULGARIAN_CITIES),
          studentIds: family,
          relationship: 'Баща',
          paymentMethod: randomElement(['Кеш', 'ПОС', 'Банков път']),
          // 30% chance of company payer
          ...(Math.random() > 0.7
            ? {
                companyName: `${lastName} ЕООД`,
                companyVAT: generateVAT(),
                companyAddress: `${randomElement(STREETS)} ${randomInt(1, 50)}, офис ${randomInt(1, 10)}`,
              }
            : {}),
          createdAt: Timestamp.now(),
        })
        parentData.push({ id: fatherDoc.id, studentIds: family })
      }

      // Update students with parent IDs
      const batch = writeBatch(db)
      const familyParentIds = parentData
        .filter((p) => p.studentIds.some((sid) => family.includes(sid)))
        .map((p) => p.id)

      for (const studentId of family) {
        batch.update(doc(db, 'students', studentId), { parentIds: familyParentIds })
      }
      await batch.commit()

      onProgress?.({
        step: 'parents',
        current: i + 1,
        total: families.length,
        message: `Създадено семейство ${i + 1}/${families.length}`,
      })
    }
    stats.parents = parentData.length

    // ==================== 4. CREATE EVENTS/LESSONS ====================
    onProgress?.({ step: 'events', current: 0, total: 1, message: 'Създаване на уроци...' })

    const eventsRef = collection(db, 'events')
    let eventCount = 0

    for (let gIdx = 0; gIdx < GROUPS_CONFIG.length; gIdx++) {
      const g = GROUPS_CONFIG[gIdx]
      const groupId = groupIds[gIdx]
      const lessons = getLessonDates(g.schedule, cfg.startDate, endDate)

      for (const lesson of lessons) {
        const [startH, startM] = lesson.startTime.split(':').map(Number)
        const [endH, endM] = lesson.endTime.split(':').map(Number)

        const startTime = new Date(lesson.date)
        startTime.setHours(startH, startM, 0, 0)

        const endTime = new Date(lesson.date)
        endTime.setHours(endH, endM, 0, 0)

        await addDoc(eventsRef, {
          title: `${g.subject} - ${g.level}`,
          group: groupId,
          type: 'Урок',
          startTime: Timestamp.fromDate(startTime),
          endTime: Timestamp.fromDate(endTime),
          location: g.schedule[0].location,
          color: g.color,
          createdBy: userId,
          createdAt: Timestamp.now(),
        })
        eventCount++
      }

      onProgress?.({
        step: 'events',
        current: gIdx + 1,
        total: GROUPS_CONFIG.length,
        message: `Създадени уроци за ${g.name}`,
      })
    }

    // Add some special events
    const specialEvents = [
      { title: 'Ден на отворените врати', type: 'Събитие', daysFromStart: 14 },
      { title: 'Коледно тържество', type: 'Събитие', daysFromStart: 90 },
      { title: 'Есенна ваканция', type: 'Ваканция', daysFromStart: 45 },
      { title: 'Концерт на учениците', type: 'Събитие', daysFromStart: 60 },
    ]

    for (const evt of specialEvents) {
      const evtDate = addDays(cfg.startDate, evt.daysFromStart)
      await addDoc(eventsRef, {
        title: evt.title,
        type: evt.type,
        startTime: Timestamp.fromDate(evtDate),
        endTime: Timestamp.fromDate(addDays(evtDate, evt.type === 'Ваканция' ? 7 : 0)),
        color: evt.type === 'Ваканция' ? '#9CA3AF' : '#8B5CF6',
        createdBy: userId,
        createdAt: Timestamp.now(),
      })
      eventCount++
    }
    stats.events = eventCount

    // ==================== 5. CREATE ATTENDANCE ====================
    onProgress?.({
      step: 'attendance',
      current: 0,
      total: 1,
      message: 'Създаване на присъствия...',
    })

    const attendanceRef = collection(db, 'attendance')
    let attendanceCount = 0

    // Get all lessons from events
    const eventsSnapshot = await getDocs(eventsRef)
    const lessonEvents = eventsSnapshot.docs.filter((d) => d.data().type === 'Урок')

    for (let i = 0; i < lessonEvents.length; i++) {
      const lessonDoc = lessonEvents[i]
      const lesson = lessonDoc.data()
      const groupId = lesson.group

      // Get students in this group
      const groupStudents = studentData.filter((s) => s.groups.includes(groupId))

      const batch = writeBatch(db)
      for (const student of groupStudents) {
        // 85% present, 8% absent, 5% late, 2% excused
        const rand = Math.random()
        const status =
          rand < 0.85 ? 'present' : rand < 0.93 ? 'absent' : rand < 0.98 ? 'late' : 'excused'

        const attRef = doc(attendanceRef)
        batch.set(attRef, {
          studentId: student.id,
          studentName: student.name,
          eventId: lessonDoc.id,
          date: lesson.startTime,
          status,
          notes: status === 'excused' ? 'Болен' : '',
          createdBy: userId,
          createdAt: Timestamp.now(),
        })
        attendanceCount++
      }
      await batch.commit()

      if (i % 20 === 0) {
        onProgress?.({
          step: 'attendance',
          current: i,
          total: lessonEvents.length,
          message: `Обработени ${i}/${lessonEvents.length} урока`,
        })
      }
    }
    stats.attendance = attendanceCount

    // ==================== 6. CREATE PAYMENTS ====================
    onProgress?.({ step: 'payments', current: 0, total: 1, message: 'Създаване на плащания...' })

    const paymentsRef = collection(db, 'payments')
    let paymentCount = 0

    // Generate monthly payments for each student
    for (let month = 0; month < cfg.monthsToSimulate; month++) {
      const paymentDate = new Date(cfg.startDate)
      paymentDate.setMonth(paymentDate.getMonth() + month)
      paymentDate.setDate(randomInt(1, 10)) // Pay in first 10 days

      const batch = writeBatch(db)

      for (const student of studentData) {
        // 90% pay on time
        if (Math.random() < 0.9) {
          const payRef = doc(paymentsRef)
          batch.set(payRef, {
            studentId: student.id,
            studentName: student.name,
            amount: student.fee,
            amountEUR: Math.round(student.fee / CURRENCY.BGN_TO_EUR_RATE),
            article: 'Такса',
            method: randomElement(['Кеш', 'ПОС', 'Банков път']),
            date: Timestamp.fromDate(paymentDate),
            notes: `Такса за ${paymentDate.toLocaleDateString('bg-BG', { month: 'long', year: 'numeric' })}`,
            receiptNumber: `R${Date.now()}-${randomInt(1000, 9999)}`,
            createdBy: userId,
            createdAt: Timestamp.now(),
          })
          paymentCount++
        }
      }
      await batch.commit()

      onProgress?.({
        step: 'payments',
        current: month + 1,
        total: cfg.monthsToSimulate,
        message: `Плащания за месец ${month + 1}`,
      })
    }
    stats.payments = paymentCount

    // ==================== 7. CREATE HOMEWORK ====================
    onProgress?.({ step: 'homework', current: 0, total: 1, message: 'Създаване на домашни...' })

    const homeworkRef = collection(db, 'homework')
    let homeworkCount = 0

    // Create 2-3 homework per group per month
    for (const gIdx of groupIds.keys()) {
      const g = GROUPS_CONFIG[gIdx]
      const groupId = groupIds[gIdx]
      const groupStudents = studentData.filter((s) => s.groups.includes(groupId))
      const titles = HOMEWORK_TITLES[g.subject] || ['Домашна работа']

      for (let month = 0; month < cfg.monthsToSimulate; month++) {
        const homeworkPerMonth = randomInt(2, 3)

        for (let h = 0; h < homeworkPerMonth; h++) {
          const assignDate = new Date(cfg.startDate)
          assignDate.setMonth(assignDate.getMonth() + month)
          assignDate.setDate(randomInt(1, 20))

          const dueDate = addDays(assignDate, randomInt(5, 10))
          const title = randomElement(titles)

          const batch = writeBatch(db)

          for (const student of groupStudents) {
            const isPastDue = dueDate < new Date()
            const isCompleted = isPastDue && Math.random() > 0.15

            const hwRef = doc(homeworkRef)
            batch.set(hwRef, {
              studentId: student.id,
              studentName: student.name,
              title,
              description: `${title} - да се направи до ${dueDate.toLocaleDateString('bg-BG')}`,
              assignedDate: Timestamp.fromDate(assignDate),
              dueDate: Timestamp.fromDate(dueDate),
              status: isCompleted ? 'completed' : isPastDue ? 'overdue' : 'assigned',
              completedDate: isCompleted
                ? Timestamp.fromDate(addDays(dueDate, randomInt(-3, 0)))
                : undefined,
              grade: isCompleted ? randomInt(4, 6) : undefined,
              createdBy: userId,
              createdAt: Timestamp.now(),
            })
            homeworkCount++
          }
          await batch.commit()
        }
      }
    }
    stats.homework = homeworkCount
    onProgress?.({
      step: 'homework',
      current: 1,
      total: 1,
      message: `Създадени ${homeworkCount} домашни`,
    })

    // ==================== 8. CREATE EXPENSES ====================
    onProgress?.({ step: 'expenses', current: 0, total: 1, message: 'Създаване на разходи...' })

    const expensesRef = collection(db, 'expenses')
    let expenseCount = 0

    for (let month = 0; month < cfg.monthsToSimulate; month++) {
      const batch = writeBatch(db)

      for (const cat of EXPENSE_CATEGORIES) {
        // Most expenses are monthly
        if (cat.category === 'Материали за уроци' && Math.random() > 0.5) {
          continue
        }

        const expDate = new Date(cfg.startDate)
        expDate.setMonth(expDate.getMonth() + month)
        expDate.setDate(randomInt(1, 28))

        const amount = randomInt(cat.minAmount, cat.maxAmount)

        const expRef = doc(expensesRef)
        batch.set(expRef, {
          category: cat.category,
          amount,
          amountEUR: Math.round(amount / CURRENCY.BGN_TO_EUR_RATE),
          description: `${cat.category} - ${expDate.toLocaleDateString('bg-BG', { month: 'long' })}`,
          date: Timestamp.fromDate(expDate),
          receiptNumber: `EXP-${Date.now()}-${randomInt(100, 999)}`,
          createdBy: userId,
          createdAt: Timestamp.now(),
        })
        expenseCount++
      }
      await batch.commit()
    }
    stats.expenses = expenseCount
    onProgress?.({
      step: 'expenses',
      current: 1,
      total: 1,
      message: `Създадени ${expenseCount} разхода`,
    })

    // ==================== 9. CREATE INVENTORY ====================
    onProgress?.({
      step: 'inventory',
      current: 0,
      total: INVENTORY_ITEMS.length,
      message: 'Създаване на инвентар...',
    })

    const inventoryRef = collection(db, 'inventory')
    const stockRef = collection(db, 'stockTransactions')

    for (let i = 0; i < INVENTORY_ITEMS.length; i++) {
      const item = INVENTORY_ITEMS[i]

      const invDoc = await addDoc(inventoryRef, {
        sku: item.sku,
        name: item.name,
        category: item.category,
        description: `${item.name} за учебни цели`,
        purchasePrice: item.purchasePrice,
        salePrice: item.salePrice,
        currentStock: item.stock,
        minimumStock: 5,
        isActive: true,
        createdBy: userId,
        createdAt: Timestamp.now(),
      })

      // Create initial stock transaction
      await addDoc(stockRef, {
        inventoryItemId: invDoc.id,
        inventoryItemName: item.name,
        type: 'IN',
        quantity: item.stock,
        pricePerUnit: item.purchasePrice,
        totalPrice: item.stock * item.purchasePrice,
        reason: 'Начално зареждане',
        createdBy: userId,
        createdAt: Timestamp.now(),
      })

      onProgress?.({
        step: 'inventory',
        current: i + 1,
        total: INVENTORY_ITEMS.length,
        message: `Добавен: ${item.name}`,
      })
    }
    stats.inventory = INVENTORY_ITEMS.length

    // ==================== DONE ====================
    onProgress?.({ step: 'done', current: 1, total: 1, message: 'Готово!' })

    return {
      success: true,
      message: `Успешно създадени данни за ${cfg.monthsToSimulate} месеца`,
      stats,
    }
  } catch (error) {
    console.error('Seed error:', error)
    return {
      success: false,
      message: `Грешка: ${error instanceof Error ? error.message : 'Неизвестна грешка'}`,
      stats,
    }
  }
}
