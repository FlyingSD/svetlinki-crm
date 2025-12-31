/**
 * useChildDataExport - GDPR-K compliant data export hook
 *
 * @description Exports all data collected about a child in PDF format
 * per GDPR-K requirements (Bulgaria: age 14 consent threshold)
 *
 * Data exported:
 * - Student basic info (name, birthdate, group, fees)
 * - Payments & PaymentItems (financial transactions)
 * - Stock transactions (inventory purchases - notebooks, abacuses, etc.)
 * - Discounts (applied discounts)
 */

import { useState } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { formatDate, formatCurrency } from '@/utils/formatters'

// Lazy load jsPDF only when export is called (saves ~350KB from initial bundle)
const loadJsPDF = async () => {
  const jsPDF = (await import('jspdf')).default
  await import('jspdf-autotable')
  return jsPDF
}
import type { Student, StudentPayment, PaymentItem, StockTransaction, Discount } from '@/types'

interface ChildDataExport {
  student: Student
  payments: StudentPayment[]
  paymentItems: PaymentItem[]
  stockTransactions: StockTransaction[]
  discounts: Discount[]
}

export function useChildDataExport() {
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Fetch all data for a student from Firestore
   */
  const fetchChildData = async (student: Student): Promise<ChildDataExport> => {
    const studentId = student.id

    // Fetch all collections in parallel
    const [paymentsSnap, stockTransactionsSnap, discountsSnap] = await Promise.all([
      getDocs(query(collection(db, COLLECTIONS.PAYMENTS), where('studentId', '==', studentId))),
      getDocs(
        query(
          collection(db, COLLECTIONS.STOCK_TRANSACTIONS),
          where('relatedStudentId', '==', studentId)
        )
      ),
      getDocs(query(collection(db, COLLECTIONS.DISCOUNTS), where('studentId', '==', studentId))),
    ])

    const payments = paymentsSnap.docs.map(
      (doc) => ({ id: doc.id, ...doc.data() }) as StudentPayment
    )

    // Fetch payment items for all payments
    let paymentItems: PaymentItem[] = []
    if (payments.length > 0) {
      const paymentIds = payments.map((p) => p.id)
      // Firestore 'in' query supports max 30 items, chunk if needed
      const chunks = []
      for (let i = 0; i < paymentIds.length; i += 30) {
        chunks.push(paymentIds.slice(i, i + 30))
      }

      for (const chunk of chunks) {
        const itemsSnap = await getDocs(
          query(collection(db, COLLECTIONS.PAYMENT_ITEMS), where('paymentId', 'in', chunk))
        )
        paymentItems = paymentItems.concat(
          itemsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as PaymentItem)
        )
      }
    }

    return {
      student,
      payments,
      paymentItems,
      stockTransactions: stockTransactionsSnap.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() }) as StockTransaction
      ),
      discounts: discountsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Discount),
    }
  }

  /**
   * Generate PDF from child data
   */
  const generatePDF = async (data: ChildDataExport) => {
    const jsPDF = await loadJsPDF()
    const doc = new jsPDF()
    const { student, payments, paymentItems, stockTransactions, discounts } = data

    // Header
    doc.setFillColor(109, 40, 217)
    doc.rect(0, 0, 210, 30, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Spravka za lichni danni', 105, 12, { align: 'center' })

    doc.setFontSize(12)
    doc.setFont('helvetica', 'normal')
    doc.text('Obrazovatelen Tsentar Svetlinki', 105, 22, { align: 'center' })

    doc.setTextColor(0, 0, 0)

    // Student Info Section
    let yPos = 40
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('1. Lichni Danni', 14, yPos)

    yPos += 8
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')

    const studentInfo = [
      ['Ime:', student.name],
      ['Data na razhdane:', formatDate(student.dateOfBirth) || 'Ne e posochena'],
      ['Grupa:', student.group || 'Ne e zadadena'],
      ['Status:', student.status === 'active' ? 'Aktiven' : 'Neaktiven'],
      ['Tip obuchenie:', student.studyType || 'Standartno'],
      ['Mesechna taksa:', formatCurrency(student.fee || 0)],
      ['Registriran:', formatDate(student.createdAt)],
    ]

    studentInfo.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold')
      doc.text(label, 14, yPos)
      doc.setFont('helvetica', 'normal')
      doc.text(value, 55, yPos)
      yPos += 6
    })

    // Payments Section
    yPos += 10
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('2. Plashtaniya', 14, yPos)
    yPos += 5

    if (payments.length > 0) {
      const paymentData = payments.map((p) => [
        formatDate(p.date),
        p.article || 'Mesechna taksa',
        formatCurrency(p.amount),
        p.method,
        p.receiptNumber || '-',
      ])

      // @ts-expect-error - autoTable is dynamically imported
      doc.autoTable({
        startY: yPos,
        head: [['Data', 'Artikul', 'Suma', 'Metod', 'Dokument']],
        body: paymentData,
        theme: 'striped',
        headStyles: { fillColor: [109, 40, 217] },
        styles: { fontSize: 8 },
      })

      yPos = (doc as any).lastAutoTable.finalY + 5

      // Payment Items (detailed breakdown)
      if (paymentItems.length > 0) {
        doc.setFontSize(10)
        doc.setFont('helvetica', 'italic')
        doc.text('Detayli po artikuli:', 14, yPos)
        yPos += 3

        const itemsData = paymentItems.map((item) => [
          item.article,
          item.quantity.toString(),
          formatCurrency(item.unitPrice),
          formatCurrency(item.totalPrice),
        ])

        // @ts-expect-error - autoTable is dynamically imported
        doc.autoTable({
          startY: yPos,
          head: [['Artikul', 'Br.', 'Ed. tsena', 'Obshto']],
          body: itemsData,
          theme: 'striped',
          headStyles: { fillColor: [150, 100, 200] },
          styles: { fontSize: 7 },
        })

        yPos = (doc as any).lastAutoTable.finalY + 10
      } else {
        yPos += 5
      }
    } else {
      doc.setFontSize(10)
      doc.setFont('helvetica', 'italic')
      doc.text('Nyama registrirani plashtaniya', 14, yPos + 5)
      yPos += 15
    }

    // Check if we need a new page
    if (yPos > 250) {
      doc.addPage()
      yPos = 20
    }

    // Stock Transactions Section (Inventory)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('3. Pokupki ot Sklad', 14, yPos)
    yPos += 5

    if (stockTransactions.length > 0) {
      const stockData = stockTransactions.map((s) => [
        formatDate(s.createdAt),
        s.inventoryItemName,
        s.quantity.toString(),
        formatCurrency(s.totalPrice),
        s.reason,
      ])

      // @ts-expect-error - autoTable is dynamically imported
      doc.autoTable({
        startY: yPos,
        head: [['Data', 'Artikul', 'Br.', 'Suma', 'Prichina']],
        body: stockData,
        theme: 'striped',
        headStyles: { fillColor: [109, 40, 217] },
        styles: { fontSize: 8 },
      })

      yPos = (doc as any).lastAutoTable.finalY + 10
    } else {
      doc.setFontSize(10)
      doc.setFont('helvetica', 'italic')
      doc.text('Nyama pokupki ot sklad', 14, yPos + 5)
      yPos += 15
    }

    // Check if we need a new page
    if (yPos > 250) {
      doc.addPage()
      yPos = 20
    }

    // Discounts Section
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('4. Otstupki', 14, yPos)
    yPos += 5

    if (discounts.length > 0) {
      const discountData = discounts.map((d) => [
        d.type === 'Процент' ? 'Protsent' : 'Fiksirana suma',
        d.type === 'Процент' ? `${d.value}%` : formatCurrency(d.value),
        d.reason,
        d.isActive ? 'Aktivna' : 'Neaktivna',
        `${formatDate(d.startDate)} - ${formatDate(d.endDate)}`,
      ])

      // @ts-expect-error - autoTable is dynamically imported
      doc.autoTable({
        startY: yPos,
        head: [['Tip', 'Stoynost', 'Prichina', 'Status', 'Period']],
        body: discountData,
        theme: 'striped',
        headStyles: { fillColor: [109, 40, 217] },
        styles: { fontSize: 8 },
      })

      yPos = (doc as any).lastAutoTable.finalY + 10
    } else {
      doc.setFontSize(10)
      doc.setFont('helvetica', 'italic')
      doc.text('Nyama registrirani otstupki', 14, yPos + 5)
      yPos += 15
    }

    // GDPR Footer
    yPos += 10
    if (yPos > 260) {
      doc.addPage()
      yPos = 20
    }

    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.text('Vashite prava po GDPR:', 14, yPos)

    yPos += 7
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')

    const gdprRights = [
      '- Pravo na dostup do dannite',
      '- Pravo na korekciya na greshni danni',
      '- Pravo na iztrivane (pravo da budesh zabraven)',
      '- Pravo na prenosimost na dannite',
    ]

    gdprRights.forEach((right) => {
      doc.text(right, 14, yPos)
      yPos += 5
    })

    // Generation date
    yPos += 5
    doc.setFontSize(8)
    doc.setFont('helvetica', 'italic')
    doc.text(`Generirano: ${formatDate(new Date(), 'dd.MM.yyyy HH:mm')}`, 14, yPos)

    // Save
    const fileName = `Danni_${student.name.replace(/\s+/g, '_')}_${formatDate(new Date(), 'yyyy-MM-dd')}.pdf`
    doc.save(fileName)
  }

  /**
   * Export child data to PDF
   */
  const exportChildData = async (student: Student) => {
    setIsExporting(true)
    setError(null)

    try {
      const data = await fetchChildData(student)
      await generatePDF(data)
    } catch (err) {
      console.error('Error exporting child data:', err)
      setError('Greshka pri eksportirane na dannite')
      throw err
    } finally {
      setIsExporting(false)
    }
  }

  /**
   * Get summary of collected data (for preview)
   */
  const getDataSummary = async (student: Student) => {
    try {
      const data = await fetchChildData(student)
      return {
        paymentsCount: data.payments.length,
        stockTransactionsCount: data.stockTransactions.length,
        discountsCount: data.discounts.length,
      }
    } catch (err) {
      console.error('Error getting data summary:', err)
      return null
    }
  }

  return {
    exportChildData,
    getDataSummary,
    isExporting,
    error,
  }
}
