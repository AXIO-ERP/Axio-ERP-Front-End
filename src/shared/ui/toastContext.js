import { createContext, useContext } from 'react'

export const ToastContext = createContext(null)

// Returns show(message). The toast is the design's: one text style, visible for 2.4 seconds.
export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast must be used inside <ToastProvider>')
  return show
}
