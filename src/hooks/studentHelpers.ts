import { collection, doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Student } from '@/types'
import { COLLECTIONS } from '@/lib/collections'

// Collection reference
export const studentsCollection = collection(db, COLLECTIONS?.STUDENTS)

/**
 * 🎬 Helper: Fetch group's videoProfileId
 *
 * Used to auto-assign video profile when student joins a group
 * If group has a videoProfileId, the student inherits it
 */
export async function getGroupVideoProfileId(groupId: string): Promise<string | null> {
  if (!groupId) {
    return null
  }
  try {
    const groupDoc = await getDoc(doc(db, COLLECTIONS.GROUPS, groupId))
    if (groupDoc.exists()) {
      return groupDoc.data()?.videoProfileId || null
    }
  } catch (error) {
    console.warn('Failed to fetch group videoProfileId:', error)
  }
  return null
}

/**
 * Normalize student group data — single source of truth for group access.
 * Handles both legacy `group` (string) and new `groups` (string[]) fields.
 */
export function getStudentGroups(student: { groups?: string[]; group?: string }): string[] {
  if (student.groups?.length) {
    return student.groups
  }
  if (student.group?.trim()) {
    return [student.group]
  }
  return []
}

/**
 * 🆕 ПРИОРИТЕТ 2.3: Auto-migration helper for backward compatibility
 *
 * Converts old format (group: string) to new format (groups: string[]) for UI
 * This allows old data to work without requiring database migration
 *
 * @param data - Raw Firestore document data
 * @returns Student object with groups[] field guaranteed
 */
export function migrateStudentData(data: Record<string, unknown>): Student {
  // If groups[] already exists, use it
  if (data.groups && Array.isArray(data.groups) && data.groups.length > 0) {
    return data as unknown as Student
  }

  // If only group exists (old format), convert to groups[] for UI
  if (data.group && typeof data.group === 'string' && data.group.trim()) {
    return {
      ...data,
      groups: [data.group], // Convert string → array for UI
    } as unknown as Student
  }

  // If neither exists, use empty array
  return {
    ...data,
    groups: [],
  } as unknown as Student
}
