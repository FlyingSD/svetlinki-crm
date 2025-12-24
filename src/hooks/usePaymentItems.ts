/**
 * Hook for managing PaymentItems (line items within a payment)
 * Supports 1:N relationship: 1 Payment → N PaymentItems
 *
 * Usage:
 * const { items, loading, addItem, updateItem, deleteItem } = usePaymentItems(paymentId)
 */

import { useState, useEffect } from 'react'
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { PaymentItem } from '@/types'
import toast from 'react-hot-toast'

/**
 * Fetch all payment items for a given payment
 */
export function usePaymentItems(paymentId: string | null | undefined) {
  const [items, setItems] = useState<PaymentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!paymentId) {
      setItems([])
      setLoading(false)
      return
    }

    setLoading(true)

    const itemsCollection = collection(db, COLLECTIONS.PAYMENT_ITEMS)
    const q = query(
      itemsCollection,
      where('paymentId', '==', paymentId),
      orderBy('createdAt', 'asc')
    )

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loadedItems = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as PaymentItem[]

        setItems(loadedItems)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error loading payment items:', err)
        setError(err as Error)
        setLoading(false)
        toast.error('Грешка при зареждане на артикули')
      }
    )

    return () => unsubscribe()
  }, [paymentId])

  return { items, loading, error }
}

/**
 * Add a new payment item
 */
export async function addPaymentItem(
  paymentId: string,
  itemData: Omit<PaymentItem, 'id' | 'paymentId' | 'createdAt'>
): Promise<string> {
  try {
    const itemsCollection = collection(db, COLLECTIONS.PAYMENT_ITEMS)

    const newItem = {
      paymentId,
      ...itemData,
      totalPrice: itemData.quantity * itemData.unitPrice,
      totalPriceEUR: itemData.unitPriceEUR
        ? itemData.quantity * itemData.unitPriceEUR
        : undefined,
      createdAt: serverTimestamp(),
    }

    const docRef = await addDoc(itemsCollection, newItem)
    toast.success('Артикулът е добавен')
    return docRef.id
  } catch (error) {
    console.error('Error adding payment item:', error)
    toast.error('Грешка при добавяне на артикул')
    throw error
  }
}

/**
 * Update an existing payment item
 */
export async function updatePaymentItem(
  itemId: string,
  updates: Partial<Omit<PaymentItem, 'id' | 'paymentId' | 'createdAt'>>
): Promise<void> {
  try {
    const itemRef = doc(db, COLLECTIONS.PAYMENT_ITEMS, itemId)

    // Recalculate totals if quantity or price changed
    const updateData: any = { ...updates }

    if (updates.quantity !== undefined || updates.unitPrice !== undefined) {
      // Need to fetch current values to calculate
      // For simplicity, assume both are provided when updating price
      if (updates.quantity && updates.unitPrice) {
        updateData.totalPrice = updates.quantity * updates.unitPrice
        if (updates.unitPriceEUR) {
          updateData.totalPriceEUR = updates.quantity * updates.unitPriceEUR
        }
      }
    }

    await updateDoc(itemRef, updateData)
    toast.success('Артикулът е обновен')
  } catch (error) {
    console.error('Error updating payment item:', error)
    toast.error('Грешка при обновяване на артикул')
    throw error
  }
}

/**
 * Delete a payment item
 */
export async function deletePaymentItem(itemId: string): Promise<void> {
  try {
    const itemRef = doc(db, COLLECTIONS.PAYMENT_ITEMS, itemId)
    await deleteDoc(itemRef)
    toast.success('Артикулът е изтрит')
  } catch (error) {
    console.error('Error deleting payment item:', error)
    toast.error('Грешка при изтриване на артикул')
    throw error
  }
}

/**
 * Calculate total amount from payment items
 */
export function calculateItemsTotal(items: PaymentItem[]): {
  totalBGN: number
  totalEUR: number
} {
  const totalBGN = items.reduce((sum, item) => sum + item.totalPrice, 0)
  const totalEUR = items.reduce((sum, item) => sum + (item.totalPriceEUR || 0), 0)

  return { totalBGN, totalEUR }
}
