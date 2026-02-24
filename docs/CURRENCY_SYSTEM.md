# Валутна система - Документация

> Последна актуализация: Януари 2026

## Съдържание

1. [Текущо състояние](#текущо-състояние)
2. [Архитектура](#архитектура)
3. [Ключови файлове](#ключови-файлове)
4. [Как работи дисплеят](#как-работи-дисплеят)
5. [Firestore конфигурация](#firestore-конфигурация)
6. [Auto-fix механизъм](#auto-fix-механизъм)
7. [Миграция към EUR](#миграция-към-eur)

---

## Текущо състояние

**Основна валута:** BGN (Български лев)
**Вторична валута:** EUR (Евро)
**Курс:** 1 EUR = 1.95583 BGN (фиксиран от БНБ)
**Дисплей формат:** `80.00 лв (€40.90)`

### Принцип на работа

- Всички суми се **съхраняват в BGN** в базата данни
- EUR еквивалент се изчислява динамично при показване
- Потребителят вижда и двете валути едновременно
- При въвеждане може да се избере BGN или EUR (автоматична конверсия)

---

## Архитектура

```
┌─────────────────────────────────────────────────────────────┐
│                      FIRESTORE                               │
├─────────────────────────────────────────────────────────────┤
│  system_config/dropdowns                                     │
│  ├── currency.primaryCurrency: 'BGN'                        │
│  ├── currency.bgnToEurRate: 1.95583                         │
│  └── currency.showBothCurrencies: true                      │
│                                                              │
│  settings/financial                                          │
│  ├── defaultCurrency: 'BGN'                                 │
│  ├── exchangeRateBGNtoEUR: 1.95583                          │
│  └── showBothCurrencies: true                               │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    HOOKS LAYER                               │
├─────────────────────────────────────────────────────────────┤
│  useSystemConfig()                                           │
│  └── Чете system_config/dropdowns                           │
│  └── Auto-fix при грешни стойности                          │
│                                                              │
│  useCurrencyFormatter()                                      │
│  └── Използва config от useSystemConfig()                   │
│  └── Предоставя: format(), formatDual(), formatWithConfig() │
│  └── Предоставя: toEur(), toBgn()                           │
│                                                              │
│  usePrimaryAmount()                                          │
│  └── Helper за извличане на суми в primary валута           │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                   COMPONENTS                                 │
├─────────────────────────────────────────────────────────────┤
│  Всички страници и модали използват:                        │
│  const { formatWithConfig: formatCurrency } =               │
│         useCurrencyFormatter()                               │
│                                                              │
│  formatCurrency(100)  →  "100.00 лв (€51.13)"              │
└─────────────────────────────────────────────────────────────┘
```

---

## Ключови файлове

### Конфигурация

| Файл                                | Описание                                               |
| ----------------------------------- | ------------------------------------------------------ |
| `src/hooks/useSystemConfig.ts`      | Зарежда currency config от Firestore, съдържа auto-fix |
| `src/hooks/useCurrencyFormatter.ts` | Форматиране и конверсия на валути                      |
| `src/hooks/usePrimaryAmount.ts`     | Helper за извличане на суми                            |
| `src/constants/appConstants.ts`     | Хардкоднат курс `BGN_TO_EUR_RATE: 1.95583`             |
| `src/utils/formatters.ts`           | Utility функции `bgnToEur()`, `eurToBgn()`             |

### Admin панел

| Файл                                            | Описание                            |
| ----------------------------------------------- | ----------------------------------- |
| `src/components/admin/FinancialSettingsTab.tsx` | UI за промяна на валутни настройки  |
| `src/components/admin/FinancialReportsTab.tsx`  | Отчети с избор на валута за преглед |

### Модали с dual currency input

| Файл                                | Описание              |
| ----------------------------------- | --------------------- |
| `src/components/StudentModal.tsx`   | Такса в BGN/EUR       |
| `src/components/PaymentModal.tsx`   | Сума в BGN/EUR        |
| `src/components/GroupModal.tsx`     | Цена в BGN/EUR        |
| `src/components/InventoryModal.tsx` | Покупна/продажна цена |
| `src/components/DiscountModal.tsx`  | Стойност на отстъпка  |
| `src/components/ExpenseModal.tsx`   | Сума на разход        |

---

## Как работи дисплеят

### formatWithConfig()

```typescript
// Използване в компоненти:
const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

// Примери:
formatCurrency(100) // "100.00 лв (€51.13)"
formatCurrency(100, 'BGN') // "100.00 лв (€51.13)"
formatCurrency(51.13, 'EUR') // "€51.13 (100.00 лв)"
```

### Логика на форматиране

```typescript
// src/hooks/useCurrencyFormatter.ts

const formatWithConfig = (amount: number, currency?: 'BGN' | 'EUR') => {
  if (showBothCurrencies) {
    // Показва и двете: "100.00 лв (€51.13)"
    return formatCurrencyDual(amount, currency ?? primaryCurrency, bgnToEurRate)
  }
  // Показва само primary: "100.00 лв"
  return formatCurrency(amount, currency ?? primaryCurrency)
}
```

### Dual currency input в модали

При въвеждане на сума:

1. Потребителят избира валута (BGN или EUR)
2. Въвежда стойност
3. Системата автоматично изчислява и записва и двете:
   - `amount` (BGN)
   - `amountEUR` (EUR)

```typescript
// Пример от PaymentModal.tsx:
const handleAmountChange = (value: number, currency: 'BGN' | 'EUR') => {
  if (currency === 'BGN') {
    setFormData({
      ...formData,
      amount: value,
      amountEUR: bgnToEur(value), // Автоматична конверсия
    })
  } else {
    setFormData({
      ...formData,
      amountEUR: value,
      amount: eurToBgn(value), // Автоматична конверсия
    })
  }
}
```

---

## Firestore конфигурация

### Документ 1: `system_config/dropdowns`

Използва се от `useSystemConfig` hook за цялото приложение.

```json
{
  "currency": {
    "primaryCurrency": "BGN",
    "bgnToEurRate": 1.95583,
    "showBothCurrencies": true
  },
  "paymentMethods": ["Кеш", "ПОС", "Банков път", "Фактура"],
  "expenseCategories": ["Наем", "Ток", "Вода", ...],
  ...
}
```

### Документ 2: `settings/financial`

Използва се от `FinancialSettingsTab` за админ настройки.

```json
{
  "defaultCurrency": "BGN",
  "exchangeRateBGNtoEUR": 1.95583,
  "exchangeRateEURtoBGN": 0.5113,
  "showBothCurrencies": true,
  "vatRate": 20,
  "vatEnabled": true,
  ...
}
```

### Синхронизация между документите

Когато админът запази настройки от `FinancialSettingsTab`, се обновяват И ДВАТА документа:

```typescript
// FinancialSettingsTab.tsx - handleSave()
// 1. Записва в settings/financial
await setDoc(doc(db, 'settings', 'financial'), { ... })

// 2. Синхронизира с system_config/dropdowns
await setDoc(doc(db, COLLECTIONS.SYSTEM_CONFIG, 'dropdowns'), {
  currency: {
    primaryCurrency: settings.defaultCurrency,
    bgnToEurRate: settings.exchangeRateBGNtoEUR,
    showBothCurrencies: settings.showBothCurrencies,
  },
}, { merge: true })
```

---

## Auto-fix механизъм

### Проблем

В минало имаше опит за превключване към EUR като primary валута, което доведе до грешен дисплей (€ символ с BGN стойности).

### Решение

`useSystemConfig.ts` съдържа auto-fix логика:

```typescript
// src/hooks/useSystemConfig.ts

// One-time fix flag (persists across component remounts but not page reloads)
let currencyFixApplied = false

// В fetchConfig():
const needsFix =
  !currencyFixApplied &&
  (data.currency?.primaryCurrency === 'EUR' || data.currency?.showBothCurrencies === false)

if (needsFix) {
  console.log('🔧 Auto-fixing currency config...')
  currencyFixApplied = true

  // Поправя Firestore
  await setDoc(
    docRef,
    {
      currency: {
        primaryCurrency: 'BGN',
        bgnToEurRate: 1.95583,
        showBothCurrencies: true,
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
}
```

### Кога се активира

- При зареждане на приложението
- Ако `primaryCurrency === 'EUR'`
- Или ако `showBothCurrencies === false`
- Изпълнява се само веднъж per page load

### Как да се деактивира

Когато системата е стабилна, може да се премахне auto-fix:

```typescript
// Изтрий редове 8-9 и 104-152 от useSystemConfig.ts
```

---

## Миграция към EUR

> ⚠️ **ВНИМАНИЕ**: Миграцията е рискова операция! Предишен опит за смяна на валута
> без правилна миграция доведе до бъгове. Следвай инструкциите внимателно!

### Кога ще е нужна

България планира да приеме Еврото като официална валута. Когато това стане:

- Всички суми трябва да се конвертират от BGN към EUR
- EUR става primary валута
- Може да се показва само EUR (без dual display)

### ⛔ КАКВО ДА НЕ ПРАВИШ

1. **НЕ променяй `primaryCurrency` на EUR** без да конвертираш данните
   - Това беше причината за предишния бъг
   - Показваше € символ, но с BGN стойности

2. **НЕ използвай скриптове** без пълен backup и тестване на staging

3. **НЕ правя миграция** без да си сигурен че разбираш какво правиш

### Безопасен подход: Ръчна миграция чрез Firebase Console

#### Стъпка 1: Пълен backup

1. Отвори Firebase Console → Firestore
2. Export цялата база: `...` меню → Export
3. Запази backup на сигурно място

#### Стъпка 2: Подготви кода (НО НЕ DEPLOY-ВАЙ ОЩЕ)

1. **Премахни auto-fix** от `useSystemConfig.ts`:
   - Изтрий редове 8-9 (`currencyFixApplied`)
   - Изтрий редове 104-152 (auto-fix логиката)

2. **Актуализирай defaults** в тези файлове:
   - `src/hooks/useSystemConfig.ts` → `primaryCurrency: 'EUR'`
   - `src/components/admin/FinancialSettingsTab.tsx` → `defaultCurrency: 'EUR'`

#### Стъпка 3: Конвертирай данните ръчно

Използвай Firebase Console за да редактираш документите ръчно:

**Колекции за миграция:**

| Колекция    | Полета                       | Формула            |
| ----------- | ---------------------------- | ------------------ |
| `payments`  | `amount`                     | `amount / 1.95583` |
| `expenses`  | `amount`                     | `amount / 1.95583` |
| `students`  | `fee`, `baseFee`             | `fee / 1.95583`    |
| `groups`    | `price`                      | `price / 1.95583`  |
| `inventory` | `purchasePrice`, `salePrice` | `/ 1.95583`        |

**За малки бази (< 100 документа):**

- Редактирай всеки документ ръчно
- Преизчисли стойностите с калкулатор
- Запиши новите EUR стойности

**За по-големи бази:**

- Наеми Firebase/JavaScript експерт
- Или използвай Cloud Functions с внимателно тестване

#### Стъпка 4: Актуализирай конфигурацията

В Firebase Console редактирай:

**`system_config/dropdowns`:**

```json
{
  "currency": {
    "primaryCurrency": "EUR",
    "bgnToEurRate": 1.95583,
    "showBothCurrencies": false
  }
}
```

**`settings/financial`:**

```json
{
  "defaultCurrency": "EUR",
  "showBothCurrencies": false
}
```

#### Стъпка 5: Deploy кода

1. Провери че данните са конвертирани
2. Deploy новия код
3. Тествай цялата система

### Алтернатива: Продължи да използваш BGN

Системата работи перфектно с BGN primary + dual display.
Когато България приеме Еврото, правителството ще има преходен период.
Може да изчакаш по-стабилни инструменти или експерти.

---

## Чести проблеми

### Проблем: Показва се само EUR без BGN

**Причина:** `showBothCurrencies: false` в Firestore

**Решение:**

1. Отвори Admin → Финансови настройки
2. Активирай "Показвай и двете валути"
3. Запази

### Проблем: Грешен курс

**Причина:** Несъответствие между документите

**Решение:**

1. Провери `system_config/dropdowns.currency.bgnToEurRate`
2. Провери `settings/financial.exchangeRateBGNtoEUR`
3. И двете трябва да са `1.95583`

### Проблем: Модал показва грешна валута

**Причина:** Компонентът не използва `useCurrencyFormatter`

**Решение:**

```typescript
// Добави в компонента:
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'

const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
```

---

## Контакти

При въпроси относно валутната система:

- Преглед на този документ
- Провери `useSystemConfig.ts` за текуща конфигурация
- Провери Firestore документите директно

---

_Документ създаден: Януари 2026_
_Автор: Claude Code_
