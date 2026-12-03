interface PaystackTransaction {
  reference?: string
}

interface PaystackPopup {
  resumeTransaction: (
    accessCode: string,
    callbacks?: {
      onSuccess?: (transaction: PaystackTransaction) => void
      onCancel?: () => void
      onError?: (error: { message?: string }) => void
    },
  ) => void
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopup
  }
}

let loading: Promise<void> | null = null

function loadPaystack(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve()
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://js.paystack.co/v2/inline.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      reject(new Error('Paystack checkout could not be opened.'))
    }
    document.head.appendChild(script)
  })
  return loading
}

export async function openPaystack(accessCode: string): Promise<string> {
  await loadPaystack()
  const Popup = window.PaystackPop
  if (!Popup) throw new Error('Paystack checkout could not be opened.')
  return new Promise((resolve, reject) => {
    const popup = new Popup()
    popup.resumeTransaction(accessCode, {
      onSuccess: (transaction) => {
        if (!transaction.reference) {
          reject(new Error('Paystack did not return a payment reference.'))
          return
        }
        resolve(transaction.reference)
      },
      onCancel: () => reject(new Error('The Paystack payment was closed before it finished.')),
      onError: (error) => reject(new Error(error.message || 'Paystack could not open the payment.')),
    })
  })
}
