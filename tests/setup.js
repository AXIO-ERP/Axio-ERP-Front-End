import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no matchMedia. `setViewport` switches between the drawer and the persistent sidebar.
let wide = true
const listeners = new Set()
window.matchMedia = () => ({
  get matches() {
    return wide
  },
  addEventListener: (_, listener) => listeners.add(listener),
  removeEventListener: (_, listener) => listeners.delete(listener),
})
globalThis.setViewport = (value) => {
  wide = value === 'wide'
  listeners.forEach((listener) => listener())
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  wide = true
  listeners.clear()
})
