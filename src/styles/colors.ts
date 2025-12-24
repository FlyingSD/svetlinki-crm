/**
 * ========================================
 * Theme Colors - Единствен източник на истина
 * ========================================
 *
 * Използвай тези константи за inline стилове в JS/TS.
 * За Tailwind класове използвай директно: bg-cream-50, text-primary, etc.
 *
 * ВАЖНО: При промяна на цвят, обнови на 3 места:
 * 1. Тук (colors.ts)
 * 2. tailwind.config.js
 * 3. src/styles/index.css (:root секцията)
 */

export const colors = {
  // Cream palette (Light theme)
  cream: {
    50: '#FFFBF5',   // Най-светъл (основен фон)
    100: '#FFF8ED',  // Светъл
    200: '#FFF3E0',  // Cream
    300: '#FFE4C4',  // Топъл cream
    400: '#DDD5C8',  // Бордери
    500: '#C4B8A5',  // Приглушен текст
  },

  // Brand colors (Svetlinki)
  primary: {
    DEFAULT: '#2F529E',
    hover: '#243f7a',
    light: '#e8eef8',
  },

  accent: {
    DEFAULT: '#FDD649',
    hover: '#e8c23e',
    light: '#fef9e6',
  },

  danger: {
    DEFAULT: '#E85D26',
    hover: '#c94d1f',
    light: '#fde8e0',
  },

  success: {
    DEFAULT: '#10B981',
    hover: '#059669',
    light: '#D1FAE5',
  },

  warning: {
    DEFAULT: '#FF8C7A',
    hover: '#e87a68',
    light: '#fff0ed',
  },

  // Neutrals
  white: '#ffffff',
  black: '#000000',
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
} as const

// Shortcuts за често използвани
export const themeColors = {
  background: colors.cream[50],
  border: colors.cream[400],
  text: colors.gray[900],
  textMuted: colors.gray[500],
  cardBg: colors.white,
}

// ========================================
// Специализирани цветови палитри
// ========================================

/**
 * Цветове за статуси (сила на парола, валидация, etc.)
 */
export const statusColors = {
  weak: '#EF4444',      // Червено
  medium: '#F59E0B',    // Оранжево
  strong: '#10B981',    // Зелено
  veryStrong: '#3B82F6', // Синьо
  neutral: '#6B7280',   // Сиво
}

/**
 * Цветове за категории разходи
 */
export const expenseCategoryColors: Record<string, string> = {
  'Наем': '#EF4444',
  'Ток': '#F59E0B',
  'Вода': '#3B82F6',
  'Интернет': '#8B5CF6',
  'Заплати': '#10B981',
  'Материали': '#EC4899',
  'Реклама': '#F97316',
  'Други': '#6B7280',
}

/**
 * Цветове за събития (календар)
 * 12 различни цвята за по-добро разграничаване
 */
export const eventColors = [
  // Основни
  { name: 'Тюркоаз', value: '#46B19D' },
  { name: 'Синьо', value: '#3B82F6' },
  { name: 'Лилаво', value: '#8B5CF6' },
  { name: 'Розово', value: '#EC4899' },
  // Топли
  { name: 'Оранжево', value: '#F97316' },
  { name: 'Червено', value: '#EF4444' },
  { name: 'Жълто', value: '#EAB308' },
  { name: 'Корал', value: '#FB7185' },
  // Студени
  { name: 'Зелено', value: '#10B981' },
  { name: 'Циан', value: '#06B6D4' },
  { name: 'Индиго', value: '#6366F1' },
  { name: 'Сиво', value: '#64748B' },
]

export const defaultEventColor = '#46B19D'

/**
 * Цветове за графики
 */
export const chartColors = {
  tooltip: {
    background: 'rgba(0, 0, 0, 0.8)',
    titleColor: '#ffffff',
    bodyColor: '#ffffff',
  },
  revenue: '#10B981',   // Зелено за приходи
  expenses: '#EF4444',  // Червено за разходи
  profit: '#3B82F6',    // Синьо за печалба
}

/**
 * Цветове за QR кодове
 */
export const qrColors = {
  dark: '#000000',
  light: '#FFFFFF',
}
