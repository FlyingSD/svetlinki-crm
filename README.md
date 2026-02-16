# 💡 Учебен център Светлинки - CRM

**Модерна система за управление на образователен център** | v1.0.7

[![Firebase](https://img.shields.io/badge/Firebase-12.7.0-orange)](https://firebase.google.com/)
[![React](https://img.shields.io/badge/React-18.2.0-blue)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0.8-purple)](https://vitejs.dev/)

---

## 🎯 Какво е Светлинки CRM?

Цялостна система за управление на образователен център, специално разработена за центрове за ментална аритметика и извънкласно обучение. **241 source файла** с пълен набор от инструменти за управление на ученици, родители, плащания, GameCenter и финансови отчети.

### ✨ Основни функции

- 👥 **Управление на ученици** - CRUD, QR кодове, import/export, soft delete
- 📱 **Parent Portal** - Мобилен изглед за родители с прогрес на детето
- 🎮 **GameCenter** - Токен система, уроци, верификация на домашни
- 💰 **Плащания** - Проследяване, масови операции, отстъпки, одит
- 📊 **Финансови отчети** - Приходи, разходи, графики, експорт
- 🔔 **Известия** - Real-time нотификации за родители (Cloud Functions)
- 🔐 **Role-Based Access Control** - Admin, Teacher, Parent роли
- 📦 **Инвентар** - Управление на учебни материали и наличности
- 📅 **Събития и календар** - Визуален изглед и планиране
- 📋 **Присъствие** - Отчитане и проследяване на присъствия
- 🏷️ **Отстъпки** - Система за управление на отстъпки
- 📝 **Домашни** - Задаване и верификация на домашни работи
- 🗄️ **Архив** - Преглед на изтрити записи
- 📊 **Bento Dashboard** - Модерен dashboard с bento grid

---

## 🚀 Бърз старт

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

## 📚 Документация

| Документ                            | Описание                                      |
| ----------------------------------- | --------------------------------------------- |
| [APP_MAP.md](docs/APP_MAP.md)       | Пълна карта: 35 страници, 30 модала, 58 hooks |
| [DEV_GUIDE.md](docs/DEV_GUIDE.md)   | Tech stack, patterns, тестване, команди       |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | Ръководство за крайни потребители             |
| [CLAUDE.md](.claude/CLAUDE.md)      | Инструкции за AI асистента                    |

---

## 🛠️ Tech Stack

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

### Backend (Firebase 12.7.0)

| Услуга          | Описание           |
| --------------- | ------------------ |
| Firestore       | NoSQL база данни   |
| Authentication  | User management    |
| Storage         | Файлове и медия    |
| Cloud Functions | Serverless backend |
| Hosting         | Web hosting        |

### Тестване

| Инструмент      | Версия | Описание                   |
| --------------- | ------ | -------------------------- |
| Vitest          | 4.0.8  | Unit & integration тестове |
| Playwright      | 1.56.1 | E2E тестове                |
| Testing Library | 16.3.0 | Component testing          |

---

## 📋 Функционалности

### 👨‍🎓 Ученици

- Добавяне и редактиране на ученици
- Групиране в различни групи
- Месечни такси с отстъпки
- QR кодове за бързо сканиране
- Import/Export в CSV
- Soft delete (архивиране)

### 👪 Родители (Parent Portal)

- Мобилен изглед с прогрес на детето
- Преглед на плащания и токени
- Видео уроци
- Real-time известия
- Бележки от учителите

### 💳 Плащания

- Проследяване на всички плащания
- Методи: Кеш, Карта, Банков превод
- Масови операции (bulk payments)
- Автоматични изчисления с отстъпки
- Пълен audit trail
- Експорт в Excel

### 🎮 GameCenter

- Токен система за награди
- Отбелязване на уроци (нов/повторен/прескочен)
- Верификация на домашни
- Присъствие и история

### 📦 Инвентар

- Управление на учебни материали
- Проследяване на наличности
- Входни и продажни цени
- Известия за нисък запас

### 📅 Събития и календар

- Визуален календар (месечен/седмичен изглед)
- Типове събития
- Групи и локации
- Описания

### 📊 Финансови отчети

- Месечни и годишни репорти
- По ученик и по група
- Приходи vs разходи
- Графики и анализи
- Експорт в Excel

---

## 👥 Роли и Permissions

### 🔴 Admin (Администратор)

- Пълен достъп до всички функции
- Управление на потребители и роли
- Системни настройки
- Експорт и backup
- Audit log

### 🔵 Teacher (Учител)

- Достъп до назначените групи
- Управление на ученици и плащания
- GameCenter функции
- Домашни и присъствие

### 🟢 Parent (Родител)

- Вижда само своите деца
- Преглед на плащания и токени
- Видео уроци
- Известия и бележки

---

## 📦 Структура на проекта

```
src/
├── pages/           # 35 страници (routes)
├── components/      # UI компоненти
│   ├── modals/      # 30 модални прозорци
│   ├── admin/       # Административни панели
│   └── parent/      # Parent Portal UI
├── hooks/           # 58 custom hooks
├── contexts/        # React contexts
├── stores/          # Zustand stores
├── constants/       # Константи и конфигурация
├── utils/           # Utility функции
├── types/           # TypeScript типове
├── styles/          # Глобални стилове
├── plugins/         # Vite plugins
└── lib/             # Firebase, collections

functions/           # Cloud Functions
docs/                # Документация
```

---

## 🔧 Основни команди

```bash
# Development
npm run dev              # Dev сървър (port 5173)
npm run build            # Production build
npm run preview          # Preview build

# Quality
npm run type-check       # TypeScript проверка
npm run lint             # ESLint
npm run lint:fix         # Auto-fix

# Testing
npm run test             # Vitest watch mode
npm run test:run         # Единично изпълнение
npm run test:e2e         # Playwright E2E
```

---

## 🚀 Deployment

```bash
# Build & deploy
npm run build
firebase deploy

# Само functions
firebase deploy --only functions
```

**Production URL:** `https://your-firebase-project.web.app`

---

## 🔒 Сигурност

- Firebase Authentication за потребители
- Firestore Security Rules за достъп до данни
- Role-Based Access Control (RBAC)
- Environment variables за secrets
- Soft delete за критични данни
- Security validation преди delete/update

---

## 📈 Статистики

| Метрика      | Стойност |
| ------------ | -------- |
| Source файла | 241      |
| Страници     | 35       |
| Custom Hooks | 58       |
| Модали       | 30       |
| Колекции     | 28+      |

---

## 👨‍💻 Разработено с

- React + TypeScript + Vite
- Firebase (Firestore, Auth, Functions, Storage)
- TailwindCSS + Framer Motion
- TanStack Query + Zustand
- Асистирано от Claude AI (Anthropic)

---

## 🙏 Благодарности

- Firebase за платформата
- Anthropic за Claude AI
- React и TypeScript communities
- TailwindCSS и Lucide React

---

**💡 Учебен център Светлинки** - Модерна система за образователни центрове

_Version 1.0.7 - February 2026_
