import {
  Student,
  Payment,
  Expense,
  Parent,
  Invoice,
  Attendance,
  InventoryItem,
  Discount,
  Group,
} from '@/types'
import { formatDate, formatCurrency } from './formatters'

// Lazy load XLSX only when export is called (saves 724KB from initial bundle)
const loadXLSX = () => import('xlsx')

export async function exportStudentsToExcel(students: Student[]) {
  const XLSX = await loadXLSX()
  const data = students?.map((student) => ({
    Име: student?.name,
    Група: student?.group,
    'Тип обучение': student?.studyType,
    'Такса (BGN)': student?.fee,
    'Такса (EUR)': student?.feeEUR,
    Падеж: formatDate(student?.dueDate),
    Статус: student.status === 'active' ? 'Активен' : 'Неактивен',
    Бележки: student?.notes || '',
    Създаден: formatDate(student?.createdAt),
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Ученици')

  // Auto-size columns
  const maxWidth = 50
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Ученици_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportPaymentsToExcel(payments: Payment[]) {
  const XLSX = await loadXLSX()
  const data = payments?.map((payment) => ({
    Ученик: payment?.studentName,
    'Сума (BGN)': payment?.amount,
    'Сума (EUR)': payment?.amountEUR,
    Артикул: payment?.item || 'Месечна такса',
    Метод: payment?.method,
    Дата: formatDate(payment?.date),
    'Документ №': payment?.documentNumber || '',
    Бележки: payment?.notes || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Плащания')

  // Add totals row
  const totals = {
    Ученик: 'ОБЩО:',
    'Сума (BGN)': payments?.reduce((sum, p) => sum + p?.amount, 0).toFixed(2),
    'Сума (EUR)': payments?.reduce((sum, p) => sum + (p?.amountEUR || 0), 0).toFixed(2),
  }
  XLSX?.utils?.sheet_add_json(ws, [totals], { origin: -1, skipHeader: true })

  // Auto-size columns
  const maxWidth = 40
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Плащания_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportExpensesToExcel(expenses: Expense[]) {
  const XLSX = await loadXLSX()
  const data = expenses?.map((expense) => ({
    Дата: formatDate(expense?.date),
    Категория: expense?.category,
    'Сума (BGN)': expense?.amount,
    Описание: expense?.description,
    'Фактура №': expense?.receiptNumber || '',
    'Създаден от': expense?.createdBy,
    Бележки: expense?.notes || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Разходи')

  // Add totals row
  const totals = {
    Дата: 'ОБЩО:',
    Категория: '',
    'Сума (BGN)': expenses?.reduce((sum, e) => sum + e?.amount, 0).toFixed(2),
  }
  XLSX?.utils?.sheet_add_json(ws, [totals], { origin: -1, skipHeader: true })

  // Auto-size columns
  const maxWidth = 50
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Разходи_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportParentsToExcel(parents: Parent[]) {
  const XLSX = await loadXLSX()
  const data = parents?.map((parent) => ({
    Име: parent?.name,
    Телефон: parent?.phone,
    'Втори телефон': parent?.phone2 || '',
    Имейл: parent?.email || '',
    Адрес: parent?.address || '',
    Град: parent?.city || '',
    Родство: parent?.relationship || '',
    'Метод на плащане': parent?.paymentMethod || '',
    Фирма: parent?.companyName || '',
    ЕИК: parent?.companyVAT || '',
    'Брой деца': parent?.studentIds.length,
    Бележки: parent?.notes || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Родители')

  // Auto-size columns
  const maxWidth = 50
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Родители_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportInvoicesToExcel(invoices: Invoice[]) {
  const XLSX = await loadXLSX()
  const data = invoices?.map((invoice) => ({
    Номер: invoice?.invoiceNumber,
    Тип: invoice?.type,
    Клиент: invoice?.clientName,
    ЕИК: invoice?.clientVAT || '',
    Дата: formatDate(invoice?.issueDate),
    Падеж: invoice?.dueDate ? formatDate(invoice?.dueDate) : '',
    'Сума без ДДС': invoice?.subtotal.toFixed(2),
    ДДС: invoice?.vatAmount.toFixed(2),
    Общо: invoice?.total.toFixed(2),
    Статус: invoice?.isPaid ? 'Платена' : 'Неплатена',
    Метод: invoice?.paymentMethod,
    Бележки: invoice?.notes || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Фактури')

  // Add totals row
  const totals = {
    Номер: 'ОБЩО:',
    Тип: '',
    Клиент: '',
    ЕИК: '',
    Дата: '',
    Падеж: '',
    'Сума без ДДС': invoices?.reduce((sum, i) => sum + i?.subtotal, 0).toFixed(2),
    ДДС: invoices?.reduce((sum, i) => sum + i?.vatAmount, 0).toFixed(2),
    Общо: invoices?.reduce((sum, i) => sum + i?.total, 0).toFixed(2),
  }
  XLSX?.utils?.sheet_add_json(ws, [totals], { origin: -1, skipHeader: true })

  // Auto-size columns
  const maxWidth = 40
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Фактури_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportAttendanceToExcel(attendance: Attendance[]) {
  const XLSX = await loadXLSX()
  const data = attendance?.map((record) => ({
    Дата: formatDate(record?.date),
    Ученик: record?.studentName,
    Статус:
      record.status === 'present'
        ? 'Присъства'
        : record.status === 'absent'
          ? 'Отсъства'
          : record.status === 'late'
            ? 'Закъснение'
            : 'Извинен',
    Бележки: record?.notes || '',
    'Записано от': record?.createdBy,
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Присъствия')

  // Auto-size columns
  const maxWidth = 50
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Присъствия_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportInventoryToExcel(inventory: InventoryItem[]) {
  const XLSX = await loadXLSX()
  const data = inventory?.map((item) => ({
    SKU: item?.sku,
    Име: item?.name,
    Категория: item?.category,
    Количество: item?.currentStock,
    'Мин. количество': item?.minimumStock,
    'Входна цена': item?.purchasePrice.toFixed(2),
    'Продажна цена': item?.salePrice.toFixed(2),
    'Обща стойност': (item?.currentStock * item?.salePrice).toFixed(2),
    Доставчик: item?.supplier || '',
    Локация: item?.location || '',
    Статус: item?.isActive ? 'Активен' : 'Неактивен',
    Описание: item?.description || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Склад')

  // Add totals row
  const totals = {
    SKU: 'ОБЩО:',
    Име: '',
    Категория: '',
    Количество: inventory?.reduce((sum, i) => sum + i?.currentStock, 0),
    'Мин. количество': '',
    'Входна цена': '',
    'Продажна цена': '',
    'Обща стойност': inventory
      ?.reduce((sum, i) => sum + i?.currentStock * i?.salePrice, 0)
      .toFixed(2),
  }
  XLSX?.utils?.sheet_add_json(ws, [totals], { origin: -1, skipHeader: true })

  // Auto-size columns
  const maxWidth = 40
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Склад_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportDiscountsToExcel(discounts: Discount[]) {
  const XLSX = await loadXLSX()
  const data = discounts?.map((discount) => ({
    Ученик: discount?.studentName,
    Тип: discount?.type,
    Стойност:
      discount?.type === 'Процент' ? `${discount?.value}%` : `${discount?.value.toFixed(2)} лв.`,
    Причина: discount?.reason,
    'Начална дата': formatDate(discount?.startDate),
    'Крайна дата': formatDate(discount?.endDate),
    Статус: discount?.isActive ? 'Активна' : 'Неактивна',
    Създадена: formatDate(discount?.createdAt),
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Отстъпки')

  // Auto-size columns
  const maxWidth = 40
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Отстъпки_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}

export async function exportGroupsToExcel(groups: Group[]) {
  const XLSX = await loadXLSX()
  const data = groups?.map((group) => ({
    Име: group?.name,
    Предмет: group?.subject || '',
    Учител: group?.teacherName || '',
    Ниво: group?.level || '',
    'Цена (BGN)': group?.price.toFixed(2),
    'Цена (EUR)': group?.priceEUR?.toFixed(2) || '',
    Капацитет: group?.capacity || '',
    'Текущи ученици': group?.currentStudents,
    График:
      group?.schedule?.map((s) => `${s?.dayOfWeek} ${s?.startTime}-${s?.endTime}`).join(', ') || '',
    Статус:
      group?.status === 'active'
        ? 'Активна'
        : group?.status === 'inactive'
          ? 'Неактивна'
          : 'Архивирана',
    Описание: group?.description || '',
  }))

  const ws = XLSX?.utils.json_to_sheet(data)
  const wb = XLSX?.utils.book_new()
  XLSX?.utils.book_append_sheet(wb, ws, 'Групи')

  // Auto-size columns
  const maxWidth = 50
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math?.min(
      Math?.max(key?.length, ...data?.map((row: any) => String(row[key] || '').length)),
      maxWidth
    ),
  }))
  ws['!cols'] = colWidths

  XLSX?.writeFile(wb, `Групи_${formatDate(new Date(), 'yyyy-MM-dd')}.xlsx`)
}
