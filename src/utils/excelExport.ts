/**
 * Excel Export Utilities using ExcelJS
 *
 * 🔒 SECURITY: Replaced xlsx library (HIGH severity vulnerabilities) with exceljs.
 * ⚡ PERFORMANCE: Dynamic import - ExcelJS (~1.4MB) loads only when needed.
 */

import {
  Student,
  StudentPayment,
  Expense,
  Parent,
  Invoice,
  Attendance,
  InventoryItem,
  Discount,
  Group,
} from '@/types'
import { formatDate } from './formatters'
import { getStudentGroups } from '@/hooks/studentHelpers'
import type ExcelJS from 'exceljs'

/**
 * Sanitize cell value to prevent CSV/Excel formula injection.
 * Cells starting with =, +, -, @, \t, \r can be interpreted as formulas by Excel.
 */
function sanitizeCell(value: string): string {
  if (!value) {
    return value
  }
  if (/^[=+\-@\t\r]/.test(value)) {
    return "'" + value
  }
  return value
}

// Lazy load ExcelJS only when export is triggered (saves ~1.4MB initial bundle)
let excelJSModule: typeof import('exceljs') | null = null

async function getExcelJS(): Promise<typeof import('exceljs')> {
  if (!excelJSModule) {
    excelJSModule = await import('exceljs')
  }
  return excelJSModule
}

/**
 * Create a new workbook with standard metadata
 */
export async function createWorkbook(): Promise<ExcelJS.Workbook> {
  const ExcelJS = await getExcelJS()
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Светлинки CRM'
  workbook.created = new Date()
  return workbook
}

/**
 * Helper function to download workbook as Excel file
 */
export async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Helper function to style header row
 */
export function styleHeaderRow(worksheet: ExcelJS.Worksheet) {
  const headerRow = worksheet.getRow(1)
  headerRow.font = { bold: true }
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' },
  }
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
}

/**
 * Helper function to add totals row with styling
 */
export function addTotalsRow(worksheet: ExcelJS.Worksheet, totals: Record<string, unknown>) {
  const row = worksheet.addRow(totals)
  row.font = { bold: true }
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF5F5F5' },
  }
}

export async function exportStudentsToExcel(students: Student[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Ученици')

  worksheet.columns = [
    { header: 'Име', key: 'name', width: 25 },
    { header: 'Група', key: 'group', width: 20 },
    { header: 'Тип обучение', key: 'studyType', width: 15 },
    { header: 'Такса (BGN)', key: 'fee', width: 12 },
    { header: 'Такса (EUR)', key: 'feeEUR', width: 12 },
    { header: 'Падеж', key: 'dueDate', width: 15 },
    { header: 'Статус', key: 'status', width: 12 },
    { header: 'Бележки', key: 'notes', width: 30 },
    { header: 'Създаден', key: 'createdAt', width: 15 },
  ]

  styleHeaderRow(worksheet)

  students.forEach((student) => {
    worksheet.addRow({
      name: sanitizeCell(student?.name),
      group: sanitizeCell(getStudentGroups(student).join(', ') || 'Няма'),
      studyType: sanitizeCell(student?.studyType),
      fee: student?.fee,
      feeEUR: student?.feeEUR,
      dueDate: formatDate(student?.dueDate),
      status: student.status === 'active' ? 'Активен' : 'Неактивен',
      notes: sanitizeCell(student?.notes || ''),
      createdAt: formatDate(student?.createdAt),
    })
  })

  await downloadWorkbook(workbook, `Ученици_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportPaymentsToExcel(payments: StudentPayment[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Плащания')

  worksheet.columns = [
    { header: 'Ученик', key: 'studentName', width: 25 },
    { header: 'Сума (BGN)', key: 'amount', width: 12 },
    { header: 'Сума (EUR)', key: 'amountEUR', width: 12 },
    { header: 'Артикул', key: 'item', width: 20 },
    { header: 'Метод', key: 'method', width: 12 },
    { header: 'Дата', key: 'date', width: 15 },
    { header: 'Документ №', key: 'documentNumber', width: 15 },
    { header: 'Бележки', key: 'notes', width: 30 },
  ]

  styleHeaderRow(worksheet)

  payments.forEach((payment) => {
    worksheet.addRow({
      studentName: sanitizeCell(payment?.studentName),
      amount: payment?.amount,
      amountEUR: payment?.amountEUR,
      item: sanitizeCell(payment?.item || 'Месечна такса'),
      method: sanitizeCell(payment?.method),
      date: formatDate(payment?.date),
      documentNumber: sanitizeCell(payment?.documentNumber || ''),
      notes: sanitizeCell(payment?.notes || ''),
    })
  })

  // Add totals row
  addTotalsRow(worksheet, {
    studentName: 'ОБЩО:',
    amount: payments?.reduce((sum, p) => sum + p?.amount, 0).toFixed(2),
    amountEUR: payments?.reduce((sum, p) => sum + (p?.amountEUR || 0), 0).toFixed(2),
  })

  await downloadWorkbook(workbook, `Плащания_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportExpensesToExcel(expenses: Expense[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Разходи')

  worksheet.columns = [
    { header: 'Дата', key: 'date', width: 15 },
    { header: 'Категория', key: 'category', width: 20 },
    { header: 'Сума (BGN)', key: 'amount', width: 12 },
    { header: 'Описание', key: 'description', width: 30 },
    { header: 'Фактура №', key: 'receiptNumber', width: 15 },
    { header: 'Създаден от', key: 'createdBy', width: 20 },
    { header: 'Бележки', key: 'notes', width: 30 },
  ]

  styleHeaderRow(worksheet)

  expenses.forEach((expense) => {
    worksheet.addRow({
      date: formatDate(expense?.date),
      category: sanitizeCell(expense?.category),
      amount: expense?.amount,
      description: sanitizeCell(expense?.description),
      receiptNumber: sanitizeCell(expense?.receiptNumber || ''),
      createdBy: sanitizeCell(expense?.createdBy),
      notes: sanitizeCell(expense?.notes || ''),
    })
  })

  // Add totals row
  addTotalsRow(worksheet, {
    date: 'ОБЩО:',
    category: '',
    amount: expenses?.reduce((sum, e) => sum + e?.amount, 0).toFixed(2),
  })

  await downloadWorkbook(workbook, `Разходи_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportParentsToExcel(parents: Parent[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Родители')

  worksheet.columns = [
    { header: 'Име', key: 'name', width: 25 },
    { header: 'Телефон', key: 'phone', width: 15 },
    { header: 'Втори телефон', key: 'phone2', width: 15 },
    { header: 'Имейл', key: 'email', width: 25 },
    { header: 'Адрес', key: 'address', width: 30 },
    { header: 'Град', key: 'city', width: 15 },
    { header: 'Родство', key: 'relationship', width: 12 },
    { header: 'Метод на плащане', key: 'paymentMethod', width: 18 },
    { header: 'Фирма', key: 'companyName', width: 25 },
    { header: 'ЕИК', key: 'companyVAT', width: 15 },
    { header: 'Брой деца', key: 'childCount', width: 12 },
    { header: 'Бележки', key: 'notes', width: 30 },
  ]

  styleHeaderRow(worksheet)

  parents.forEach((parent) => {
    worksheet.addRow({
      name: sanitizeCell(parent?.name),
      phone: sanitizeCell(parent?.phone),
      phone2: sanitizeCell(parent?.phone2 || ''),
      email: sanitizeCell(parent?.email || ''),
      address: sanitizeCell(parent?.address || ''),
      city: sanitizeCell(parent?.city || ''),
      relationship: sanitizeCell(parent?.relationship || ''),
      paymentMethod: sanitizeCell(parent?.paymentMethod || ''),
      companyName: sanitizeCell(parent?.companyName || ''),
      companyVAT: sanitizeCell(parent?.companyVAT || ''),
      childCount: parent?.studentIds.length,
      notes: sanitizeCell(parent?.notes || ''),
    })
  })

  await downloadWorkbook(workbook, `Родители_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportInvoicesToExcel(invoices: Invoice[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Фактури')

  worksheet.columns = [
    { header: 'Номер', key: 'invoiceNumber', width: 15 },
    { header: 'Тип', key: 'type', width: 12 },
    { header: 'Клиент', key: 'clientName', width: 25 },
    { header: 'ЕИК', key: 'clientVAT', width: 15 },
    { header: 'Дата', key: 'issueDate', width: 15 },
    { header: 'Падеж', key: 'dueDate', width: 15 },
    { header: 'Сума без ДДС', key: 'subtotal', width: 15 },
    { header: 'ДДС', key: 'vatAmount', width: 12 },
    { header: 'Общо', key: 'total', width: 12 },
    { header: 'Статус', key: 'isPaid', width: 12 },
    { header: 'Метод', key: 'paymentMethod', width: 12 },
    { header: 'Бележки', key: 'notes', width: 30 },
  ]

  styleHeaderRow(worksheet)

  invoices.forEach((invoice) => {
    worksheet.addRow({
      invoiceNumber: sanitizeCell(invoice?.invoiceNumber),
      type: sanitizeCell(invoice?.type),
      clientName: sanitizeCell(invoice?.clientName),
      clientVAT: sanitizeCell(invoice?.clientVAT || ''),
      issueDate: formatDate(invoice?.issueDate),
      dueDate: invoice?.dueDate ? formatDate(invoice?.dueDate) : '',
      subtotal: invoice?.subtotal.toFixed(2),
      vatAmount: invoice?.vatAmount.toFixed(2),
      total: invoice?.total.toFixed(2),
      isPaid: invoice?.isPaid ? 'Платена' : 'Неплатена',
      paymentMethod: sanitizeCell(invoice?.paymentMethod),
      notes: sanitizeCell(invoice?.notes || ''),
    })
  })

  // Add totals row
  addTotalsRow(worksheet, {
    invoiceNumber: 'ОБЩО:',
    subtotal: invoices?.reduce((sum, i) => sum + i?.subtotal, 0).toFixed(2),
    vatAmount: invoices?.reduce((sum, i) => sum + i?.vatAmount, 0).toFixed(2),
    total: invoices?.reduce((sum, i) => sum + i?.total, 0).toFixed(2),
  })

  await downloadWorkbook(workbook, `Фактури_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportAttendanceToExcel(attendance: Attendance[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Присъствия')

  worksheet.columns = [
    { header: 'Дата', key: 'date', width: 15 },
    { header: 'Ученик', key: 'studentName', width: 25 },
    { header: 'Статус', key: 'status', width: 15 },
    { header: 'Бележки', key: 'notes', width: 30 },
    { header: 'Записано от', key: 'createdBy', width: 20 },
  ]

  styleHeaderRow(worksheet)

  attendance.forEach((record) => {
    const statusText =
      record.status === 'present'
        ? 'Присъства'
        : record.status === 'absent'
          ? 'Отсъства'
          : record.status === 'late'
            ? 'Закъснение'
            : 'Извинен'

    worksheet.addRow({
      date: formatDate(record?.date),
      studentName: sanitizeCell(record?.studentName),
      status: statusText,
      notes: sanitizeCell(record?.notes || ''),
      createdBy: sanitizeCell(record?.createdBy),
    })
  })

  await downloadWorkbook(workbook, `Присъствия_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportInventoryToExcel(inventory: InventoryItem[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Склад')

  worksheet.columns = [
    { header: 'SKU', key: 'sku', width: 15 },
    { header: 'Име', key: 'name', width: 25 },
    { header: 'Категория', key: 'category', width: 15 },
    { header: 'Количество', key: 'currentStock', width: 12 },
    { header: 'Мин. количество', key: 'minimumStock', width: 15 },
    { header: 'Входна цена', key: 'purchasePrice', width: 12 },
    { header: 'Продажна цена', key: 'salePrice', width: 15 },
    { header: 'Обща стойност', key: 'totalValue', width: 15 },
    { header: 'Доставчик', key: 'supplier', width: 20 },
    { header: 'Локация', key: 'location', width: 15 },
    { header: 'Статус', key: 'isActive', width: 12 },
    { header: 'Описание', key: 'description', width: 30 },
  ]

  styleHeaderRow(worksheet)

  inventory.forEach((item) => {
    worksheet.addRow({
      sku: sanitizeCell(item?.sku),
      name: sanitizeCell(item?.name),
      category: sanitizeCell(item?.category),
      currentStock: item?.currentStock,
      minimumStock: item?.minimumStock,
      purchasePrice: item?.purchasePrice.toFixed(2),
      salePrice: item?.salePrice.toFixed(2),
      totalValue: (item?.currentStock * item?.salePrice).toFixed(2),
      supplier: sanitizeCell(item?.supplier || ''),
      location: sanitizeCell(item?.location || ''),
      isActive: item?.isActive ? 'Активен' : 'Неактивен',
      description: sanitizeCell(item?.description || ''),
    })
  })

  // Add totals row
  addTotalsRow(worksheet, {
    sku: 'ОБЩО:',
    currentStock: inventory?.reduce((sum, i) => sum + i?.currentStock, 0),
    totalValue: inventory?.reduce((sum, i) => sum + i?.currentStock * i?.salePrice, 0).toFixed(2),
  })

  await downloadWorkbook(workbook, `Склад_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportDiscountsToExcel(discounts: Discount[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Отстъпки')

  worksheet.columns = [
    { header: 'Ученик', key: 'studentName', width: 25 },
    { header: 'Тип', key: 'type', width: 12 },
    { header: 'Стойност', key: 'value', width: 12 },
    { header: 'Причина', key: 'reason', width: 30 },
    { header: 'Начална дата', key: 'startDate', width: 15 },
    { header: 'Крайна дата', key: 'endDate', width: 15 },
    { header: 'Статус', key: 'isActive', width: 12 },
    { header: 'Създадена', key: 'createdAt', width: 15 },
  ]

  styleHeaderRow(worksheet)

  discounts.forEach((discount) => {
    worksheet.addRow({
      studentName: sanitizeCell(discount?.studentName),
      type: sanitizeCell(discount?.type),
      value:
        discount?.type === 'Процент' ? `${discount?.value}%` : `${discount?.value.toFixed(2)} лв.`,
      reason: sanitizeCell(discount?.reason),
      startDate: formatDate(discount?.startDate),
      endDate: formatDate(discount?.endDate),
      isActive: discount?.isActive ? 'Активна' : 'Неактивна',
      createdAt: formatDate(discount?.createdAt),
    })
  })

  await downloadWorkbook(workbook, `Отстъпки_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportGroupsToExcel(groups: Group[]) {
  const workbook = await createWorkbook()
  const worksheet = workbook.addWorksheet('Групи')

  worksheet.columns = [
    { header: 'Име', key: 'name', width: 25 },
    { header: 'Предмет', key: 'subject', width: 15 },
    { header: 'Учител', key: 'teacherName', width: 20 },
    { header: 'Ниво', key: 'level', width: 12 },
    { header: 'Цена (BGN)', key: 'price', width: 12 },
    { header: 'Цена (EUR)', key: 'priceEUR', width: 12 },
    { header: 'Капацитет', key: 'capacity', width: 12 },
    { header: 'Текущи ученици', key: 'currentStudents', width: 15 },
    { header: 'График', key: 'schedule', width: 40 },
    { header: 'Статус', key: 'status', width: 12 },
    { header: 'Описание', key: 'description', width: 30 },
  ]

  styleHeaderRow(worksheet)

  groups.forEach((group) => {
    const statusText =
      group?.status === 'active'
        ? 'Активна'
        : group?.status === 'inactive'
          ? 'Неактивна'
          : 'Архивирана'

    worksheet.addRow({
      name: sanitizeCell(group?.name),
      subject: sanitizeCell(group?.subject || ''),
      teacherName: sanitizeCell(group?.teacherName || ''),
      level: sanitizeCell(group?.level || ''),
      price: group?.price.toFixed(2),
      priceEUR: group?.priceEUR?.toFixed(2) || '',
      capacity: group?.capacity || '',
      currentStudents: group?.currentStudents,
      schedule: sanitizeCell(
        group?.schedule?.map((s) => `${s?.dayOfWeek} ${s?.startTime}-${s?.endTime}`).join(', ') ||
          ''
      ),
      status: statusText,
      description: sanitizeCell(group?.description || ''),
    })
  })

  await downloadWorkbook(workbook, `Групи_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}
