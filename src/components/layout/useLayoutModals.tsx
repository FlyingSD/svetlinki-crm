import { useState, lazy, Suspense } from 'react'
import type { Student } from '@/types'

const StudentModal = lazy(() => import('../StudentModal'))
const PaymentModal = lazy(() => import('../PaymentModal'))
const HomeworkModal = lazy(() => import('../HomeworkModal'))
const EventModal = lazy(() => import('../EventModal'))
const ExpenseModal = lazy(() => import('../ExpenseModal'))
const InventoryModal = lazy(() => import('../InventoryModal'))
const GroupModal = lazy(() => import('../GroupModal'))
const ParentModal = lazy(() => import('../ParentModal'))
const DiscountModal = lazy(() => import('../DiscountModal'))
const StudentProfileModal = lazy(() => import('../StudentProfileModal'))

export function useLayoutModals() {
  const [studentModalOpen, setStudentModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [homeworkModalOpen, setHomeworkModalOpen] = useState(false)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [inventoryModalOpen, setInventoryModalOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [parentModalOpen, setParentModalOpen] = useState(false)
  const [discountModalOpen, setDiscountModalOpen] = useState(false)

  return {
    studentModalOpen,
    setStudentModalOpen,
    paymentModalOpen,
    setPaymentModalOpen,
    homeworkModalOpen,
    setHomeworkModalOpen,
    eventModalOpen,
    setEventModalOpen,
    expenseModalOpen,
    setExpenseModalOpen,
    inventoryModalOpen,
    setInventoryModalOpen,
    groupModalOpen,
    setGroupModalOpen,
    parentModalOpen,
    setParentModalOpen,
    discountModalOpen,
    setDiscountModalOpen,
  }
}

interface LayoutModalsProps {
  modals: ReturnType<typeof useLayoutModals>
  selectedStudent: Student | null
  onCloseStudentProfile: () => void
  onEditStudent: () => void
  onPayStudent: () => void
}

export function LayoutModals({
  modals,
  selectedStudent,
  onCloseStudentProfile,
  onEditStudent,
  onPayStudent,
}: LayoutModalsProps) {
  return (
    <Suspense fallback={null}>
      {modals.studentModalOpen && (
        <StudentModal onClose={() => modals.setStudentModalOpen(false)} />
      )}

      {modals.paymentModalOpen && (
        <PaymentModal onClose={() => modals.setPaymentModalOpen(false)} />
      )}

      {modals.homeworkModalOpen && (
        <HomeworkModal onClose={() => modals.setHomeworkModalOpen(false)} />
      )}

      {modals.eventModalOpen && <EventModal onClose={() => modals.setEventModalOpen(false)} />}

      {modals.expenseModalOpen && (
        <ExpenseModal onClose={() => modals.setExpenseModalOpen(false)} />
      )}

      {modals.inventoryModalOpen && (
        <InventoryModal onClose={() => modals.setInventoryModalOpen(false)} />
      )}

      {modals.groupModalOpen && <GroupModal onClose={() => modals.setGroupModalOpen(false)} />}

      {modals.parentModalOpen && <ParentModal onClose={() => modals.setParentModalOpen(false)} />}

      {modals.discountModalOpen && (
        <DiscountModal onClose={() => modals.setDiscountModalOpen(false)} />
      )}

      {selectedStudent && (
        <StudentProfileModal
          student={selectedStudent}
          onClose={onCloseStudentProfile}
          onEdit={onEditStudent}
          onPay={onPayStudent}
        />
      )}
    </Suspense>
  )
}
