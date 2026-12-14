import { useCallback, useEffect, useRef, useState } from 'react'
import { ToastContext } from '@/shared/ui/toastContext.js'

// The design's toast: bottom center, dark pill, visible for 2.4 seconds.
// No variants: success and failure are told apart by their wording only.
export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null)
  const timer = useRef(null)

  const show = useCallback((text) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(null), 2400)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-30 max-w-[92vw] -translate-x-1/2 rounded-lg bg-[#0F1B2D] px-[18px] py-[10px] text-[#F6F8FC]"
        >
          {message}
        </div>
      )}
    </ToastContext.Provider>
  )
}
