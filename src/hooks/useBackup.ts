/**
 * Hook for Backup functionality
 * Handles full database backup, selective backup, and multiple export formats
 */

import { useState } from 'react'
import {
  collection,
  getDocs,
  addDoc,
  serverTimestamp,
  writeBatch,
  doc,
  deleteDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from './useAuth'
import toast from 'react-hot-toast'
// ExcelJS is lazy loaded in exportToExcel function (replaced xlsx for security)

export interface BackupMetadata {
  id?: string
  timestamp: any
  version: string
  createdBy: string
  createdByName: string
  collections: string[]
  fileSize: number
  fileName: string
}

export interface BackupData {
  metadata: Omit<BackupMetadata, 'id'>
  data: Record<string, any[]>
}

export interface BackupProgress {
  current: number
  total: number
  currentCollection: string
  isBackingUp: boolean
}

export interface RestoreProgress {
  current: number
  total: number
  currentCollection: string
  isRestoring: boolean
}

export type RestoreMode = 'replace' | 'merge'

const BACKUP_VERSION = '1.0.0'

// All collections to backup
const BACKUP_COLLECTIONS = [
  COLLECTIONS.STUDENTS,
  COLLECTIONS.PAYMENTS,
  COLLECTIONS.EXPENSES,
  COLLECTIONS.PARENTS,
  COLLECTIONS.EVENTS,
  COLLECTIONS.HOMEWORK,
  COLLECTIONS.ATTENDANCE,
  COLLECTIONS.DISCOUNTS,
  COLLECTIONS.INVENTORY,
  COLLECTIONS.GROUPS,
  COLLECTIONS.PAYMENT_ITEMS,
  COLLECTIONS.PAYMENT_PLANS,
  COLLECTIONS.INVOICES,
]

export function useBackup() {
  const { user, userData } = useAuth()
  const [progress, setProgress] = useState<BackupProgress>({
    current: 0,
    total: 0,
    currentCollection: '',
    isBackingUp: false,
  })

  const [restoreProgress, setRestoreProgress] = useState<RestoreProgress>({
    current: 0,
    total: 0,
    currentCollection: '',
    isRestoring: false,
  })

  /**
   * Export a single collection to array
   */
  const exportCollection = async (collectionName: string): Promise<any[]> => {
    try {
      const collectionRef = collection(db, collectionName)
      const snapshot = await getDocs(collectionRef)

      const data: any[] = []
      snapshot.forEach((doc) => {
        data.push({
          id: doc.id,
          ...doc.data(),
        })
      })

      return data
    } catch (error) {
      console.error(`Error exporting collection ${collectionName}:`, error)
      throw error
    }
  }

  /**
   * Export full database backup (all collections)
   */
  const exportFullBackup = async (): Promise<void> => {
    if (!user || !userData) {
      toast.error('Трябва да сте влезли в системата')
      return
    }
    if (userData.role !== 'admin') {
      toast.error('Само администратори могат да създават backup')
      return
    }

    try {
      setProgress({
        current: 0,
        total: BACKUP_COLLECTIONS.length,
        currentCollection: '',
        isBackingUp: true,
      })

      const backupData: Record<string, any[]> = {}

      // Export each collection
      for (let i = 0; i < BACKUP_COLLECTIONS.length; i++) {
        const collectionName = BACKUP_COLLECTIONS[i]

        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          currentCollection: collectionName,
        }))

        backupData[collectionName] = await exportCollection(collectionName)
      }

      // Create metadata
      const metadata: Omit<BackupMetadata, 'id'> = {
        timestamp: new Date().toISOString(),
        version: BACKUP_VERSION,
        createdBy: user.uid,
        createdByName: userData.name || userData.email,
        collections: BACKUP_COLLECTIONS,
        fileSize: 0, // Will be calculated
        fileName: `backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      }

      const fullBackup: BackupData = {
        metadata,
        data: backupData,
      }

      // Calculate file size
      const jsonString = JSON.stringify(fullBackup, null, 2)
      const fileSize = new Blob([jsonString]).size
      fullBackup.metadata.fileSize = fileSize

      // Download backup file
      downloadJSON(fullBackup, metadata.fileName)

      // Save backup metadata to Firestore
      await addDoc(collection(db, 'backup_history'), {
        ...metadata,
        fileSize,
        timestamp: serverTimestamp(),
      })

      toast.success(`Backup created successfully! (${(fileSize / 1024 / 1024).toFixed(2)} MB)`)
    } catch (error) {
      console.error('Error creating full backup:', error)
      toast.error('Грешка при създаване на backup. Моля, опитайте отново.')
    } finally {
      setProgress({
        current: 0,
        total: 0,
        currentCollection: '',
        isBackingUp: false,
      })
    }
  }

  /**
   * Export selective collections
   */
  const exportSelectiveBackup = async (selectedCollections: string[]): Promise<void> => {
    if (!user || !userData) {
      toast.error('Трябва да сте влезли в системата')
      return
    }
    if (userData.role !== 'admin') {
      toast.error('Само администратори могат да създават backup')
      return
    }

    if (selectedCollections.length === 0) {
      toast.error('Please select at least one collection')
      return
    }

    try {
      setProgress({
        current: 0,
        total: selectedCollections.length,
        currentCollection: '',
        isBackingUp: true,
      })

      const backupData: Record<string, any[]> = {}

      for (let i = 0; i < selectedCollections.length; i++) {
        const collectionName = selectedCollections[i]

        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          currentCollection: collectionName,
        }))

        backupData[collectionName] = await exportCollection(collectionName)
      }

      const metadata: Omit<BackupMetadata, 'id'> = {
        timestamp: new Date().toISOString(),
        version: BACKUP_VERSION,
        createdBy: user.uid,
        createdByName: userData.name || userData.email,
        collections: selectedCollections,
        fileSize: 0,
        fileName: `backup_selective_${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      }

      const fullBackup: BackupData = {
        metadata,
        data: backupData,
      }

      const jsonString = JSON.stringify(fullBackup, null, 2)
      const fileSize = new Blob([jsonString]).size
      fullBackup.metadata.fileSize = fileSize

      downloadJSON(fullBackup, metadata.fileName)

      await addDoc(collection(db, 'backup_history'), {
        ...metadata,
        fileSize,
        timestamp: serverTimestamp(),
      })

      toast.success(
        `Selective backup created! ${selectedCollections.length} collections (${(fileSize / 1024 / 1024).toFixed(2)} MB)`
      )
    } catch (error) {
      console.error('Error creating selective backup:', error)
      toast.error('Грешка при създаване на селективен backup. Моля, опитайте отново.')
    } finally {
      setProgress({
        current: 0,
        total: 0,
        currentCollection: '',
        isBackingUp: false,
      })
    }
  }

  /**
   * Export to Excel format (one sheet per collection)
   * Uses ExcelJS (replaced xlsx library for security - xlsx had HIGH severity vulnerabilities)
   */
  const exportToExcel = async (selectedCollections: string[]): Promise<void> => {
    if (!user || !userData) {
      toast.error('Трябва да сте влезли в системата')
      return
    }
    if (userData.role !== 'admin') {
      toast.error('Само администратори могат да експортират данни')
      return
    }

    try {
      const ExcelJS = await import('exceljs')

      setProgress({
        current: 0,
        total: selectedCollections.length,
        currentCollection: '',
        isBackingUp: true,
      })

      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'Светлинки CRM'
      workbook.created = new Date()

      for (let i = 0; i < selectedCollections.length; i++) {
        const collectionName = selectedCollections[i]

        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          currentCollection: collectionName,
        }))

        const data = await exportCollection(collectionName)

        // Create worksheet with collection name (max 31 chars for Excel)
        const worksheet = workbook.addWorksheet(collectionName.substring(0, 31))

        if (data.length > 0) {
          // Add headers from first object keys
          const headers = Object.keys(data[0])
          worksheet.columns = headers.map((h) => ({ header: h, key: h, width: 15 }))

          // Add data rows
          data.forEach((row) => worksheet.addRow(row))

          // Style header row
          worksheet.getRow(1).font = { bold: true }
          worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE0E0E0' },
          }
        }
      }

      // Generate and download Excel file
      const fileName = `backup_excel_${new Date().toISOString().replace(/[:.]/g, '-')}.xlsx`
      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
      URL.revokeObjectURL(url)

      toast.success('Excel export completed successfully!')
    } catch (error) {
      console.error('Error exporting to Excel:', error)
      toast.error('Грешка при експорт към Excel. Моля, опитайте отново.')
    } finally {
      setProgress({
        current: 0,
        total: 0,
        currentCollection: '',
        isBackingUp: false,
      })
    }
  }

  /**
   * Export to SQL format
   */
  const exportToSQL = async (selectedCollections: string[]): Promise<void> => {
    if (!user || !userData) {
      toast.error('Трябва да сте влезли в системата')
      return
    }
    if (userData.role !== 'admin') {
      toast.error('Само администратори могат да експортират данни')
      return
    }

    try {
      setProgress({
        current: 0,
        total: selectedCollections.length,
        currentCollection: '',
        isBackingUp: true,
      })

      let sqlContent = `-- Svetlinki CRM Database Backup\n`
      sqlContent += `-- Created: ${new Date().toISOString()}\n`
      sqlContent += `-- Created by: ${userData.name || userData.email}\n\n`

      for (let i = 0; i < selectedCollections.length; i++) {
        const collectionName = selectedCollections[i]

        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          currentCollection: collectionName,
        }))

        const data = await exportCollection(collectionName)

        if (data.length === 0) {
          continue
        }

        // Generate CREATE TABLE statement
        sqlContent += `-- Table: ${collectionName}\n`
        sqlContent += `CREATE TABLE IF NOT EXISTS ${collectionName} (\n`

        // Get all unique fields from the collection
        const fields = new Set<string>()
        data.forEach((doc) => {
          Object.keys(doc).forEach((key) => fields.add(key))
        })

        const fieldDefinitions = Array.from(fields)
          .map((field) => {
            if (field === 'id') {
              return `  ${field} VARCHAR(255) PRIMARY KEY`
            }
            return `  ${field} TEXT`
          })
          .join(',\n')

        sqlContent += fieldDefinitions
        sqlContent += `\n);\n\n`

        // Generate INSERT statements
        data.forEach((doc) => {
          const columns = Object.keys(doc).join(', ')
          const values = Object.values(doc)
            .map((value) => {
              if (value === null || value === undefined) {
                return 'NULL'
              }
              if (typeof value === 'object') {
                return `'${JSON.stringify(value).replace(/'/g, "''")}'`
              }
              if (typeof value === 'string') {
                return `'${value.replace(/'/g, "''")}'`
              }
              return value
            })
            .join(', ')

          sqlContent += `INSERT INTO ${collectionName} (${columns}) VALUES (${values});\n`
        })

        sqlContent += '\n'
      }

      // Download SQL file
      const fileName = `backup_sql_${new Date().toISOString().replace(/[:.]/g, '-')}.sql`
      const blob = new Blob([sqlContent], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      URL.revokeObjectURL(url)

      toast.success('SQL export completed successfully!')
    } catch (error) {
      console.error('Error exporting to SQL:', error)
      toast.error('Грешка при експорт към SQL. Моля, опитайте отново.')
    } finally {
      setProgress({
        current: 0,
        total: 0,
        currentCollection: '',
        isBackingUp: false,
      })
    }
  }

  /**
   * Validate backup data structure
   */
  const validateBackupData = (data: unknown): data is BackupData => {
    if (!data || typeof data !== 'object') {
      return false
    }

    const backup = data as BackupData

    if (!backup.metadata || typeof backup.metadata !== 'object') {
      return false
    }
    if (!backup.data || typeof backup.data !== 'object') {
      return false
    }
    if (!backup.metadata.version || !backup.metadata.collections) {
      return false
    }

    return true
  }

  /**
   * Restore from backup file
   * @param backupData - The parsed backup JSON data
   * @param mode - 'replace' clears existing data first, 'merge' adds/updates documents
   */
  const restoreFromBackup = async (
    backupData: BackupData,
    mode: RestoreMode = 'merge'
  ): Promise<{ success: boolean; message: string; restoredCount: number }> => {
    if (!user || !userData) {
      return {
        success: false,
        message: 'Трябва да сте влезли в системата',
        restoredCount: 0,
      }
    }
    if (userData.role !== 'admin') {
      return {
        success: false,
        message: 'Само администратори могат да възстановяват backup',
        restoredCount: 0,
      }
    }

    if (!validateBackupData(backupData)) {
      return { success: false, message: 'Невалиден формат на backup файла', restoredCount: 0 }
    }

    const collectionsToRestore = backupData.metadata.collections.filter(
      (c) => (BACKUP_COLLECTIONS as readonly string[]).includes(c) && backupData.data[c]
    )

    if (collectionsToRestore.length === 0) {
      return {
        success: false,
        message: 'Няма валидни колекции за възстановяване',
        restoredCount: 0,
      }
    }

    try {
      setRestoreProgress({
        current: 0,
        total: collectionsToRestore.length,
        currentCollection: '',
        isRestoring: true,
      })

      let totalRestoredDocs = 0

      for (let i = 0; i < collectionsToRestore.length; i++) {
        const collectionName = collectionsToRestore[i]
        const documents = backupData.data[collectionName]

        setRestoreProgress((prev) => ({
          ...prev,
          current: i + 1,
          currentCollection: collectionName,
        }))

        const BATCH_SIZE = 400

        // In replace mode, delete existing documents first (in batches of 400)
        if (mode === 'replace') {
          const existingDocs = await getDocs(collection(db, collectionName))
          const deleteRefs = existingDocs.docs.map((docSnapshot) => docSnapshot.ref)

          for (let d = 0; d < deleteRefs.length; d += BATCH_SIZE) {
            const deleteBatch = writeBatch(db)
            const chunk = deleteRefs.slice(d, d + BATCH_SIZE)
            chunk.forEach((ref) => deleteBatch.delete(ref))
            await deleteBatch.commit()
          }
        }

        // Restore documents in batches of 400 (to stay under 500 limit)
        for (let j = 0; j < documents.length; j += BATCH_SIZE) {
          const batch = writeBatch(db)
          const batchDocs = documents.slice(j, j + BATCH_SIZE)

          for (const docData of batchDocs) {
            const { id, ...data } = docData
            const docRef = doc(db, collectionName, id)

            // Add restored flag and timestamp
            batch.set(
              docRef,
              {
                ...data,
                _restoredAt: serverTimestamp(),
                _restoredBy: user.uid,
              },
              { merge: mode === 'merge' }
            )
          }

          await batch.commit()
          totalRestoredDocs += batchDocs.length
        }
      }

      // Log the restore operation
      await addDoc(collection(db, 'backup_history'), {
        timestamp: serverTimestamp(),
        version: backupData.metadata.version,
        createdBy: user.uid,
        createdByName: userData.name || userData.email,
        collections: collectionsToRestore,
        fileSize: 0,
        fileName: `RESTORE_${mode.toUpperCase()}_${new Date().toISOString().replace(/[:.]/g, '-')}`,
        type: 'restore',
        mode,
        originalBackupDate: backupData.metadata.timestamp,
        documentsRestored: totalRestoredDocs,
      })

      return {
        success: true,
        message: `Възстановени ${totalRestoredDocs} документа от ${collectionsToRestore.length} колекции`,
        restoredCount: totalRestoredDocs,
      }
    } catch (error) {
      console.error('Error restoring backup:', error)
      return {
        success: false,
        message: `Грешка при възстановяване: ${(error as Error).message}`,
        restoredCount: 0,
      }
    } finally {
      setRestoreProgress({
        current: 0,
        total: 0,
        currentCollection: '',
        isRestoring: false,
      })
    }
  }

  /**
   * Get backup history
   */
  const getBackupHistory = async (): Promise<BackupMetadata[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'backup_history'))
      const history: BackupMetadata[] = []

      snapshot.forEach((doc) => {
        history.push({
          id: doc.id,
          ...doc.data(),
        } as BackupMetadata)
      })

      // Sort by timestamp descending
      history.sort((a, b) => {
        const timeA = a.timestamp?.toDate?.() || new Date(a.timestamp)
        const timeB = b.timestamp?.toDate?.() || new Date(b.timestamp)
        return timeB.getTime() - timeA.getTime()
      })

      return history
    } catch (error) {
      console.error('Error fetching backup history:', error)
      throw error
    }
  }

  return {
    exportFullBackup,
    exportSelectiveBackup,
    exportCollection,
    exportToExcel,
    exportToSQL,
    getBackupHistory,
    restoreFromBackup,
    validateBackupData,
    progress,
    restoreProgress,
    availableCollections: BACKUP_COLLECTIONS,
  }
}

/**
 * Helper function to download JSON file
 */
function downloadJSON(data: any, fileName: string) {
  const jsonString = JSON.stringify(data, null, 2)
  const blob = new Blob([jsonString], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
