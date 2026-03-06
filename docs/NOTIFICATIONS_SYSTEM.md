# Система за известия и имейли

## Обзор

Системата за известия поддържа 3 канала за доставка:

- **In-App** - съхранява се във Firestore, показва се в Notification Center
- **Push** - FCM (Firebase Cloud Messaging) към регистрирани устройства
- **Email** - чрез Firebase Trigger Email Extension

---

## Видове известия

| Тип                  | Код                     | Получател | Trigger                | Приоритет |
| -------------------- | ----------------------- | --------- | ---------------------- | --------- |
| Домашно верифицирано | `homework_verified`     | Родител   | Учител маркира редове  | medium    |
| Токени награда       | `tokens_awarded`        | Родител   | Ученик получава токени | medium    |
| Бележка от учител    | `teacher_note`          | Родител   | Учител добавя бележка  | high      |
| Логнато домашно      | `homework_logged_daily` | Учител    | Родител логва домашно  | low       |
| Напомняне за плащане | `payment_reminder`      | Родител   | 7/3/1 дни преди падеж  | medium    |
| Просрочено плащане   | `payment_overdue`       | Родител   | След падежа            | high      |
| Напомняне за урок    | `lesson`                | Родител   | 1 час преди урок       | medium    |
| Напомняне за събитие | `event`                 | Всички    | 1 ден + 1 час преди    | medium    |
| Ниска наличност      | `inventory_low`         | Админ     | Под минимален stock    | high      |
| Системно             | `system`                | Всички    | Ръчно                  | varies    |

---

## Приоритети

| Приоритет  | Поведение                                      |
| ---------- | ---------------------------------------------- |
| `critical` | Винаги изпраща email, игнорира quiet hours     |
| `high`     | Изпраща email ако е включен, vibration pattern |
| `medium`   | Стандартно поведение                           |
| `low`      | Без email, без vibration                       |

---

## Cloud Functions

### Triggers за родителски известия

**Файл:** `functions/src/parentNotifications.ts`

```typescript
// 1. Когато учител верифицира домашно
onStudentHomeworkUpdate → homework_verified notification

// 2. Когато ученик получи токени
onTokenTransaction → tokens_awarded notification

// 3. Когато учител добави бележка
onParentNoteAdded → teacher_note notification
```

### Push Handler

**Файл:** `functions/src/index.ts`

```typescript
onNotificationCreate:
  1. Взима FCM токени от userNotificationSettings
  2. Проверява quiet hours (пропуска за critical)
  3. Проверява дали типът е включен
  4. Изпраща чрез admin.messaging().sendEachForMulticast()
  5. Записва pushSentAt, pushError, pushSkipped
```

### Email Handler

```typescript
sendEmailNotification():
  1. Проверява priority === 'critical' ИЛИ (priority === 'high' && channels.email)
  2. Взима email от users/{userId}
  3. Създава документ в `mail` колекция
  4. Firebase Extension автоматично изпраща
```

### Scheduled Reminders

```typescript
processReminders (Pub/Sub, всеки 30 мин):
  - Проверява предстоящи уроци
  - Проверява плащания с наближаващ падеж
  - Проверява домашни с deadline
  - Изпраща напомняния според настройките
```

---

## Firestore колекции

### `notifications`

```typescript
{
  id: string
  userId: string
  type: NotificationType
  title: string
  body: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  referenceType?: 'group' | 'event' | 'student' | 'homework' | 'inventory' | 'payment'
  referenceId?: string
  isRead: boolean
  readAt?: Timestamp
  channels: {
    inApp: boolean
    push: boolean
    email: boolean
  }
  pushSentAt?: Timestamp
  pushError?: string
  pushSkipped?: string
  emailSentAt?: Timestamp
  createdAt: Timestamp
  expiresAt?: Timestamp
}
```

### `userNotificationSettings`

```typescript
{
  userId: string

  // Канали
  channels: {
    inApp: boolean    // default: true
    push: boolean     // default: true
    email: boolean    // default: false
  }

  // FCM токени (множество устройства)
  fcmTokens: [{
    token: string
    device: string
    browser: string
    platform: string
    createdAt: Timestamp
    lastUsed: Timestamp
  }]

  // Настройки по тип
  preferences: {
    lessons: {
      enabled: boolean
      reminderMinutes: number[]  // [60] = 1 час преди
    }
    events: {
      enabled: boolean
      reminderMinutes: number[]  // [1440, 60] = 1 ден + 1 час
    }
    payments: {
      enabled: boolean
      reminderDays: number[]     // [7, 3, 1] дни преди
      overdueAlerts: boolean
    }
    homework: {
      enabled: boolean
      reminderDays: number[]     // [2, 1] дни преди
    }
    inventory: {
      enabled: boolean           // само за админи
    }
  }

  // Quiet Hours
  quietHours: {
    enabled: boolean
    startHour: number  // 22 = 22:00
    endHour: number    // 7 = 07:00
  }

  // Email Digest
  emailDigest: {
    daily: boolean
    weekly: boolean
    immediate: string[]  // ['inventory_low', 'payment_overdue']
  }
}
```

### `mail` (Firebase Extension)

```typescript
{
  to: string           // email адрес
  message: {
    subject: string
    text: string       // plain text
    html: string       // HTML template
  }
  createdAt: Timestamp
  delivery?: {         // попълва се от extension
    state: 'PENDING' | 'SUCCESS' | 'ERROR'
    attempts: number
    error?: string
  }
}
```

---

## Клиентска архитектура

### Hooks

| Hook                         | Цел                           |
| ---------------------------- | ----------------------------- |
| `useNotificationCenter`      | Списък известия, mark as read |
| `useFCM`                     | FCM токен регистрация         |
| `useNotificationPreferences` | Управление на настройки       |
| `useNotifications`           | Badge counter за родители     |

### Components

| Component                     | Описание                   |
| ----------------------------- | -------------------------- |
| `NotificationBell.tsx`        | Звънче в navbar с dropdown |
| `NotificationItem.tsx`        | Единично известие          |
| `NotificationSettingsTab.tsx` | Админ панел за настройки   |

---

## Service Worker (FCM)

**Файл:** `public/sw.js`

```javascript
// Background message handler
messaging.onBackgroundMessage((payload) => {
  // Генерира notification с:
  // - Vibration pattern (critical = 300ms интервали)
  // - Actions (Open/Dismiss)
  // - Deep linking по referenceType
  // - Tag за групиране
  // - requireInteraction за high/critical
})

// Click handler
self.addEventListener('notificationclick', (event) => {
  // Навигира към съответната страница
})
```

---

## Дефолтни настройки

```typescript
const DEFAULT_PREFERENCES = {
  channels: {
    inApp: true,
    push: true,
    email: false,
  },

  preferences: {
    lessons: {
      enabled: true,
      reminderMinutes: [60], // 1 час преди
    },
    events: {
      enabled: true,
      reminderMinutes: [1440, 60], // 1 ден + 1 час
    },
    payments: {
      enabled: true,
      reminderDays: [7, 3, 1],
      overdueAlerts: true,
    },
    homework: {
      enabled: true,
      reminderDays: [2, 1],
    },
    inventory: {
      enabled: true,
    },
  },

  quietHours: {
    enabled: true,
    startHour: 22,
    endHour: 7,
  },
}
```

---

## Flow диаграма

```
Събитие (напр. учител маркира домашно)
    ↓
Cloud Function trigger
    ↓
createNotification()
    ↓
┌─────────────────────────────────────┐
│  Notification документ създаден    │
│  в Firestore                        │
└─────────────────────────────────────┘
    ↓
onNotificationCreate trigger
    ↓
┌─────────────────────────────────────┐
│  Проверки:                          │
│  - Quiet hours?                     │
│  - Тип включен?                     │
│  - Канал включен?                   │
└─────────────────────────────────────┘
    ↓
┌────────────┬────────────┬────────────┐
│   Push     │   Email    │   In-App   │
│   FCM      │   mail/    │  UI показ  │
│   токени   │   колекция │            │
└────────────┴────────────┴────────────┘
    ↓              ↓              ↓
Service       Firebase        Notification
Worker        Extension       Bell
    ↓              ↓              ↓
Notification   Email         Badge +
показана       изпратен      Dropdown
```

---

## Роли и достъп

| Роля        | Известия които получава                                                    |
| ----------- | -------------------------------------------------------------------------- |
| **Админ**   | Всички + inventory_low                                                     |
| **Учител**  | homework_logged_daily, system                                              |
| **Родител** | homework_verified, tokens_awarded, teacher_note, payments, lessons, events |

---

## Конфигурация (Admin Panel)

### Системни настройки

**Път:** Admin → Настройки → Известия

```
┌─────────────────────────────────────────┐
│  Глобални настройки                     │
├─────────────────────────────────────────┤
│  ☑ Email известия включени             │
│  ☑ Inventory alerts включени           │
│                                         │
│  Quiet Hours (глобален override):       │
│  От: [22:00] До: [07:00]               │
│                                         │
│  Email Digest:                          │
│  ☐ Дневен (час: 08:00)                 │
│  ☐ Седмичен (ден: Понеделник)          │
└─────────────────────────────────────────┘
```

### Потребителски настройки

```
┌─────────────────────────────────────────┐
│  Канали                                 │
├─────────────────────────────────────────┤
│  ☑ In-App известия                     │
│  ☑ Push известия                       │
│  ☐ Email известия                      │
├─────────────────────────────────────────┤
│  Напомняния за уроци                    │
│  [✓] Включени                          │
│  Преди: [60] минути                    │
├─────────────────────────────────────────┤
│  Напомняния за плащания                 │
│  [✓] Включени                          │
│  Дни преди падеж: [7, 3, 1]            │
│  [✓] Известия за просрочени            │
├─────────────────────────────────────────┤
│  Quiet Hours                            │
│  [✓] Включени                          │
│  От: [22:00] До: [07:00]               │
└─────────────────────────────────────────┘
```

---

## Тестване

### Test Page

**Път:** `/test-notifications` (само за dev)

- Изпращане на тестови известия от всички типове
- Тест на FCM регистрация
- Тест на email delivery
- Симулация на различни приоритети

### Ръчен тест

```bash
# Тест email
node functions/test-email-notification.js

# Проверка на FCM токени
firebase firestore:get userNotificationSettings/{userId}
```

---

## Файлова структура

```
functions/
├── src/                        # Source code (TypeScript)
│   ├── index.ts                # Main handlers
│   ├── parentNotifications.ts  # Parent-specific triggers
│   └── rateLimiter.ts         # DoS protection
└── lib/                        # Compiled (deployment target)

src/
├── hooks/
│   ├── useNotificationCenter.ts
│   ├── useNotificationPreferences.ts
│   ├── useFCM.ts
│   └── useNotifications.ts
├── components/notifications/
│   ├── NotificationBell.tsx
│   └── NotificationItem.tsx
├── components/admin/
│   └── NotificationSettingsTab.tsx
├── lib/
│   └── fcm.ts
├── types/
│   └── notifications.ts
└── pages/
    └── NotificationTestPage.tsx

public/
└── sw.js                       # Service Worker
```

---

## Важни бележки

1. **FCM VAPID Key** - трябва да е конфигуриран в Firebase Console
2. **Email Extension** - изисква Firebase Blaze план
3. **Quiet Hours** - пропускат се за `critical` приоритет
4. **Duplicate Prevention** - `wasReminderSentRecently()` предотвратява дублирани напомняния (1 час cooldown)
5. **Rate Limiting** - защита от DoS в `rateLimiter.ts`
