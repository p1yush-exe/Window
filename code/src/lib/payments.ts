import { createOrder, verifyPayment } from './db'
import { openRazorpayCheckout } from './razorpay'
import type { PurchaseItem, UserProfile } from './types'

export type BuyResult = 'credited' | 'cancelled'

/**
 * The whole purchase: the server prices the item and opens an order, Razorpay takes the
 * payment, and the server verifies it before crediting. The client never decides what is
 * credited or how much it costs.
 */
export async function buy(item: PurchaseItem, profile: Pick<UserProfile, 'displayName' | 'email'>): Promise<BuyResult> {
  const order = await createOrder(item)
  if (order.simulated) {
    // Local emulator only (no Razorpay keys): the server refuses this anywhere else.
    await verifyPayment({ orderId: order.orderId })
    return 'credited'
  }
  if (!order.keyId || !order.amountPaise) throw new Error('Payments are not set up yet.')
  const paid = await openRazorpayCheckout({
    orderId: order.orderId,
    keyId: order.keyId,
    amountPaise: order.amountPaise,
    name: 'Window',
    description: order.description,
    prefill: { name: profile.displayName, email: profile.email ?? undefined },
  })
  if (!paid) return 'cancelled'
  await verifyPayment({ orderId: paid.orderId, paymentId: paid.paymentId, signature: paid.signature })
  return 'credited'
}
