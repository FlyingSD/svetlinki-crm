# Учебен център Светлинки - CRM

**Модерна система за управление на образователен център**

[![Firebase](https://img.shields.io/badge/Firebase-12.7.0-orange)](https://firebase.google.com/)
[![React](https://img.shields.io/badge/React-18.2.0-blue)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0.8-purple)](https://vitejs.dev/)

---

## Какво е Светлинки CRM?

Цялостна система за управление на образователен център, специално разработена за центрове за ментална аритметика и извънкласно обучение. 60,000+ реда код с пълен набор от инструменти за управление на ученици, родители, плащания, GameCenter и финансови отчети.

### Основни функции

- **Управление на ученици** - CRUD, QR кодове, import/export, soft delete
- **Parent Portal** - Мобилен изглед за родители с прогрес на детето
- **GameCenter** - Токен система, уроци, верификация на домашни
- **Плащания** - Проследяване, масови операции, отстъпки, одит
- **Финансови отчети** - Приходи, разходи, графики, експорт
- **Известия** - Real-time нотификации за родители (Cloud Functions)
- **Role-Based Access Control** - Admin, Teacher, Parent роли

---

## Бърз старт

### Изисквания

- Node.js 18+
- Firebase проект с Firestore, Auth, Storage, Functions

### Инсталация

```bash
# Клониране
git clone <repo-url>
cd crm-ui-redesign

# Инсталиране
npm install

# Стартиране
npm run dev
```

Приложението стартира на: `http://localhost:5173`

---

## Документация

| Документ                            | Описание                                      |
| ----------------------------------- | --------------------------------------------- |
| [APP_MAP.md](docs/APP_MAP.md)       | Пълна карта: 34 страници, 18 модала, 53 hooks |
| [DEV_GUIDE.md](docs/DEV_GUIDE.md)   | Tech stack, patterns, тестване, команди       |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | Ръководство за крайни потребители             |
| [CLAUDE.md](.claude/CLAUDE.md)      | Инструкции за AI асистента                    |

---

## Tech Stack

### Build & Development

| Технология | Версия | Описание                        |
| ---------- | ------ | ------------------------------- |
| Vite       | 5.0.8  | Build tool с HMR                |
| SWC        | plugin | Бърза компилация (вместо Babel) |
| TypeScript | 5.9.3  | Статична типизация              |

### Frontend

| Технология     | Версия   | Описание                |
| -------------- | -------- | ----------------------- |
| React          | 18.2.0   | UI framework            |
| TanStack Query | 5.13.4   | Server state management |
| Zustand        | 4.4.7    | Client state management |
| TailwindCSS    | 3.3.6    | Utility-first CSS       |
| Framer Motion  | 12.23.26 | Анимации                |
| Lucide React   | 0.294.0  | Икони                   |

### Backend (Firebase)

| Услуга          | Описание           |
| --------------- | ------------------ |
| Firestore       | NoSQL база данни   |
| Authentication  | User management    |
| Storage         | Файлове и медия    |
| Cloud Functions | Serverless backend |
| Hosting         | Web hosting        |

### Тестване

| Инструмент      | Описание                   |
| --------------- | -------------------------- |
| Vitest          | Unit & integration тестове |
| Playwright      | E2E тестове                |
| Testing Library | Component testing          |

---

## Структура на проекта

```
src/
├── pages/           # 34 страници (routes)
├── components/      # UI компоненти
│   ├── modals/      # 18 модални прозорци
│   ├── admin/       # Административни панели
│   └── parent/      # Parent Portal UI
├── hooks/           # 53 custom hooks
├── utils/           # Utility функции
├── types/           # TypeScript типове
└── lib/             # Firebase, collections

functions/           # Cloud Functions
docs/                # Документация
```

---

## Роли и достъп

| Роля        | Достъп                               |
| ----------- | ------------------------------------ |
| **Admin**   | Пълен достъп до всички функции       |
| **Teacher** | Управление на зададените групи       |
| **Parent**  | Read-only достъп до собствените деца |

---

## Основни команди

```bash
# Development
npm run dev              # Dev сървър
npm run build            # Production build
npm run preview          # Preview build

# Quality
npm run type-check       # TypeScript проверка
npm run lint             # ESLint
npm run lint:fix         # Auto-fix

# Testing
npm run test             # Vitest watch
npm run test:run         # Единично изпълнение
npm run test:e2e         # Playwright E2E
```

---

## Deploy

```bash
# Build & deploy
npm run build
firebase deploy

# Само functions
firebase deploy --only functions
```

**Production URL:** `https://your-firebase-project.web.app`

---

## Сигурност

- Firebase Authentication за потребители
- Firestore Security Rules за достъп до данни
- Role-Based Access Control (RBAC)
- Environment variables за secrets
- Soft delete за критични данни

---

## Разработено с

- React + TypeScript + Vite
- Firebase (Firestore, Auth, Functions)
- TailwindCSS
- Асистирано от Claude AI (Anthropic)

---

**Учебен център Светлинки** - Модерна система за образователни центрове
