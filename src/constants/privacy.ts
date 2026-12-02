import type { ConsentPurpose } from '@/types'

export const PRIVACY_POLICY_VERSION = '2026-03-06'

export const CONSENT_PURPOSES = {
  MANDATORY: ['enrollment', 'payments', 'communication'] as const,
  OPTIONAL: ['gamification'] as const,
}

export const CONSENT_PURPOSE_LABELS: Record<ConsentPurpose, string> = {
  enrollment: 'Записване и управление на обучението',
  payments: 'Проследяване и напомняне за такси',
  communication: 'Комуникация с родителя',
  gamification: 'Геймификация (точки, награди, класации)',
}
