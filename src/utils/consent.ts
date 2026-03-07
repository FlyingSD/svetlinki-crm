import type { ConsentLog, ConsentPurpose } from '@/types'

/**
 * Derive current active consents by replaying the immutable log.
 * Logs for studentId='' (parent-level) also apply.
 */
export function getActiveConsents(logs: ConsentLog[], studentId: string): Set<ConsentPurpose> {
  const active = new Set<ConsentPurpose>()
  const sorted = logs
    .filter((l) => l.studentId === studentId || l.studentId === '')
    .sort((a, b) => {
      const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : a.createdAt.toMillis()
      const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : b.createdAt.toMillis()
      return aTime - bTime
    })

  for (const log of sorted) {
    if (log.action === 'grant') {
      log.purposes.forEach((p) => active.add(p))
    } else {
      log.purposes.forEach((p) => active.delete(p))
    }
  }
  return active
}

/**
 * Check which children don't have any consent logged yet.
 */
export function getChildrenWithoutConsent(logs: ConsentLog[], studentIds: string[]): string[] {
  return studentIds.filter((sid) => {
    const active = getActiveConsents(logs, sid)
    return active.size === 0
  })
}
