export interface RazorpayPrefill {
  name?: string
  email?: string
}

export interface RazorpayCheckoutOptions {
  /** Order created and priced by the createOrder Cloud Function. */
  orderId: string
  keyId: string
  amountPaise: number
  name?: string
  description?: string
  prefill?: RazorpayPrefill
}

export interface RazorpaySuccess {
  paymentId: string
  orderId: string
  signature: string
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

let scriptPromise: Promise<void> | null = null

/**
 * Dynamically loads the official Razorpay Checkout SDK script.
 */
export function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window context is unavailable.'))
  }
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
    return Promise.resolve()
  }
  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="checkout.razorpay.com"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Razorpay script failed to load.')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Could not load Razorpay payment gateway. Please check your network connection.'))
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

/**
 * Opens Razorpay Standard Checkout for a server-created order. Resolves with the payment
 * details (to be verified by the server) or null if the person closed the checkout.
 * Nothing is credited here: the verifyPayment function does that after checking the
 * signature with the Razorpay key secret, which never leaves the server.
 */
export async function openRazorpayCheckout({ orderId, keyId, amountPaise, name = 'Window', description = 'In-app purchase', prefill }: RazorpayCheckoutOptions): Promise<RazorpaySuccess | null> {
  await loadRazorpayScript()
  const RazorpayConstructor = (window as unknown as {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on: (event: string, callback: (response: unknown) => void) => void
    }
  }).Razorpay
  if (!RazorpayConstructor) throw new Error('Razorpay SDK failed to initialize.')

  return new Promise<RazorpaySuccess | null>((resolve, reject) => {
    // Inside the Android WebView, tell Razorpay which UPI apps can take the intent.
    const upiApps = [
      'com.google.android.apps.nbu.paisa.user',
      'com.phonepe.app',
      'net.one97.paytm',
      'in.org.npci.upiapp',
      'com.dreamplug.androidapp',
      'com.whatsapp',
      'in.amazon.mShop.android.shopping',
    ]
    const win = window as unknown as { RazorpayWebViewBridge?: { onLoadWebView: () => void }; handleWebViewMessage?: (d: unknown) => void }
    if (!win.RazorpayWebViewBridge) {
      win.RazorpayWebViewBridge = {
        onLoadWebView: () => {
          if (typeof win.handleWebViewMessage === 'function') win.handleWebViewMessage({ upi_intent_data: upiApps })
        },
      }
    }

    const rzp = new RazorpayConstructor({
      key: keyId,
      order_id: orderId,
      amount: amountPaise,
      currency: 'INR',
      name,
      description,
      webview_intent: true,
      prefill: {
        ...(prefill?.name ? { name: prefill.name } : {}),
        ...(prefill?.email ? { email: prefill.email } : {}),
      },
      config: {
        display: {
          blocks: { banks: { name: 'Pay via UPI', instruments: [{ method: 'upi' }] } },
          sequence: ['block.banks'],
          preferences: { show_default_blocks: true },
        },
      },
      theme: { color: '#00566d' },
      modal: { ondismiss: () => resolve(null) },
      handler: (r: RazorpaySuccessResponse) => resolve({ paymentId: r.razorpay_payment_id, orderId: r.razorpay_order_id, signature: r.razorpay_signature }),
    })
    rzp.on('payment.failed', (response: unknown) => {
      const err = response as { error?: { description?: string } }
      reject(new Error(err.error?.description || 'Payment was declined or cancelled.'))
    })
    rzp.open()
  })
}
