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
    console.log('[GDPR Export] Fetching data for student:', studentId)

    let paymentsSnap, stockTransactionsSnap, discountsSnap

    try {
      console.log('[GDPR Export] Fetching payments...')
      paymentsSnap = await getDocs(
        query(collection(db, COLLECTIONS.PAYMENTS), where('studentId', '==', studentId))
      )
      console.log('[GDPR Export] Payments fetched:', paymentsSnap.docs.length)
    } catch (err) {
      console.error('[GDPR Export] PAYMENTS FAILED:', err)
      throw new Error(`Payments query failed: ${err}`)
    }

    try {
      console.log('[GDPR Export] Fetching stock_transactions...')
      stockTransactionsSnap = await getDocs(
        query(
          collection(db, COLLECTIONS.STOCK_TRANSACTIONS),
          where('relatedStudentId', '==', studentId)
        )
      )
      console.log('[GDPR Export] Stock transactions fetched:', stockTransactionsSnap.docs.length)
    } catch (err) {
      console.error('[GDPR Export] STOCK_TRANSACTIONS FAILED:', err)
      throw new Error(`Stock transactions query failed: ${err}`)
    }

    try {
      console.log('[GDPR Export] Fetching discounts...')
      discountsSnap = await getDocs(
        query(collection(db, COLLECTIONS.DISCOUNTS), where('studentId', '==', studentId))
      )
      console.log('[GDPR Export] Discounts fetched:', discountsSnap.docs.length)
    } catch (err) {
      console.error('[GDPR Export] DISCOUNTS FAILED:', err)
      throw new Error(`Discounts query failed: ${err}`)
    }

    const payments = paymentsSnap.docs.map(
      (doc) => ({ id: doc.id, ...doc.data() }) as StudentPayment
    )

    // Fetch payment items for all payments
    let paymentItems: PaymentItem[] = []
    if (payments.length > 0) {
      console.log('[GDPR Export] Fetching paymentItems for', payments.length, 'payments...')
      const paymentIds = payments.map((p) => p.id)
      const chunks = []
      for (let i = 0; i < paymentIds.length; i += 30) {
        chunks.push(paymentIds.slice(i, i + 30))
      }

      try {
        for (const chunk of chunks) {
          const itemsSnap = await getDocs(
            query(collection(db, COLLECTIONS.PAYMENT_ITEMS), where('paymentId', 'in', chunk))
          )
          paymentItems = paymentItems.concat(
            itemsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as PaymentItem)
          )
        }
        console.log('[GDPR Export] PaymentItems fetched:', paymentItems.length)
      } catch (err) {
        console.error('[GDPR Export] PAYMENT_ITEMS FAILED:', err)
        throw new Error(`PaymentItems query failed: ${err}`)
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
   * Generate HTML content for PDF
   */
  const generateHTMLContent = (data: ChildDataExport): string => {
    const { student, payments, paymentItems, stockTransactions, discounts } = data

    const styles = `
      <style>
        * { font-family: 'Segoe UI', Arial, sans-serif; }
        body { padding: 20px; color: #333; }
        .header { background: linear-gradient(135deg, #6D28D9, #8B5CF6); color: white; padding: 20px; border-radius: 12px; text-align: center; margin-bottom: 24px; }
        .header h1 { margin: 0 0 8px 0; font-size: 24px; }
        .header p { margin: 0; opacity: 0.9; }
        .section { margin-bottom: 24px; }
        .section-title { font-size: 16px; font-weight: bold; color: #6D28D9; border-bottom: 2px solid #6D28D9; padding-bottom: 8px; margin-bottom: 16px; }
        .info-grid { display: grid; grid-template-columns: 140px 1fr; gap: 8px; }
        .info-label { font-weight: 600; color: #666; }
        .info-value { color: #333; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
        th { background: #6D28D9; color: white; padding: 10px 8px; text-align: left; }
        td { padding: 8px; border-bottom: 1px solid #e5e7eb; }
        tr:nth-child(even) { background: #f9fafb; }
        .empty-message { color: #999; font-style: italic; padding: 12px 0; }
        .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
        .footer-title { font-weight: bold; color: #6D28D9; margin-bottom: 8px; }
        .footer-list { list-style: none; padding: 0; margin: 0; }
        .footer-list li { padding: 4px 0; color: #666; }
        .generated { margin-top: 16px; font-size: 11px; color: #999; }
      </style>
    `

    const header = `
      <div class="header">
        <h1>Справка за лични данни</h1>
        <p>Образователен център "Светлинки"</p>
      </div>
    `

    const studentSection = `
      <div class="section">
        <div class="section-title">1. Лични данни</div>
        <div class="info-grid">
          <span class="info-label">Име:</span>
          <span class="info-value">${student.name || '-'}</span>
          <span class="info-label">Дата на раждане:</span>
          <span class="info-value">${formatDate(student.dateOfBirth) || 'Не е посочена'}</span>
          <span class="info-label">Група:</span>
          <span class="info-value">${student.group || 'Не е зададена'}</span>
          <span class="info-label">Статус:</span>
          <span class="info-value">${student.status === 'active' ? 'Активен' : 'Неактивен'}</span>
          <span class="info-label">Тип обучение:</span>
          <span class="info-value">${student.studyType || 'Стандартно'}</span>
          <span class="info-label">Месечна такса:</span>
          <span class="info-value">${formatCurrency(student.fee || 0)}</span>
          <span class="info-label">Регистриран:</span>
          <span class="info-value">${formatDate(student.createdAt) || '-'}</span>
        </div>
      </div>
    `

    const paymentsSection = `
      <div class="section">
        <div class="section-title">2. Плащания</div>
        ${
          payments.length > 0
            ? `
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Артикул</th>
                <th>Сума</th>
                <th>Метод</th>
                <th>Документ</th>
              </tr>
            </thead>
            <tbody>
              ${payments
                .map(
                  (p) => `
                <tr>
                  <td>${formatDate(p.date)}</td>
                  <td>${p.article || 'Месечна такса'}</td>
                  <td>${formatCurrency(p.amount)}</td>
                  <td>${p.method || '-'}</td>
                  <td>${p.receiptNumber || '-'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        `
            : '<p class="empty-message">Няма регистрирани плащания</p>'
        }
      </div>
    `

    const stockSection = `
      <div class="section">
        <div class="section-title">3. Покупки от склад</div>
        ${
          stockTransactions.length > 0
            ? `
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Артикул</th>
                <th>Бр.</th>
                <th>Сума</th>
                <th>Причина</th>
              </tr>
            </thead>
            <tbody>
              ${stockTransactions
                .map(
                  (s) => `
                <tr>
                  <td>${formatDate(s.createdAt)}</td>
                  <td>${s.inventoryItemName || '-'}</td>
                  <td>${s.quantity}</td>
                  <td>${formatCurrency(s.totalPrice)}</td>
                  <td>${s.reason || '-'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        `
            : '<p class="empty-message">Няма покупки от склад</p>'
        }
      </div>
    `

    const discountsSection = `
      <div class="section">
        <div class="section-title">4. Отстъпки</div>
        ${
          discounts.length > 0
            ? `
          <table>
            <thead>
              <tr>
                <th>Тип</th>
                <th>Стойност</th>
                <th>Причина</th>
                <th>Статус</th>
                <th>Период</th>
              </tr>
            </thead>
            <tbody>
              ${discounts
                .map(
                  (d) => `
                <tr>
                  <td>${d.type === 'Процент' ? 'Процент' : 'Фиксирана сума'}</td>
                  <td>${d.type === 'Процент' ? `${d.value}%` : formatCurrency(d.value)}</td>
                  <td>${d.reason || '-'}</td>
                  <td>${d.isActive ? 'Активна' : 'Неактивна'}</td>
                  <td>${formatDate(d.startDate)} - ${formatDate(d.endDate)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        `
            : '<p class="empty-message">Няма регистрирани отстъпки</p>'
        }
      </div>
    `

    const footer = `
      <div class="footer">
        <div class="footer-title">Вашите права по GDPR:</div>
        <ul class="footer-list">
          <li>• Право на достъп до данните</li>
          <li>• Право на корекция на грешни данни</li>
          <li>• Право на изтриване (право да бъдеш забравен)</li>
          <li>• Право на преносимост на данните</li>
        </ul>
        <p class="generated">Генерирано: ${formatDate(new Date(), 'dd.MM.yyyy HH:mm')}</p>
      </div>
    `

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          ${styles}
        </head>
        <body>
          ${header}
          ${studentSection}
          ${paymentsSection}
          ${stockSection}
          ${discountsSection}
          ${footer}
        </body>
      </html>
    `
  }

  /**
   * Generate PDF from child data using html2canvas + jsPDF directly
   * This approach is more reliable for Cyrillic text
   */
  const generatePDF = async (data: ChildDataExport) => {
    // Dynamically import libraries
    const html2canvas = (await import('html2canvas')).default
    const { default: jsPDF } = await import('jspdf')

    const htmlContent = generateHTMLContent(data)
    console.log('[GDPR Export] HTML content generated, length:', htmlContent.length)

    // Create an iframe for isolated rendering (more reliable than div)
    // Hidden off-screen but still rendered for html2canvas
    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.top = '0'
    iframe.style.left = '-9999px' // Off-screen to hide the flash
    iframe.style.width = '794px'
    iframe.style.height = '1123px'
    iframe.style.border = 'none'
    iframe.style.opacity = '0' // Invisible
    iframe.style.pointerEvents = 'none' // Don't block interactions
    iframe.style.background = 'white'
    document.body.appendChild(iframe)

    // Write content to iframe
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document
    if (!iframeDoc) {
      document.body.removeChild(iframe)
      throw new Error('Could not access iframe document')
    }

    iframeDoc.open()
    iframeDoc.write(htmlContent)
    iframeDoc.close()

    // Wait for content to render
    await new Promise((resolve) => setTimeout(resolve, 500))

    const fileName = `Данни_${data.student.name.replace(/\s+/g, '_')}_${formatDate(new Date(), 'yyyy-MM-dd')}.pdf`
    console.log('[GDPR Export] Starting PDF generation:', fileName)

    try {
      // Get the body of the iframe
      const content = iframeDoc.body

      console.log(
        '[GDPR Export] Content dimensions:',
        content.scrollWidth,
        'x',
        content.scrollHeight
      )

      // Capture with html2canvas
      const canvas = await html2canvas(content, {
        scale: 2,
        useCORS: true,
        logging: true,
        backgroundColor: '#ffffff',
        width: 794,
        height: content.scrollHeight,
        windowWidth: 794,
        windowHeight: content.scrollHeight,
      })

      console.log('[GDPR Export] Canvas created:', canvas.width, 'x', canvas.height)

      // Create PDF from canvas
      const imgData = canvas.toDataURL('image/jpeg', 0.95)
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })

      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = pdf.internal.pageSize.getHeight()
      const imgWidth = pdfWidth - 20 // 10mm margin on each side
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      // Add pages if content is longer than one page
      let heightLeft = imgHeight
      let position = 10 // Start 10mm from top
      let pageCount = 0

      while (heightLeft > 0) {
        if (pageCount > 0) {
          pdf.addPage()
          position = 10
        }

        pdf.addImage(
          imgData,
          'JPEG',
          10,
          position - pageCount * (pdfHeight - 20),
          imgWidth,
          imgHeight
        )
        heightLeft -= pdfHeight - 20
        pageCount++
      }

      console.log('[GDPR Export] PDF created with', pageCount, 'pages')

      // Save the PDF
      pdf.save(fileName)
      console.log('[GDPR Export] PDF saved successfully')
    } catch (err) {
      console.error('[GDPR Export] PDF generation error:', err)
      throw err
    } finally {
      // Clean up iframe
      document.body.removeChild(iframe)
    }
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
      setError('Грешка при експортиране на данните')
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
