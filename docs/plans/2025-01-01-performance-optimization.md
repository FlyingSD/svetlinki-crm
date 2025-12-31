# Performance Optimization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Оптимизиране на Светлинки CRM за по-бързо development experience и runtime performance.

**Architecture:** Три фази - SWC за dev speed, анализ на Firebase listeners за runtime, и virtualization за големи списъци ако е необходимо.

**Tech Stack:** Vite + SWC, Firebase Firestore, TanStack Query, React 18

---

## Статус на вече направените оптимизации

| Оптимизация                      | Статус  | Резултат            |
| -------------------------------- | ------- | ------------------- |
| Manual chunks в Vite             | ✅ Done | По-добър caching    |
| Lazy loading модали (Layout.tsx) | ✅ Done | -150KB initial      |
| Lazy loading XLSX                | ✅ Done | -724KB initial      |
| Lazy loading Admin tabs          | ✅ Done | -240KB initial      |
| useDebounce за search            | ✅ Done | По-малко re-renders |
| Image lazy loading               | ✅ Done | По-бързо LCP        |
| Preconnect hints                 | ✅ Done | По-бързо TTFB       |
| TanStack Query staleTime         | ✅ Done | 5min cache          |

---

## Task 1: Инсталиране на SWC (2-3x по-бърз HMR) ✅ COMPLETED

**Files:**

- Modify: `package.json`
- Modify: `vite.config.ts`

**Step 1: Инсталирай SWC plugin**

```bash
npm install -D @vitejs/plugin-react-swc
```

**Step 2: Премахни стария Babel plugin**

```bash
npm uninstall @vitejs/plugin-react
```

**Step 3: Обнови vite.config.ts**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc' // Changed from @vitejs/plugin-react
import path from 'path'
import removeConsole from 'vite-plugin-remove-console'

export default defineConfig({
  plugins: [
    react(), // SWC-based, 2-3x faster HMR
    removeConsole(),
  ],
  // ... rest unchanged
})
```

**Step 4: Верифицирай dev server работи**

```bash
npm run dev
```

Expected: Dev server стартира без грешки, HMR работи по-бързо

**Step 5: Верифицирай build работи**

```bash
npm run build
```

Expected: Build минава успешно

**Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts
git commit -m "perf: switch from Babel to SWC for 2-3x faster HMR"
```

---

## Task 2: Анализ на Firebase Listeners (Audit) ✅ COMPLETED

**Files:**

- Read only: `src/hooks/*.ts`

**Step 1: Преброй onSnapshot listeners**

```bash
grep -r "onSnapshot" src/hooks/ --include="*.ts" | wc -l
```

**Step 2: Класифицирай по тип**

| Hook             | Real-time нужен? | Причина                  |
| ---------------- | ---------------- | ------------------------ |
| useAuth          | ✅ Да            | Auth state changes       |
| useNotifications | ✅ Да            | Real-time alerts         |
| useStudents      | ⚠️ Maybe         | Рядко се променят        |
| usePayments      | ⚠️ Maybe         | Рядко се променят        |
| useGroups        | ❌ Не            | Static data              |
| useSettings      | ❌ Не            | Config, рядко се променя |

**Step 3: Документирай в SSOT**

Добави findings в `.claude/SSOT/APP_STATE.md` секция "Performance Notes".

**Note:** Това е audit task, не правим промени без изрично потвърждение.

**Audit Results (January 2025):**

- Total: ~96 onSnapshot calls across 26 hooks
- Documented in `.claude/SSOT/APP_STATE.md` → PERFORMANCE NOTES section
- Recommendation: Consider migrating config/static data to TanStack Query

---

## Task 3: Virtualization Assessment (Optional)

**Files:**

- Read only: `src/pages/StudentsPage.tsx`
- Read only: `src/pages/PaymentsPage.tsx`

**Step 1: Провери колко записа има в production**

- Ученици: ~100-500? (вероятно не нужна virtualization)
- Плащания: ~1000+? (може да има нужда)

**Step 2: Ако има над 500 записа в таблица**

Разгледай `@tanstack/react-virtual` за virtualization:

```typescript
import { useVirtualizer } from '@tanstack/react-virtual'

const virtualizer = useVirtualizer({
  count: items.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 50, // row height
})
```

**Note:** Това е assessment task. Virtualization добавя complexity - само ако има реална нужда.

---

## Execution Order

1. **Task 1 (SWC)** - Прави се веднага, 100% safe, голям impact
2. **Task 2 (Audit)** - Research only, документира findings
3. **Task 3 (Virtualization)** - Само ако audit покаже нужда

---

## Success Metrics

| Metric           | Before | After (Target)  |
| ---------------- | ------ | --------------- |
| HMR speed        | ~500ms | ~150ms (SWC)    |
| Initial bundle   | ~2MB   | ~1.2MB (done)   |
| Active listeners | 109?   | TBD after audit |

---

## Rollback Plan

Ако SWC причини проблеми:

```bash
npm uninstall @vitejs/plugin-react-swc
npm install -D @vitejs/plugin-react
# Revert vite.config.ts to use @vitejs/plugin-react
```
