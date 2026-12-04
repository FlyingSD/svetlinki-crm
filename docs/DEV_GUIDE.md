# Ръководство за разработчици - Светлинки CRM

> Всичко необходимо за работа по кодовата база

---

## Свързани документи

| Документ                          | Съдържание                        |
| --------------------------------- | --------------------------------- |
| [APP_MAP.md](APP_MAP.md)          | Страници, модали, hooks, колекции |
| [USER_GUIDE.md](USER_GUIDE.md)    | Ръководство за крайни потребители |
| [CLAUDE.md](../.claude/CLAUDE.md) | Инструкции за AI асистента        |

---

## Tech Stack - Детайлен преглед

### Build система

| Инструмент       | Версия                       | Описание                        |
| ---------------- | ---------------------------- | ------------------------------- |
| **Vite**         | 5.0.8                        | Build tool & dev сървър         |
| **SWC**          | via @vitejs/plugin-react-swc | Бърза компилация (вместо Babel) |
| **TypeScript**   | 5.9.3                        | Статична типизация              |
| **PostCSS**      | 8.4.32                       | CSS процесор                    |
| **Autoprefixer** | 10.4.16                      | CSS vendor prefixes             |

### Frontend

| Библиотека           | Версия | Описание            |
| -------------------- | ------ | ------------------- |
| **React**            | 18.2.0 | UI framework        |
| **React DOM**        | 18.2.0 | DOM rendering       |
| **React Router DOM** | 6.30.3 | Client-side routing |
| **TypeScript**       | 5.9.3  | Type safety         |

### State Management

| Библиотека         | Версия | Използва се за                  |
| ------------------ | ------ | ------------------------------- |
| **TanStack Query** | 5.13.4 | Server state (Firestore данни)  |
| **Zustand**        | 4.4.7  | Client state (UI state, modals) |

### Backend (Firebase)

| Услуга           | Версия | Описание           |
| ---------------- | ------ | ------------------ |
| **Firebase SDK** | 12.7.0 | Основен SDK        |
| - Firestore      |        | NoSQL база данни   |
| - Auth           |        | Автентикация       |
| - Storage        |        | Файлово съхранение |
| - Functions      |        | Serverless функции |
| - Messaging      |        | Push notifications |

### Styling

| Инструмент         | Версия   | Описание               |
| ------------------ | -------- | ---------------------- |
| **TailwindCSS**    | 3.3.6    | Utility-first CSS      |
| **clsx**           | 2.1.1    | Conditional classes    |
| **tailwind-merge** | 3.4.0    | Merge Tailwind classes |
| **Framer Motion**  | 12.23.26 | Анимации               |

### UI компоненти

| Библиотека             | Версия  | Описание                  |
| ---------------------- | ------- | ------------------------- |
| **Lucide React**       | 0.294.0 | Икони                     |
| **React Hot Toast**    | 2.4.1   | Toast нотификации         |
| **React Big Calendar** | 1.8.5   | Календар                  |
| **Chart.js**           | 4.5.1   | Графики                   |
| **react-chartjs-2**    | 5.3.1   | React wrapper за Chart.js |

### Тестване

| Инструмент                      | Версия  | Тип тестове                 |
| ------------------------------- | ------- | --------------------------- |
| **Vitest**                      | 4.0.8   | Unit & Integration          |
| **@testing-library/react**      | 16.3.0  | Component testing           |
| **@testing-library/user-event** | 14.6.1  | User interaction simulation |
| **Playwright**                  | 1.56.1  | E2E тестове                 |
| **MSW**                         | 2.12.1  | API mocking                 |
| **happy-dom**                   | 20.0.10 | DOM environment за тестове  |

### Utilities

| Библиотека     | Версия | Описание          |
| -------------- | ------ | ----------------- |
| **date-fns**   | 3.0.6  | Работа с дати     |
| **ExcelJS**    | 4.4.0  | Excel export      |
| **jsPDF**      | 4.1.0  | PDF генериране    |
| **PapaParse**  | 5.5.3  | CSV parsing       |
| **QRCode**     | 1.5.4  | QR код генериране |
| **qr-scanner** | 1.4.2  | QR код сканиране  |

### Code Quality

| Инструмент      | Версия   | Описание            |
| --------------- | -------- | ------------------- |
| **ESLint**      | 8.55.0   | Linting             |
| **Prettier**    | (config) | Code formatting     |
| **Husky**       | (latest) | Git hooks           |
| **lint-staged** | 16.2.7   | Pre-commit linting  |
| **Knip**        | 5.77.1   | Dead code detection |

---

## TypeScript конфигурация

```json
{
  "target": "ES2020",
  "module": "ESNext",
  "moduleResolution": "bundler",
  "jsx": "react-jsx",
  "strict": true,
  "paths": { "@/*": ["./src/*"] }
}
```

**Важни настройки:**

- `strict: true` - Пълна типова проверка
- `@/*` alias - Import от `@/hooks/useStudents`
- `noEmit: true` - Само проверка, Vite компилира

---

## Vite конфигурация

```typescript
// vite.config.ts
import react from '@vitejs/plugin-react-swc'  // SWC за бърза компилация

export default defineConfig({
  plugins: [
    react(),                // SWC-базиран React plugin
    removeConsole(),        // Премахва console.* в production
  ],
  build: {
    manualChunks: {
      'vendor-react': ['react', 'react-dom', 'react-router-dom'],
      'vendor-firebase': ['firebase/app', 'firebase/auth', ...],
      'vendor-charts': ['chart.js', 'react-chartjs-2'],  // Lazy loaded
      // ... други chunks за code splitting
    }
  }
})
```

**Code Splitting:**

- Core библиотеки се зареждат веднага
- Charts, Calendar, PDF, Excel са lazy loaded

---

## Инсталация и стартиране

```bash
# Клониране
git clone <repo-url>
cd crm-ui-redesign

# Инсталиране на зависимости
npm install

# Стартиране на dev сървър
npm run dev

# Build за продукция
npm run build
```

### Необходими файлове

- `.env` - Firebase конфигурация (вземи от екипа)
- `.firebaserc` - Firebase проект ID

---

## Файлова структура

```
src/
├── components/          # React компоненти
│   ├── admin/          # Административни компоненти
│   ├── parent/         # Parent Portal компоненти
│   ├── modals/         # Модални прозорци
│   └── ui/             # Reusable UI компоненти
├── hooks/              # Custom React hooks
├── pages/              # Страници (routes)
├── types/              # TypeScript типове
├── utils/              # Utility функции
├── lib/                # Firebase и конфигурации
│   ├── firebase.ts     # Firebase инициализация
│   └── collections.ts  # Firestore колекции
└── stores/             # Zustand stores

functions/              # Firebase Cloud Functions
docs/                   # Документация
.claude/                # Claude AI конфигурация
```

---

## Критични правила

### 1. Език в UI

**ВСИЧКО на български:**

```tsx
// ✅ Правилно
<button>Добави ученик</button>
<label>Име на ученика</label>
toast.success('Успешно запазено!')

// ❌ Грешно
<button>Add student</button>
<label>Student name</label>
toast.success('Saved successfully!')
```

### 2. Не изтривай код

- Не премахвай "неизползвани" функции
- Не правиш "cleanup" без разрешение
- Винаги питай преди да изтриеш

### 3. Следвай съществуващите patterns

Прочети съществуващия код преди да пишеш нов. Следвай стила и структурата.

---

## Patterns и конвенции

### Import ред

```typescript
// 1. React
import { useState, useEffect } from 'react'

// 2. Lucide icons
import { Plus, Trash2, Edit } from 'lucide-react'

// 3. Custom hooks
import { useStudents } from '@/hooks/useStudents'

// 4. Types (with type keyword)
import type { Student } from '@/types'

// 5. Utils
import { formatCurrency } from '@/utils/formatters'

// 6. External libs
import { toast } from 'react-hot-toast'
```

### Component структура

```tsx
export default function ComponentName() {
  // 1. useState hooks
  const [isOpen, setIsOpen] = useState(false)

  // 2. Custom hooks
  const { students, isLoading } = useStudents()
  const { user } = useAuth()

  // 3. useEffect hooks
  useEffect(() => {
    // side effects
  }, [])

  // 4. Handler functions
  const handleSubmit = () => {
    /* ... */
  }

  // 5. Return JSX
  return <div>...</div>
}
```

### Data Fetching (TanStack Query)

```typescript
// Четене
const { students, isLoading } = useStudents()

// Мутация
const { mutateAsync } = useAddStudent()

// Invalidate cache след мутация
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
}
```

### Firebase Queries

```typescript
import { COLLECTIONS } from '@/lib/collections'

// ВИНАГИ използвай COLLECTIONS константата
const ref = collection(db, COLLECTIONS.STUDENTS)

// Batch за 10+ items (Firestore limit)
const chunks = chunk(ids, 10)
const promises = chunks.map((chunk) =>
  getDocs(query(collection(db, COLLECTIONS.STUDENTS), where(documentId(), 'in', chunk)))
)
```

### Timestamps

```typescript
import { serverTimestamp, Timestamp } from 'firebase/firestore'

// При запис - използвай serverTimestamp()
await addDoc(collection(db, COLLECTIONS.PAYMENTS), {
  amount: 100,
  createdAt: serverTimestamp(),
})

// При четене - конвертирай в Date
const date = payment.createdAt.toDate()
```

### Soft Delete (за ученици)

```typescript
// Изтриване (soft)
await updateDoc(studentRef, {
  isDeleted: true,
  deletedAt: serverTimestamp(),
  deletedBy: user.uid,
  deletedByName: user.displayName,
})

// Query за активни ученици
const q = query(collection(db, COLLECTIONS.STUDENTS), where('isDeleted', '!=', true))
```

### Валута (BGN/EUR)

```typescript
import { formatCurrency, bgnToEur, eurToBgn } from '@/utils/formatters'

const price = formatCurrency(100) // "100.00 лв"
const eur = bgnToEur(196) // 100 EUR

// В компоненти
const { format, toEur, toBgn, showBothCurrencies } = useCurrencyFormatter()
```

### Security Validation

```typescript
import { validateDocumentOwnership, validateDocumentGroupAccess } from '@/utils/security'

// ПРЕДИ delete/update - провери достъп
await validateDocumentOwnership(docRef, user)
await validateDocumentGroupAccess(docRef, user)
```

---

## Роли и права

| Роля      | Достъп                            |
| --------- | --------------------------------- |
| `admin`   | Пълен достъп до всичко            |
| `teacher` | Само зададените групи             |
| `parent`  | Само собствените деца (read-only) |

### Route Protection

```tsx
<ProtectedRoute allowedRoles={['admin', 'teacher']}>
  <AdminPage />
</ProtectedRoute>
```

### Проверка на права

```typescript
const { user, userData, isAdmin, isTeacher, isParent } = useAuth()

import { hasPermission } from '@/utils/permissions'
if (hasPermission(user.role, 'delete_students')) {
  // Разреши действието
}
```

### Role-Based Queries

```typescript
// Admin: вижда всички
const q = collection(db, COLLECTIONS.STUDENTS)

// Teacher: само зададените групи
const q = query(
  collection(db, COLLECTIONS.STUDENTS),
  where('groups', 'array-contains-any', userData.assignedGroups)
)

// Parent: само собствените деца
const q = query(
  collection(db, COLLECTIONS.STUDENTS),
  where(documentId(), 'in', userData.studentIds)
)
```

---

## Модал шаблон

```tsx
<div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
  <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90dvh] overflow-hidden">
    {/* Header */}
    <div className="bg-gradient-to-r from-emerald-500 to-green-500 px-6 py-5 flex items-center justify-between">
      <h2 className="text-xl font-bold text-white">Заглавие</h2>
      <button onClick={onClose}>
        <X className="w-6 h-6 text-white" />
      </button>
    </div>

    {/* Form */}
    <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
      {/* Inputs */}
    </form>

    {/* Footer */}
    <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex gap-3">
      <button type="button" className="btn btn-secondary">
        Отказ
      </button>
      <button type="submit" className="btn btn-primary">
        Запази
      </button>
    </div>
  </div>
</div>
```

---

## Тестване - Пълен преглед

### Налични npm скриптове

```bash
# Vitest (Unit & Integration)
npm run test              # Watch mode
npm run test:run          # Еднократно изпълнение
npm run test:ui           # Vitest UI (визуален интерфейс)
npm run test:coverage     # С code coverage
npm run test:unit         # Само unit тестове
npm run test:integration  # Само integration тестове

# Playwright (E2E)
npm run test:e2e          # Headless E2E тестове
npm run test:e2e:ui       # Playwright UI mode
npm run test:e2e:headed   # С видим браузър
npm run test:e2e:debug    # Debug mode
npm run test:e2e:report   # Отвори последния report

# Firebase Rules
npm run test:rules        # Тест на Firestore security rules

# All-in-one
npm run test:all          # Unit + E2E + Rules
npm run test:ci           # CI pipeline (lint + types + unit + e2e)
```

### Vitest (основен - използвай това)

Тествай бизнес логика, не UI клик:

```typescript
// Пример: тест за отстъпка
it('applies 50% discount correctly', () => {
  const result = calculateDiscount(160, 50)
  expect(result).toBe(80)
})
```

**Какво да тестваш:**

- Калкулации (отстъпки, валути)
- Form validation
- Firebase query логика (с mocks)
- Утилити функции
- Hooks поведение

**Локация:** До компонента (`ComponentName.test.tsx`)

**Конфигурация:** `vitest.config.ts`

- DOM environment: `jsdom`
- Setup file: `src/test/setup.ts`

### Playwright (минимално)

Само за критични E2E flows. Избягвай за сложни Firebase приложения.

**Конфигурация:** `playwright.config.ts`

- Browsers: Chromium, Firefox, WebKit
- Screenshots: `screenshots/`

---

## Команди

```bash
# Development
npm run dev              # Стартира dev сървър
npm run build            # Build за production

# Quality
npm run type-check       # TypeScript проверка
npm run lint             # ESLint проверка
npm run lint:fix         # Auto-fix linting

# Testing
npm run test             # Vitest watch mode
npm run test:run         # Еднократно изпълнение
```

---

## Firestore колекции

> Пълен списък с константи: [APP_MAP.md - Firestore колекции](APP_MAP.md#firestore-колекции)
> Константите са дефинирани в `src/lib/collections.ts`

### Основни данни

`students`, `users`, `parents`, `groups`, `payments`, `expenses`, `invoices`, `discounts`, `inventory`

### Учебен процес

`events`, `homework`, `attendance`, `grades`, `lessonOverrides`

### GameCenter

`tokenTransactions`, `gameSettings`, `videos`, `videoProfiles`

### Система

`settings`, `systemConfig`, `activityLog`, `errorLog`, `labels`, `notifications`

---

## Важни hooks

> Пълен списък: [APP_MAP.md - Hooks](APP_MAP.md#hooks)

| Hook                   | Описание                 |
| ---------------------- | ------------------------ |
| `useAuth`              | Автентикация и user data |
| `useStudents`          | CRUD за ученици          |
| `usePayments`          | CRUD за плащания         |
| `useGroups`            | CRUD за групи            |
| `useCurrencyFormatter` | Форматиране на валута    |
| `useTokenTransactions` | GameCenter токени        |
| `useNotifications`     | Известия за родители     |

---

## Real-time Listeners

```typescript
useEffect(() => {
  const unsubscribe = onSnapshot(query, (snapshot) => {
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }))
    setData(data)
  })

  // ВАЖНО: Cleanup
  return () => unsubscribe()
}, [])
```

---

## Cloud Functions

Локация: `functions/src/` (source) → `functions/lib/` (compiled, deployment)

| Функция                   | Trigger          | Описание                         |
| ------------------------- | ---------------- | -------------------------------- |
| `onStudentHomeworkUpdate` | Firestore update | Известие при проверка на домашно |
| `onTokenTransaction`      | Firestore create | Известие при награда с токени    |
| `onParentNoteAdded`       | Firestore update | Известие при нова бележка        |
| `parentNotifications`     | Various          | Известия за родители             |
| `rateLimiter`             | Callable         | Rate limiting за API calls       |
| `templateHelper`          | Utility          | Шаблони за email/push известия   |

### Deploy на функции

```bash
cd functions
npm run build
firebase deploy --only functions
```

---

## Отстъпки и одит

```typescript
// Ученици имат ДВЕ цени:
{
  fee: 80,        // Крайна цена (след отстъпка)
  baseFee: 160    // Оригинална цена
}

// При плащане ЗАПАЗИ одит:
{
  amount: 80,              // Крайна сума
  discountId: 'disc-1',    // Коя отстъпка
  originalAmount: 160,     // Преди отстъпка
  discountAmount: 80       // Размер на отстъпка
}
```

---

## Денормализирани данни

При промяна на име на ученик - синхронизирай:

```typescript
import { syncAllStudentData } from '@/hooks/useDenormalizedSync'

// Обновява studentName в:
// - Всички свързани плащания
// - Всички свързани отстъпки
```

---

## Полезни референции

| Файл                              | Описание                                       |
| --------------------------------- | ---------------------------------------------- |
| [APP_MAP.md](APP_MAP.md)          | Пълна карта: страници, модали, hooks, колекции |
| [USER_GUIDE.md](USER_GUIDE.md)    | Как се използва системата                      |
| [CLAUDE.md](../.claude/CLAUDE.md) | Инструкции за AI асистента                     |
| `src/lib/collections.ts`          | Firestore константи                            |
| `src/types/index.ts`              | TypeScript типове                              |
| `src/utils/`                      | Utility функции                                |
