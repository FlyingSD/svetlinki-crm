# Карта на приложението - Светлинки CRM

> Пълна справка за структурата на приложението

---

## Свързани документи

| Документ                          | Съдържание                              |
| --------------------------------- | --------------------------------------- |
| [DEV_GUIDE.md](DEV_GUIDE.md)      | Tech stack, patterns, тестване, команди |
| [USER_GUIDE.md](USER_GUIDE.md)    | Ръководство за крайни потребители       |
| [CLAUDE.md](../.claude/CLAUDE.md) | Инструкции за AI асистента              |

---

## Бърза справка

```
src/
├── pages/           # 29 страници (routes)
├── components/      # UI компоненти
│   ├── modals/      # 29 модални прозорци
│   ├── admin/       # Административни панели
│   └── parent/      # Parent Portal UI
├── hooks/           # 52 custom hooks
├── contexts/        # React contexts
├── stores/          # Zustand stores
├── constants/       # Константи и конфигурация
├── utils/           # Utility функции
├── types/           # TypeScript типове
├── styles/          # Глобални стилове
├── plugins/         # Vite plugins
└── lib/             # Firebase, collections
```

---

## Навигация по роли

### Admin & Teacher - Sidebar меню

```
├─ Начало         /dashboard
├─ Ученици        /students
├─ Групи          /groups
├─ Домашни        /homework
├─ Родители       /parents
├─ Плащания       /payments
├─ Разходи        /expenses
├─ Инвентар       /inventory
├─ Присъствия     /attendance
├─ Събития        /events
├─ GameCenter     /game-center
├─ Отстъпки       /discounts
├─ Етикети        /labels          (Admin only)
├─ Отчети         /reports
└─ Грешки         /errors

(Admin only)
├─ Настройки      /administrative-settings
├─ Архив          /archive
└─ Seed Data      /seed-data
```

### Parent Portal - Bottom навигация

```
├─ Home           Начална страница с дете
├─ History        Плащания и токени (sheet)
├─ FAB            QR код, Видео уроци
├─ Chat           Бележки от учители (sheet)
└─ Profile        Настройки (sheet)
```

---

## Страници

> Всички страници са в `src/pages/`

### Landing & Автентикация

| Страница           | Файл                     | Route            | Описание                  |
| ------------------ | ------------------------ | ---------------- | ------------------------- |
| LandingPage        | `LandingPage.tsx`        | /                | Landing страница          |
| AdminLoginPage     | `AdminLoginPage.tsx`     | /sys             | Форма за админ            |
| TeacherLoginPage   | `TeacherLoginPage.tsx`   | /login/teacher   | Форма за учител           |
| ParentLoginPage    | `ParentLoginPage.tsx`    | /login/parent    | Форма за родител          |
| ParentRegisterPage | `ParentRegisterPage.tsx` | /register/parent | Самостоятелна регистрация |
| ForgotPasswordPage | `ForgotPasswordPage.tsx` | /forgot-password | Възстановяване на парола  |
| ResetPasswordPage  | `ResetPasswordPage.tsx`  | /reset-password  | Нова парола чрез линк     |

### Основни (Admin/Teacher)

| Страница       | Файл                 | Route        | Описание                               |
| -------------- | -------------------- | ------------ | -------------------------------------- |
| DashboardPage  | `DashboardPage.tsx`  | /dashboard   | Календар, задачи, статистики           |
| StudentsPage   | `StudentsPage.tsx`   | /students    | CRUD ученици, QR кодове, import/export |
| GroupsPage     | `GroupsPage.tsx`     | /groups      | Управление на групи и график           |
| PaymentsPage   | `PaymentsPage.tsx`   | /payments    | Плащания, филтри, bulk операции        |
| ParentsPage    | `ParentsPage.tsx`    | /parents     | Родители и връзки с деца               |
| HomeworkPage   | `HomeworkPage.tsx`   | /homework    | Домашни задания                        |
| EventsPage     | `EventsPage.tsx`     | /events      | Календар със събития                   |
| AttendancePage | `AttendancePage.tsx` | /attendance  | Присъствие (архив от GameCenter)       |
| GameCenterPage | `GameCenterPage.tsx` | /game-center | Токени, уроци, верификация             |
| DiscountsPage  | `DiscountsPage.tsx`  | /discounts   | Отстъпки на ученици                    |
| ExpensesPage   | `ExpensesPage.tsx`   | /expenses    | Разходи                                |
| InventoryPage  | `InventoryPage.tsx`  | /inventory   | Склад и наличности                     |
| ReportsPage    | `ReportsPage.tsx`    | /reports     | Финансови отчети                       |

### Административни (Admin only)

| Страница                   | Файл                             | Route                    | Описание           |
| -------------------------- | -------------------------------- | ------------------------ | ------------------ |
| AdministrativeSettingsPage | `AdministrativeSettingsPage.tsx` | /administrative-settings | Панел с табове     |
| ArchivePage                | `ArchivePage.tsx`                | /archive                 | Изтрити ученици    |
| LabelsManagementPage       | `LabelsManagementPage.tsx`       | /labels                  | Управление етикети |
| ErrorDashboardPage         | `ErrorDashboardPage.tsx`         | /errors                  | Грешки в данните   |
| SeedDataPage               | `SeedDataPage.tsx`               | /seed-data               | Seed данни за тест |
| NotificationTestPage       | `NotificationTestPage.tsx`       | /test-notifications      | Тест на известия   |

### Parent Portal

| Страница        | Файл                  | Route          | Описание              |
| --------------- | --------------------- | -------------- | --------------------- |
| ParentHomePage  | `ParentHomePage.tsx`  | /parent        | Прогрес на дете       |
| ParentVideoPage | `ParentVideoPage.tsx` | /parent/videos | Видео уроци           |
| LinkStudentPage | `LinkStudentPage.tsx` | /link-student  | Свързване чрез QR код |

---

## Допълнителни модали

### Admin & System

| Модал                 | Файл                        | Какво прави                |
| --------------------- | --------------------------- | -------------------------- |
| InvoiceModal          | `InvoiceModal.tsx`          | Създаване/редакция фактура |
| PaymentPlanModal      | `PaymentPlanModal.tsx`      | Планове за плащане         |
| StockTransactionModal | `StockTransactionModal.tsx` | Складови транзакции        |
| ManualEmailModal      | `ManualEmailModal.tsx`      | Ръчно изпращане на имейл   |
| VideoModal            | `VideoModal.tsx`            | Управление на видео        |
| VideoProfileModal     | `VideoProfileModal.tsx`     | Видео профил на ученик     |
| SystemConfigModal     | `SystemConfigModal.tsx`     | Системна конфигурация      |
| UpdateModal           | `UpdateModal.tsx`           | Обновяване на приложение   |

---

## Модали

> Модалите са в `src/components/modals/`
> За шаблон виж [DEV_GUIDE.md - Модал шаблон](DEV_GUIDE.md#модал-шаблон)

### Основни CRUD

| Модал          | Файл                 | Използва се в |
| -------------- | -------------------- | ------------- |
| StudentModal   | `StudentModal.tsx`   | StudentsPage  |
| PaymentModal   | `PaymentModal.tsx`   | PaymentsPage  |
| GroupModal     | `GroupModal.tsx`     | GroupsPage    |
| ParentModal    | `ParentModal.tsx`    | ParentsPage   |
| HomeworkModal  | `HomeworkModal.tsx`  | HomeworkPage  |
| EventModal     | `EventModal.tsx`     | EventsPage    |
| DiscountModal  | `DiscountModal.tsx`  | DiscountsPage |
| ExpenseModal   | `ExpenseModal.tsx`   | ExpensesPage  |
| InventoryModal | `InventoryModal.tsx` | InventoryPage |

### GameCenter

| Модал               | Файл                      | Какво прави                            |
| ------------------- | ------------------------- | -------------------------------------- |
| LessonModal         | `LessonModal.tsx`         | Отбележи урок (нов/повторен/прескочен) |
| VerificationModal   | `VerificationModal.tsx`   | Верифицирай домашно, дай токени        |
| GameSettingsModal   | `GameSettingsModal.tsx`   | Настройки на играта                    |
| LessonTokensModal   | `LessonTokensModal.tsx`   | Награди токени на група                |
| AssignHomeworkModal | `AssignHomeworkModal.tsx` | Задаване на домашно                    |
| EditProgressModal   | `EditProgressModal.tsx`   | Редактиране на прогрес                 |

### Bulk операции

| Модал                  | Файл                         | Какво прави                        |
| ---------------------- | ---------------------------- | ---------------------------------- |
| BulkPaymentModal       | `BulkPaymentModal.tsx`       | Масово плащане                     |
| CSVImportModal         | `CSVImportModal.tsx`         | Import от CSV                      |
| BulkAssignProfileModal | `BulkAssignProfileModal.tsx` | Масово присвояване на видео профил |

### Профили

| Модал               | Файл                      | Какво прави        |
| ------------------- | ------------------------- | ------------------ |
| StudentProfileModal | `StudentProfileModal.tsx` | Преглед на ученик  |
| LessonProfileModal  | `LessonProfileModal.tsx`  | Детайли за урок    |
| EventProfileModal   | `EventProfileModal.tsx`   | Детайли за събитие |

---

## Admin Settings табове

| Таб                | Описание                      |
| ------------------ | ----------------------------- |
| Users              | Потребители - създаване, роли |
| General Settings   | Информация за училището       |
| Permissions        | Права на учители и родители   |
| System Config      | Падащи менюта, типове         |
| Financial Settings | Валути, ДДС, фактури          |
| Financial Reports  | Графики и анализи             |
| Notifications      | Шаблони за известия           |
| Video Settings     | Управление на видеа           |
| Export             | Backup и възстановяване       |
| Audit Log          | Дневник на действия           |
| System Health      | Статус на системата           |
| Data Explorer      | Преглед на бази данни         |

---

## Parent Portal структура

### Header

- **Ляво**: Избор на дете (ако има повече от 1)
- **Дясно**: Известия (звънче), Настройки

### Bottom Nav

- **Home**: Начална страница
- **History**: Sheet с плащания и токени
- **FAB**: QR код, Видео уроци
- **Chat**: Бележки от учители
- **Profile**: Настройки и logout

### Sheets (Bottom modals)

- **NotificationsSheet**: Известия с auto-mark read (1.5s)
- **HistorySheet**: Плащания по месеци + Токен транзакции
- **NotesSheet**: Съобщения от учители
- **ParentSettingsSheet**: Настройки

---

## Hooks

> Всички hooks са в `src/hooks/`
> За patterns виж [DEV_GUIDE.md - Data Fetching](DEV_GUIDE.md#data-fetching-tanstack-query)

### Data Hooks (TanStack Query)

| Hook         | Файл              | Какво прави      |
| ------------ | ----------------- | ---------------- |
| useStudents  | `useStudents.ts`  | CRUD за ученици  |
| usePayments  | `usePayments.ts`  | CRUD за плащания |
| useGroups    | `useGroups.ts`    | CRUD за групи    |
| useParents   | `useParents.ts`   | CRUD за родители |
| useEvents    | `useEvents.ts`    | CRUD за събития  |
| useDiscounts | `useDiscounts.ts` | CRUD за отстъпки |
| useExpenses  | `useExpenses.ts`  | CRUD за разходи  |
| useInventory | `useInventory.ts` | CRUD за инвентар |

### GameCenter

| Hook                 | Файл                      | Какво прави         |
| -------------------- | ------------------------- | ------------------- |
| useTokenTransactions | `useTokenTransactions.ts` | Токен история       |
| useGameSettings      | `useGameSettings.ts`      | Настройки на играта |
| useGameCenter        | `useGameCenter.ts`        | GameCenter логика   |

### Допълнителни Data Hooks

| Hook            | Файл                 | Какво прави             |
| --------------- | -------------------- | ----------------------- |
| useHomework     | `useHomework.ts`     | CRUD за домашни         |
| useAttendance   | `useAttendance.ts`   | CRUD за присъствия      |
| useInvoices     | `useInvoices.ts`     | CRUD за фактури         |
| useLabels       | `useLabels.ts`       | CRUD за етикети         |
| usePaymentPlans | `usePaymentPlans.ts` | Планове за плащане      |
| usePaymentItems | `usePaymentItems.ts` | Артикули за плащане     |
| usePaymentStats | `usePaymentStats.ts` | Статистики плащания     |
| useTemplates    | `useTemplates.ts`    | Шаблони за известия     |
| useVideoSystem  | `useVideoSystem.ts`  | Видео система           |
| useBackup       | `useBackup.ts`       | Backup и възстановяване |

### Auth & Permissions

| Hook                  | Файл                       | Какво прави                   |
| --------------------- | -------------------------- | ----------------------------- |
| useAuth               | `useAuth.ts`               | Автентикация, user data, роли |
| useOwnership          | `useOwnership.ts`          | Проверка на ownership         |
| useFeaturePermissions | `useFeaturePermissions.ts` | Feature-based permissions     |
| useViewAs             | `useViewAs.ts`             | Преглед като друга роля       |
| useFCM                | `useFCM.ts`                | Firebase Cloud Messaging      |

### UI & Utils

| Hook                       | Файл                            | Какво прави            |
| -------------------------- | ------------------------------- | ---------------------- |
| useCurrencyFormatter       | `useCurrencyFormatter.ts`       | BGN/EUR форматиране    |
| useNotificationCenter      | `useNotificationCenter.ts`      | Известия (parent)      |
| useDenormalizedSync        | `useDenormalizedSync.ts`        | Синхронизация на данни |
| useClickOutside            | `useClickOutside.ts`            | Click outside handler  |
| useDebounce                | `useDebounce.ts`                | Debounce стойности     |
| useMediaQuery              | `useMediaQuery.ts`              | Media query hook       |
| useOnlineStatus            | `useOnlineStatus.ts`            | Online/offline статус  |
| usePagination              | `usePagination.ts`              | Пагинация              |
| usePullToRefresh           | `usePullToRefresh.ts`           | Pull-to-refresh        |
| useSwipe                   | `useSwipe.ts`                   | Swipe gesture          |
| useHomeworkRows            | `useHomeworkRows.ts`            | Редове домашни         |
| useCalendarEvents          | `useCalendarEvents.ts`          | Календарни събития     |
| useNotificationPreferences | `useNotificationPreferences.ts` | Настройки известия     |
| useStudentGameProfile      | `useStudentGameProfile.ts`      | Игрови профил          |
| useStudentMutations        | `useStudentMutations.ts`        | Мутации за ученици     |
| useStudentQueries          | `useStudentQueries.ts`          | Заявки за ученици      |
| useModalAccessibility      | `useModalAccessibility.ts`      | Достъпност на модали   |

---

## Firestore колекции

> Константи: `src/lib/collections.ts`
> За query patterns виж [DEV_GUIDE.md - Firebase Queries](DEV_GUIDE.md#firebase-queries)

### Основни данни

| Колекция    | Константа               | Описание         |
| ----------- | ----------------------- | ---------------- |
| `students`  | `COLLECTIONS.STUDENTS`  | Ученици          |
| `users`     | `COLLECTIONS.USERS`     | Auth потребители |
| `parents`   | `COLLECTIONS.PARENTS`   | Родители         |
| `groups`    | `COLLECTIONS.GROUPS`    | Групи            |
| `payments`  | `COLLECTIONS.PAYMENTS`  | Плащания         |
| `expenses`  | `COLLECTIONS.EXPENSES`  | Разходи          |
| `invoices`  | `COLLECTIONS.INVOICES`  | Фактури          |
| `discounts` | `COLLECTIONS.DISCOUNTS` | Отстъпки         |
| `inventory` | `COLLECTIONS.INVENTORY` | Инвентар         |

### Учебен процес

| Колекция          | Константа                      | Описание        |
| ----------------- | ------------------------------ | --------------- |
| `events`          | `COLLECTIONS.EVENTS`           | Събития         |
| `homework`        | `COLLECTIONS.HOMEWORK`         | Домашни         |
| `attendance`      | `COLLECTIONS.ATTENDANCE`       | Присъствия      |
| `grades`          | `COLLECTIONS.GRADES`           | Оценки          |
| `lessonOverrides` | `COLLECTIONS.LESSON_OVERRIDES` | Промени в уроци |

### GameCenter

| Колекция            | Константа                        | Описание      |
| ------------------- | -------------------------------- | ------------- |
| `tokenTransactions` | `COLLECTIONS.TOKEN_TRANSACTIONS` | Токен история |
| `gameSettings`      | `COLLECTIONS.GAME_SETTINGS`      | Настройки     |
| `videos`            | `COLLECTIONS.VIDEOS`             | Видео уроци   |
| `videoProfiles`     | `COLLECTIONS.VIDEO_PROFILES`     | Видео профили |

### Плащания (разширени)

| Колекция            | Константа                        | Описание            |
| ------------------- | -------------------------------- | ------------------- |
| `paymentItems`      | `COLLECTIONS.PAYMENT_ITEMS`      | Артикули            |
| `paymentPlans`      | `COLLECTIONS.PAYMENT_PLANS`      | Планове за плащане  |
| `stockTransactions` | `COLLECTIONS.STOCK_TRANSACTIONS` | Складови транзакции |

### Система

| Колекция                   | Константа                                | Описание              |
| -------------------------- | ---------------------------------------- | --------------------- |
| `settings`                 | `COLLECTIONS.SETTINGS`                   | Настройки             |
| `systemConfig`             | `COLLECTIONS.SYSTEM_CONFIG`              | Системна конфиг       |
| `activityLog`              | `COLLECTIONS.ACTIVITY_LOG`               | Audit log             |
| `errorLog`                 | `COLLECTIONS.ERROR_LOG`                  | Грешки                |
| `labels`                   | `COLLECTIONS.LABELS`                     | Етикети               |
| `notifications`            | `COLLECTIONS.NOTIFICATIONS`              | Известия              |
| `mail`                     | `COLLECTIONS.MAIL`                       | Email опашка          |
| `googleCalendarTokens`     | `COLLECTIONS.GOOGLE_CALENDAR_TOKENS`     | Google Calendar OAuth |
| `scheduledReminders`       | `COLLECTIONS.SCHEDULED_REMINDERS`        | Планирани напомняния  |
| `userNotificationSettings` | `COLLECTIONS.USER_NOTIFICATION_SETTINGS` | Настройки за известия |
