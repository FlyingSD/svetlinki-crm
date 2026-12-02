import { Timestamp } from 'firebase/firestore'

// User roles
export type UserRole = 'admin' | 'teacher' | 'parent'

// User interface
export interface User {
  id: string
  uid?: string // Firebase auth user ID
  email: string
  name: string
  role: UserRole
  phone?: string
  isActive: boolean // User account status (default: true)
  assignedGroups?: string[] // For teachers - which groups they teach
  studentIds?: string[] // For parents - their children's IDs
  parentId?: string // For parents - links to legacy Parent document in 'parents' collection
  lastNotesViewedAt?: Record<string, Date | Timestamp> // For parents - tracks when notes were last viewed per child
  createdAt: Date | Timestamp
  lastLogin?: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Запис за дневно въвеждане на домашно (история)
export interface HomeworkDailyEntry {
  date: string // ISO date string (YYYY-MM-DD) за лесно групиране
  rows: number // Брой въведени редове този ден
  loggedAt: Date | Timestamp // Точен момент на логване
  isBonus?: boolean // Флаг за бонус работа (над totalRows)
}

// Активно домашно за ученик (GameCenter integration)
export interface ActiveHomework {
  id: string // homework document ID
  title: string // "30 реда за следващия урок"
  description?: string // Условие/бележка от учителя (показва се в Parent Portal)
  totalRows: number // Общо редове за решаване (напр. 30)
  markedRows: number // Колко е маркирал родителя (напр. 25)
  bonusRows?: number // Бонус редове (над totalRows) - допълнителна работа
  assignedDate: Date | Timestamp // Кога е зададено
  dueDate: Date | Timestamp // Краен срок
  lessonBefore: number // На кой урок беше преди домашното
  lessonAfter: number // На кой урок ще бъде след (lessonBefore + 1)
  groupId?: string // ID на групата (ако е групово)
  groupName?: string // Име на групата (денормализирано)
  dailyEntries?: HomeworkDailyEntry[] // История на дневните въвеждания
}

// 📬 Бележка от учител за родител (Z-style chat в Parent Portal)
export interface ParentNote {
  id: string
  text: string // Съдържание на бележката
  createdAt: Date | Timestamp
  createdBy: string // Teacher/Admin User ID
  createdByName: string // Име на учителя (денормализирано)
}

// Student interface
export interface Student {
  id: string
  studentCode: string // 🆕 Уникален код за свързване (6 символа: букви A-Z без O/I + цифри 2-9 без 0/1)
  name: string
  dateOfBirth?: Date | Timestamp // 🆕 Дата на раждане (за статистика, възраст, групиране)
  group: string // 🔄 DEPRECATED - kept for backward compatibility, use groups[] instead
  groups: string[] // 🆕 ПРИОРИТЕТ 2.3 - Масив от групи (M:N връзка - един студент може да е в множество групи)
  baseFee?: number // 🆕 Оригинална месечна такса преди отстъпка (в BGN)
  discountId?: string // 🆕 ID на активната отстъпка (ако има такава)
  fee: number // Месечна такса в BGN (след отстъпка, ако има)
  feeEUR: number // Месечна такса в EUR
  dueDate: Date | Timestamp // Дата на падеж (кога се плаща месечната такса)
  status: 'active' | 'inactive' // Активен/Неактивен
  isDeleted?: boolean // 🆕 Soft Delete - маркира изтрит запис без физическо изтриване (за история и счетоводство)
  deletedAt?: Date | Timestamp // 🆕 Дата на изтриване
  deletedBy?: string // 🆕 User ID на изтрилия ученика
  deletedByName?: string // 🆕 Име на изтрилия потребител (за показване в UI)
  studyType: string // Динамично от SystemConfig.studyTypes
  parentIds: string[] // 🔄 Масив от ID-та на родители (може да има 2+ родители)
  notes?: string // Вътрешни бележки (само за учители)
  parentNotes?: ParentNote[] // 📬 Бележки видими за родителите (Z-style chat)
  // 🎮 GameCenter integration
  activeHomework?: ActiveHomework | null // Текущо активно домашно (само едно наведнъж)
  // 📹 Video access
  videoProfileId?: string // ID на профил за видео достъп
  videoOverride?: string[] // Допълнителни видеа извън профила
  createdBy: string // User ID на създателя (за ownership validation)
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Parent interface - Enhanced for full contact management
export interface Parent {
  id: string
  name: string
  email?: string
  phone: string
  phone2?: string // Втори телефон
  address?: string
  city?: string
  studentIds: string[] // IDs на децата
  relationship?: string // Динамично от SystemConfig.relationshipTypes
  paymentMethod?: string // Динамично от SystemConfig.paymentMethods
  companyName?: string // Име на фирма (ако плаща фирма)
  companyVAT?: string // ЕИК/БУЛСТАТ на фирма
  companyAddress?: string // Адрес на фирма за фактури
  notes?: string // Бележки
  videoUrls?: string[] // URLs към качени видео клипове
  createdBy: string // User ID на създателя (за ownership validation)
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Group interface - Classes/Courses management (Групи/Класове)
export interface Group {
  id: string
  name: string // Име на групата (напр. "Група по китара - напреднали")
  description?: string // Описание на групата
  teacherId?: string // ID на учителя
  teacherName?: string // Име на учителя (денормализирано)
  subject?: string // Предмет (напр. "Китара", "Абакус", "Рисуване")
  level?: '5-6' | '7-8' | '9-12' | 'Смесено' // Възрастова група (aligned with StudyAgeGroup)
  price: number // Месечна цена в BGN
  priceEUR?: number // Месечна цена в EUR
  capacity?: number // Максимален брой ученици
  currentStudents: number // Текущ брой ученици (денормализирано)
  videoProfileId?: string // 🎬 ID на видео профил за групата (ученици наследяват при присъединяване)

  // Schedule - График на занятията
  schedule?: {
    dayOfWeek: 'Понеделник' | 'Вторник' | 'Сряда' | 'Четвъртък' | 'Петък' | 'Събота' | 'Неделя'
    startTime: string // HH:MM формат (напр. "17:00")
    endTime: string // HH:MM формат (напр. "18:00")
    location?: string // Локация/зала
  }[]

  status: 'active' | 'inactive' | 'archived' // Статус на групата
  startDate?: Date | Timestamp // Дата на започване
  endDate?: Date | Timestamp // Дата на приключване (за сезонни групи)
  notes?: string // Бележки

  createdBy: string // User ID на създателя
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// 🆕 PaymentItem interface - Individual items in a payment (1 Payment : N PaymentItems)
export interface PaymentItem {
  id: string // Unique ID for this item
  paymentId: string // Parent payment ID (foreign key)
  article: string // Динамично от SystemConfig.paymentArticles
  description?: string // Допълнително описание на артикула
  quantity: number // Количество
  unitPrice: number // Единична цена в BGN
  unitPriceEUR?: number // Единична цена в EUR
  totalPrice: number // Обща цена (quantity * unitPrice)
  totalPriceEUR?: number // Обща цена в EUR
  relatedStockTransactionId?: string // ID на складова транзакция (ако е продажба от склад)
  createdAt: Date | Timestamp
}

// 🎯 Clean Code: Renamed from Payment to StudentPayment for clarity
// StudentPayment interface - Payments made by students/parents for courses
// 🆕 REFACTORED: Now supports 1:N relationship with PaymentItems
export interface StudentPayment {
  id: string
  studentId: string
  studentName: string // Денормализирано за по-бързи queries
  amount: number // TOTAL сума в BGN (sum of all items) - FINAL amount after discount
  amountEUR?: number // TOTAL сума в EUR (sum of all items) - FINAL amount after discount
  article: string // Динамично от SystemConfig.paymentArticles (🔄 DEPRECATED - use PaymentItems)
  item?: string // Alternative field name for article (used in some components)
  method: string // Динамично от SystemConfig.paymentMethods
  date: Date | Timestamp // Дата на плащане
  notes?: string // Бележки
  receiptNumber?: string // Номер на фактура/документ
  documentNumber?: string // Alternative field name for receiptNumber
  relatedStockTransactionId?: string // 🔄 DEPRECATED - use PaymentItems.relatedStockTransactionId instead

  // 🆕 DISCOUNT FIELDS - For automatic discount tracking
  discountId?: string // ID на приложената отстъпка (audit trail)
  originalAmount?: number // Базова сума преди отстъпка в BGN (за audit trail)
  discountAmount?: number // Размер на отстъпката в BGN (за audit trail)

  createdBy: string // User ID на този който го е добавил
  createdAt: Date | Timestamp
  // 🆕 NEW: Flag to indicate if this payment uses new PaymentItems model
  hasItems?: boolean // If true, ignore 'article' field and query paymentItems collection
}

// Expense interface
export interface Expense {
  id: string
  category: string // Динамично от SystemConfig.expenseCategories
  amount: number // Сума в BGN
  amountEUR?: number // 🆕 Сума в EUR (за двувалутен режим)
  description: string
  date: Date | Timestamp
  receiptNumber?: string
  notes?: string // Бележки
  createdBy: string
  createdAt: Date | Timestamp
}

// 🎯 Clean Code: Renamed from Event to ClassEvent for clarity and to avoid conflicts with browser Event API
// ClassEvent interface - Scheduled classes, lessons, and school events
export interface ClassEvent {
  id: string
  title: string // Име на урока/събитието
  group?: string // Група (ако е урок)
  type: string // Динамично от SystemConfig.eventTypes
  businessDescription?: string // НОВО: Бизнес описание (напр. "Expo 2026")
  startTime: Date | Timestamp
  endTime: Date | Timestamp
  location?: string
  teacherId?: string // ID на учителя
  studentIds?: string[] // IDs на учениците (ако е специален урок)
  notes?: string
  color?: string // Цвят в календара
  createdBy: string
  createdAt: Date | Timestamp
}

// Attendance interface
export interface Attendance {
  id: string
  studentId: string
  studentName: string
  eventId?: string // ID на урока (optional - може да се отбележи присъствие и без конкретен урок)
  date: Date | Timestamp
  status: 'present' | 'absent' | 'late' | 'excused'
  notes?: string
  createdBy: string
  createdAt: Date | Timestamp
}

// Homework interface
export interface Homework {
  id: string
  studentId: string
  studentName: string
  title: string // Заглавие на домашното
  description: string // Описание какво трябва да се направи
  assignedDate: Date | Timestamp // Кога е дадено
  dueDate: Date | Timestamp // Краен срок
  status: 'assigned' | 'completed' | 'overdue' // Статус
  completedDate?: Date | Timestamp // Кога е завършено
  grade?: number // Оценка (опционално) 1-6 или 1-100
  teacherNotes?: string // Коментар от учител
  parentNotes?: string // Коментар от родител
  attachments?: string[] // URLs към файлове (ако има)
  createdBy: string // Teacher ID
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Discount interface
export interface Discount {
  id: string
  studentId: string
  studentName: string
  type: 'Процент' | 'Фиксирана сума'
  value: number // % или фиксирана стойност в BGN
  reason: string // Причина за отстъпката
  startDate: Date | Timestamp
  endDate: Date | Timestamp
  isActive: boolean
  createdBy: string
  createdAt: Date | Timestamp
}

// Inventory Item interface - За складова база
export interface InventoryItem {
  id: string
  sku: string // Складов код (напр. "ABA-001")
  name: string // Име на артикула (напр. "Абакус 13 реда")
  category: string // Динамично от SystemConfig.inventoryCategories
  description?: string
  purchasePrice: number // Входна цена в BGN
  salePrice: number // Продажна цена в BGN
  currentStock: number // Текущо количество на склад
  minimumStock: number // Минимално количество (за автоматични известия)
  location?: string // Локация в склада (напр. "Рафт А-3")
  supplier?: string // Доставчик
  lastRestockDate?: Date | Timestamp // Последно зареждане
  imageUrl?: string // Снимка на артикула
  isActive: boolean // Активен/Неактивен
  createdBy: string
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Stock Transaction interface - За движения на склада
export interface StockTransaction {
  id: string
  inventoryItemId: string
  inventoryItemName: string // Денормализирано
  type: 'IN' | 'OUT' // Вход/Изход
  quantity: number
  pricePerUnit: number // Цена за единица
  totalPrice: number // Обща стойност
  reason: string // Динамично от SystemConfig.stockReasons
  relatedStudentId?: string // ID на ученик (ако е продажба)
  relatedPaymentId?: string // ID на плащане (ако е продажба)
  relatedExpenseId?: string // ID на разход (ако е покупка)
  notes?: string
  createdBy: string
  createdAt: Date | Timestamp
}

// Invoice interface - За фактури и касови бележки (НАП-съвместими)
export interface Invoice {
  id: string
  invoiceNumber: string // Уникален номер (напр. "0000001")
  type: 'Фактура' | 'Касова бележка' | 'Разписка' // Тип документ
  status: 'Чернова' | 'Издадена' | 'Анулирана'

  // Client info
  clientType: 'Физическо лице' | 'Фирма'
  clientName: string
  clientAddress?: string
  clientVAT?: string // ЕИК/БУЛСТАТ за фирми
  clientPhone?: string
  clientEmail?: string

  // Related entities
  parentId?: string // ID на родител
  studentIds?: string[] // IDs на ученици
  relatedPaymentIds?: string[] // IDs на свързани плащания

  // Invoice items
  items: InvoiceItem[]

  // Amounts
  subtotal: number // Сума без ДДС
  vatRate: number // % ДДС (обикновено 20% в България)
  vatAmount: number // Сума на ДДС
  total: number // Обща сума с ДДС

  // Payment info
  paymentMethod: 'Кеш' | 'ПОС' | 'Банков път'
  isPaid: boolean
  paidAt?: Date | Timestamp

  // Document info
  issueDate: Date | Timestamp // Дата на издаване
  dueDate?: Date | Timestamp // Падеж (за фактури)
  notes?: string
  qrCode?: string // QR код за НАП проверка
  pdfUrl?: string // URL към генериран PDF

  createdBy: string
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Invoice Item interface - Ред от фактура
export interface InvoiceItem {
  description: string // Описание на услугата/стоката
  quantity: number
  unitPrice: number // Единична цена
  total: number // Обща стойност (quantity * unitPrice)
  inventoryItemId?: string // ID на артикул от склада (опционално)
}

// Payment Plan interface - За разсрочено плащане (вноски)
export interface PaymentPlan {
  id: string
  studentId: string
  studentName: string // Денормализирано
  totalAmount: number // Обща сума в BGN
  numberOfInstallments: number // Брой вноски
  frequency: 'weekly' | 'monthly' | 'custom' // Честота на вноските
  startDate: Date | Timestamp // Дата на първата вноска
  installments: Installment[] // Списък от вноски
  status: 'active' | 'completed' | 'cancelled' // Статус на плана
  description?: string // Описание (напр. "План за заплащане на такси")
  notes?: string // Бележки
  createdBy: string
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Installment interface - Вноска от payment plan
export interface Installment {
  installmentNumber: number // Номер на вноската (1, 2, 3...)
  dueDate: Date | Timestamp // Падеж на вноската
  amount: number // Сума в BGN
  status: 'pending' | 'paid' | 'overdue' // Статус на вноската
  paidDate?: Date | Timestamp // Кога е платена
  relatedPaymentId?: string // ID на свързано плащане
  notes?: string // Бележки
}

// Report interface
export interface Report {
  id: string
  type: 'Месечен' | 'Годишен' | 'По ученик' | 'По група' | 'Финансов'
  title: string
  dateFrom: Date | Timestamp
  dateTo: Date | Timestamp
  data: Record<string, unknown> // JSON data за репорта
  fileUrl?: string // URL към генериран PDF/Excel file
  createdBy: string
  createdAt: Date | Timestamp
}

// Grade interface (оценки)
export interface Grade {
  id: string
  studentId: string
  studentName: string
  subject?: string // Предмет/тема
  grade: number | string // Оценка
  date: Date | Timestamp
  notes?: string
  createdBy: string
  createdAt: Date | Timestamp
}

// Dashboard Stats interface
export interface DashboardStats {
  totalRevenue: number
  totalExpenses: number
  profit: number
  activeStudents: number
  totalStudents: number
  overduePayments: number
  upcomingPayments: number
  todayClasses: number
}

// Activity Log interface (за история на промените)
export interface ActivityLog {
  id: string
  userId: string
  userName: string
  action: 'create' | 'update' | 'delete' | 'read' | 'export' | 'restore'
  entity:
    | 'student'
    | 'payment'
    | 'expense'
    | 'event'
    | 'discount'
    | 'parent'
    | 'inventory'
    | 'invoice'
    | 'group'
    | 'homework'
    | 'attendance'
    | 'tokenTransaction'
    | 'shopItem'
    | 'gameSettings'
    | 'data-explorer'
    | 'backup'
  entityId: string
  description: string
  metadata?: Record<string, any> // Additional details (e.g., changed fields, old values)
  severity?: 'info' | 'warning' | 'error' // Log severity level
  ipAddress?: string // User IP address (optional)
  timestamp: Date | Timestamp
}

// Audit Log Filters interface - for advanced filtering in AuditLogTab
export interface AuditLogFilters {
  dateFrom?: Date | Timestamp
  dateTo?: Date | Timestamp
  userId?: string
  action?: 'create' | 'update' | 'delete' | 'read' | 'export' | 'restore'
  entity?:
    | 'student'
    | 'payment'
    | 'expense'
    | 'event'
    | 'discount'
    | 'parent'
    | 'inventory'
    | 'invoice'
    | 'group'
    | 'homework'
    | 'attendance'
    | 'tokenTransaction'
    | 'shopItem'
    | 'gameSettings'
    | 'data-explorer'
    | 'backup'
  severity?: 'info' | 'warning' | 'error'
  searchTerm?: string // Search in description field
}

// Permission types
export type Permission =
  | 'view_dashboard'
  | 'view_students'
  | 'create_students'
  | 'edit_students'
  | 'delete_students'
  | 'view_payments'
  | 'create_payments'
  | 'edit_payments'
  | 'delete_payments'
  | 'view_expenses'
  | 'create_expenses'
  | 'edit_expenses'
  | 'delete_expenses'
  | 'view_events'
  | 'create_events'
  | 'edit_events'
  | 'delete_events'
  | 'view_discounts'
  | 'create_discounts'
  | 'edit_discounts'
  | 'delete_discounts'
  | 'view_parents'
  | 'create_parents'
  | 'edit_parents'
  | 'delete_parents'
  | 'view_inventory'
  | 'create_inventory'
  | 'edit_inventory'
  | 'delete_inventory'
  | 'view_invoices'
  | 'create_invoices'
  | 'edit_invoices'
  | 'delete_invoices'
  | 'view_reports'
  | 'export_data'
  | 'view_users'
  | 'create_users'
  | 'edit_users'
  | 'delete_users'
  | 'view_settings'
  | 'edit_settings'
  | 'view_audit_log'
  | 'access_admin_panel'

// Role permissions mapping
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'view_dashboard',
    'view_students',
    'create_students',
    'edit_students',
    'delete_students',
    'view_payments',
    'create_payments',
    'edit_payments',
    'delete_payments',
    'view_expenses',
    'create_expenses',
    'edit_expenses',
    'delete_expenses',
    'view_events',
    'create_events',
    'edit_events',
    'delete_events',
    'view_discounts',
    'create_discounts',
    'edit_discounts',
    'delete_discounts',
    'view_parents',
    'create_parents',
    'edit_parents',
    'delete_parents',
    'view_inventory',
    'create_inventory',
    'edit_inventory',
    'delete_inventory',
    'view_invoices',
    'create_invoices',
    'edit_invoices',
    'delete_invoices',
    'view_reports',
    'export_data',
    'view_users',
    'create_users',
    'edit_users',
    'delete_users',
    'view_settings',
    'edit_settings',
    'view_audit_log',
    'access_admin_panel',
  ],
  teacher: [
    'view_dashboard',
    'view_students',
    'create_students', // 🆕 Може да създава ученици
    'edit_students', // Може да редактира САМО своите групи
    'view_payments',
    'create_payments',
    'view_events',
    'create_events',
    'edit_events',
    'view_discounts', // Read-only
    'view_parents',
    'create_parents', // 🆕 Може да създава родители
    'edit_parents', // 🆕 Може да редактира родители (за своите ученици)
  ],
  parent: [
    'view_dashboard', // Персонален dashboard
    'view_students', // САМО своите деца
    'view_payments', // САМО за своите деца
    'view_events', // Read-only
  ],
}

// System Settings interface
// Feature permissions - Control which features are accessible per role
export type FeatureName =
  | 'dashboard'
  | 'students'
  | 'groups'
  | 'homework'
  | 'parents'
  | 'payments'
  | 'expenses'
  | 'inventory'
  | 'attendance'
  | 'events'
  | 'discounts'
  | 'reports'
  | 'errors'
  | 'my-children'
  | 'game-center'

export interface RoleFeaturePermissions {
  teacher: Record<FeatureName, boolean>
  parent: Record<FeatureName, boolean>
}

export interface SystemSettings {
  id: string
  schoolName: string
  schoolLogo?: string // URL to logo image in Firebase Storage
  schoolEmail: string
  schoolPhone: string
  schoolAddress: string
  currency: 'BGN' | 'EUR'
  timezone: string
  language: 'bg' | 'en'
  emailNotifications: boolean
  smsNotifications: boolean
  theme: 'light' | 'dark'
  featurePermissions?: RoleFeaturePermissions // Feature permissions per role
  updatedBy: string
  updatedAt: Date | Timestamp
}

// User with extended info (for admin panel)
// UserProfile is an alias for User since all properties are already defined in User
export interface UserProfile extends User {
  // All properties inherited from User:
  // - id: string (required)
  // - name: string (required)
  // - role: UserRole (required)
  // - createdAt: Date | Timestamp (required)
  // - isActive: boolean (required)
  // - assignedGroups?: string[] (optional - for teachers)
  // - studentIds?: string[] (optional - for parents)
}

// ============================================================================
// GAMECENTER (Parent Portal Gamification) Types
// ============================================================================

// Възрастова група на ученик (определя брой уроци за Level 1)
export type StudyAgeGroup = '5-6' | '7-8' | '9-12'

// Тип на токен транзакция
export type TokenTransactionType =
  | 'homework_completed' // Домашно завършено (+1)
  | 'homework_row_completed' // Ред домашно завършен (+1)
  | 'streak_bonus' // Бонус за серия (+2/+3/+5)
  | 'level_up_bonus' // Бонус за ниво (+10)
  | 'teacher_bonus' // Ръчен бонус от учител
  | 'reward_purchase' // Покупка от магазина (-)
  | 'admin_adjustment' // Корекция от админ (+/-)

// Токен транзакция - история на печелене/харчене
export interface TokenTransaction {
  id: string
  studentId: string
  studentName: string // Денормализирано
  type: TokenTransactionType
  amount: number // + за печелене, - за харчене
  balance: number // Баланс след транзакцията
  description: string // Човешко описание (напр. "Домашно: Упражнение 5")
  relatedHomeworkId?: string // ID на домашното (ако има)
  relatedShopItemId?: string // ID на артикула от магазина (ако има)
  verifiedBy?: string // Teacher ID (за homework verification)
  verifiedByName?: string // Teacher name (денормализирано)
  createdAt: Date | Timestamp
}

// Профил за игрите - разширение на Student
export interface StudentGameProfile {
  studentId: string
  // Token system
  tokens: number // Потвърдени токени (могат да се харчат)
  pendingTokens: number // Чакащи потвърждение от учител
  totalEarned: number // Общо спечелени (за статистика)
  totalSpent: number // Общо похарчени (за статистика)
  // Level system
  currentLevel: number // Текущо ниво (1, 2, 3...)
  lessonsCompleted: number // Завършени уроци в текущото ниво
  lessonsForNextLevel: number // Уроци нужни за следващо ниво
  // Streak system
  currentStreak: number // Текуща серия (дни)
  longestStreak: number // Най-дълга серия (за статистика)
  lastHomeworkDate?: Date | Timestamp // Последно домашно
  // Age group (determines lesson counts)
  studyAgeGroup: StudyAgeGroup
  // Flags
  isIndividual: boolean // Ученик без група (индивидуално обучение)
  // Timestamps
  createdAt: Date | Timestamp
  updatedAt: Date | Timestamp
}

// Ред от домашно (row-based система)
export interface HomeworkRow {
  id: string
  homeworkId: string // Parent homework ID
  studentId: string
  studentName: string // Денормализирано
  rowNumber: number // Номер на реда (1, 2, 3...)
  description: string // Описание на задачата
  isCompleted: boolean // Маркирано от родител
  completedAt?: Date | Timestamp // Кога е маркирано
  isVerified: boolean // Потвърдено от учител
  verifiedAt?: Date | Timestamp // Кога е потвърдено
  verifiedBy?: string // Teacher ID
  verifiedByName?: string // Teacher name (денормализирано)
  tokensAwarded: number // Токени дадени (обикновено 1)
  createdAt: Date | Timestamp
}

// Статус на домашно за верификация (Teacher view)
export type HomeworkVerificationStatus = 'pending' | 'verified' | 'rejected'

// ============================================================================
// VIDEO ACCESS SYSTEM - Видео достъп за ученици
// ============================================================================

/**
 * Video - Видео в системата (YouTube hosted)
 */
export interface Video {
  id: string
  title: string // Заглавие на видеото
  description: string // Описание
  youtubeId: string // YouTube video ID (напр. "dQw4w9WgXcQ")
  thumbnailUrl?: string // Thumbnail URL (auto-generated от YouTube ако не е зададен)
  duration: number // Продължителност в секунди
  order: number // Пореден номер (за сортиране)
  isActive: boolean // Дали е видимо за ученици с достъп
  createdBy: string
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

/**
 * VideoAccessProfile - Профил определящ достъп до видеа
 *
 * Типове достъп:
 * - 'all': Всички активни видеа
 * - 'range': От видео N до видео M (по order)
 * - 'custom': Конкретен списък от видеа
 * - 'progressive': Прогресивно отключване базирано на посетени уроци
 */
export interface VideoAccessProfile {
  id: string
  name: string // Име на профила (напр. "Начинаещи", "Напреднали")
  description?: string // Описание
  type: 'all' | 'range' | 'custom' | 'progressive'
  videoRange?: { from: number; to: number } // За type='range': диапазон по order
  videoIds?: string[] // За type='custom': конкретни video IDs
  // За type='progressive': прогресивно отключване базирано на уроци
  progressiveSettings?: {
    startingVideos: number // Колко видеа от старта (преди първия урок)
    lessonsPerUnlock: number // На колко урока се отключват нови видеа
    videosPerUnlock: number // Колко видеа се отключват на всяка стъпка
  }
  isDefault: boolean // Дали е default за нови ученици
  studentCount: number // Cached брой ученици с този профил
  createdBy: string
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

/**
 * VideoSettings - Глобални настройки за видео системата
 */
export interface VideoSettings {
  defaultProfileId?: string // Default профил за нови ученици
  updatedBy?: string
  updatedAt?: Date | Timestamp
}

// Form values
export type VideoFormValues = Omit<Video, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>
export type VideoAccessProfileFormValues = Omit<
  VideoAccessProfile,
  'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'studentCount'
>

// Артикул от магазина за награди
export interface ShopItem {
  id: string
  name: string // Име на наградата
  description: string // Описание
  imageUrl?: string // Снимка
  price: number // Цена в токени
  category: 'physical' | 'digital' | 'experience' // Тип награда
  stock?: number // Наличност (undefined = неограничена)
  isActive: boolean // Активен в магазина
  sortOrder: number // Подредба в магазина
  createdAt: Date | Timestamp
  updatedAt?: Date | Timestamp
}

// Настройки за игрите (per-school)
export interface GameSettings {
  id: string // Usually 'default'
  // Token rewards
  tokensPerHomeworkRow: number // Default: 1
  streakBonus2Days: number // Default: 2
  streakBonus4Days: number // Default: 3
  streakBonusPerfectWeek: number // Default: 5
  levelUpBonus: number // Default: 10
  // Level system per age group (lessons for Level 1)
  lessonsLevel1_5to6: number // Default: 26
  lessonsLevel1_7to8: number // Default: 16
  lessonsLevel1_9to12: number // Default: 10
  lessonsLevel2Plus: number // Default: 15 (for all age groups)
  // Leaderboard settings
  leaderboardEnabled: boolean
  leaderboardShowTokens: boolean
  leaderboardShowLevel: boolean
  // Shop settings
  shopEnabled: boolean
  // Timestamps
  updatedBy: string
  updatedAt: Date | Timestamp
}

// Запис от класацията
export interface LeaderboardEntry {
  rank: number
  studentId: string
  studentName: string
  studentAvatar?: string // URL or initials
  tokens: number // Current balance (can go down when spent)
  totalEarned: number // Lifetime earned (never decreases) - used for ranking
  level: number
  streak: number
  // For UI display
  isCurrentUser?: boolean // Highlight if viewing their own child
  isReadyForExam?: boolean // Shows "ГОТОВ ЗА ИЗПИТ" badge when lessonsCompleted >= lessonsForNextLevel
}

// Pending homework for teacher verification
export interface PendingHomeworkVerification {
  homeworkRowId: string
  homeworkId: string
  studentId: string
  studentName: string
  groupId?: string
  groupName?: string
  rowDescription: string
  completedAt: Date | Timestamp
  // For batch operations
  isSelected?: boolean
}

// Today's lesson for GameCenter dashboard
export interface TodaysLesson {
  type: 'group' | 'individual'
  id: string // Group ID or Student ID
  name: string // Group name or Student name
  time: string // Start time (e.g., "17:00")
  endTime?: string // End time (e.g., "18:00")
  location?: string // Lesson location
  studentCount: number // Number of students (1 for individual)
  lessonRange?: string // "12-14" for groups (min-max current lesson)
  currentLesson?: number // For individuals - their current lesson
  teacherId?: string // Teacher assigned to this lesson
  teacherName?: string // Teacher name (denormalized)
  status?: 'scheduled' | 'in_progress' | 'completed' // Lesson status for today
}

// ============================================================================
// LESSON TRACKING - Per-student lesson history
// ============================================================================

/**
 * Тип на урока - определя дали прогресът се увеличава
 *
 * - 'new': Нов материал - +1 урок
 * - 'repeat': Повторение - без промяна
 * - 'skipped': Прескочен урок - +1 урок (с причина)
 * - 'absent': Отсъстващ - без промяна
 */
export type LessonType = 'new' | 'repeat' | 'skipped' | 'absent'

/**
 * Запис на проведен урок - съхранява се в students/{id}/lessons subcollection
 *
 * @description Всеки урок се записва в историята на ученика.
 * Само уроци с тип 'new' или 'skipped' увеличават lessonsCompleted.
 */
export interface LessonRecord {
  id: string
  studentId: string
  studentName: string // Денормализирано
  date: Date | Timestamp
  // Lesson details
  lessonType: LessonType // Тип на урока
  lessonNumber: number // Номер на урока в текущото ниво (1-26 или 1-15)
  levelAtTime: number // Нивото по време на урока
  // Group info (if group lesson)
  groupId?: string
  groupName?: string
  // Homework assigned
  homeworkAssigned?: number // Брой редове (0 ако няма)
  // Teacher info
  teacherId: string
  teacherName: string // Денормализирано
  // Optional notes
  notes?: string // Причина за прескачане и т.н.
  // Timestamps
  createdAt: Date | Timestamp
}

// Form values for GameCenter
export type TokenTransactionFormValues = Omit<TokenTransaction, 'id' | 'createdAt' | 'balance'>
export type ShopItemFormValues = Omit<ShopItem, 'id' | 'createdAt' | 'updatedAt'>
export type GameSettingsFormValues = Omit<GameSettings, 'id' | 'updatedAt' | 'updatedBy'>

// Form values for creating/editing
// studentCode is auto-generated, so it's optional in the form
export type StudentFormValues = Omit<
  Student,
  'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'studentCode'
> & {
  studentCode?: string // Optional - auto-generated if not provided
}
export type ParentFormValues = Omit<
  Parent,
  'id' | 'createdAt' | 'updatedAt' | 'studentIds' | 'createdBy'
>
export type StudentPaymentFormValues = Omit<StudentPayment, 'id' | 'createdAt' | 'createdBy'>
export type ExpenseFormValues = Omit<Expense, 'id' | 'createdAt' | 'createdBy'>
export type ClassEventFormValues = Omit<ClassEvent, 'id' | 'createdAt' | 'createdBy'>
export type DiscountFormValues = Omit<Discount, 'id' | 'createdAt' | 'createdBy'>
export type HomeworkFormValues = Omit<Homework, 'id' | 'createdAt' | 'createdBy' | 'updatedAt'>
export type InventoryFormValues = Omit<
  InventoryItem,
  'id' | 'createdAt' | 'updatedAt' | 'createdBy'
>
export type StockTransactionFormValues = Omit<
  StockTransaction,
  'id' | 'createdAt' | 'createdBy' | 'inventoryItemName'
>
export type InvoiceFormValues = Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>
export type UserFormValues = Omit<UserProfile, 'id' | 'createdAt' | 'lastLogin'>

// GDPR Deletion Request (чл.17 Right to Erasure)
export interface DeletionRequest {
  id: string
  parentId: string
  parentName: string
  parentEmail: string
  studentId: string
  studentName: string
  requestedAt: Date | Timestamp
  status: 'pending' | 'approved' | 'rejected' | 'completed'
  processedAt?: Date | Timestamp
  processedBy?: string
  rejectionReason?: string
}

export interface GdprDeleteResult {
  success: boolean
  studentId: string
  summary: Record<string, number>
  errors: string[]
}

// GDPR Consent (чл.7 — доказуемост на съгласие)
export type ConsentPurpose = 'enrollment' | 'payments' | 'communication' | 'gamification'
export type ConsentAction = 'grant' | 'withdraw'

export interface ConsentLog {
  id: string
  parentId: string
  studentId: string
  action: ConsentAction
  purposes: ConsentPurpose[]
  policyVersion: string
  method: 'digital'
  createdAt: Date | Timestamp
}
