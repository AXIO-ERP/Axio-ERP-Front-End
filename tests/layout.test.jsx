import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { inventoryPages } from '@/features/inventory/inventory.pages.js'
import AppShell from '@/shared/layout/AppShell.jsx'
import { ALL, renderWithSession } from './helpers.jsx'

const shell = (path = '/', permissions = ALL) =>
  renderWithSession(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="*" element={<p>content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
    permissions,
  )

const menu = () => screen.getByRole('button', { name: 'Open navigation menu' })
const aside = () => document.getElementById('app-sidebar')
const isOpen = () => menu().getAttribute('aria-expanded') === 'true'

describe('mobile drawer', () => {
  const openDrawer = () => {
    globalThis.setViewport('narrow')
    shell()
    fireEvent.click(menu())
  }

  it('is closed by default', () => {
    globalThis.setViewport('narrow')
    shell()
    expect(isOpen()).toBe(false)
    expect(aside().className).toContain('max-md:invisible')
  })

  it('opens as a modal dialog, locks scrolling and focuses the close button', () => {
    openDrawer()
    expect(screen.getByRole('dialog', { name: 'Main navigation' }).getAttribute('aria-modal')).toBe('true')
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.activeElement.getAttribute('aria-label')).toBe('Close navigation menu')
    expect(screen.getByText('content').closest('[inert]')).toBeTruthy()
  })

  it.each([
    ['the close button', () => fireEvent.click(screen.getByRole('button', { name: 'Close navigation menu' }))],
    ['the backdrop', () => fireEvent.click(screen.getByTestId('sidebar-backdrop'))],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    ['choosing a route', () => fireEvent.click(screen.getByRole('link', { name: 'Adjustments' }))],
    ['choosing the current route', () => fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }))],
  ])('closes with %s and restores scroll and focus', (_, close) => {
    openDrawer()
    close()
    expect(isOpen()).toBe(false)
    expect(document.body.style.overflow).toBe('')
    expect(document.activeElement).toBe(menu())
    expect(screen.queryByTestId('sidebar-backdrop')).toBeNull()
  })

  it('does not come back after the window is widened and narrowed again', () => {
    openDrawer()
    act(() => globalThis.setViewport('wide'))
    expect(document.body.style.overflow).toBe('')
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => globalThis.setViewport('narrow'))
    expect(isOpen()).toBe(false)
  })
})

// jsdom ignores `inert` and CSS, so without the trap Tab would walk on into the page.
describe('mobile drawer keyboard focus', () => {
  const openDrawer = () => {
    globalThis.setViewport('narrow')
    shell()
    fireEvent.click(menu())
    const controls = [...aside().querySelectorAll('a[href], button')]
    return { user: userEvent.setup(), first: controls[0], last: controls.at(-1), controls }
  }

  it('Tab visits every control in order and wraps from the last to the first', async () => {
    const { user, first, controls } = openDrawer()
    expect(document.activeElement).toBe(first)
    for (const control of [...controls.slice(1), first]) {
      await user.tab()
      expect(document.activeElement).toBe(control)
    }
  })

  it('Shift+Tab wraps from the first to the last and walks back in order', async () => {
    const { user, first, controls } = openDrawer()
    for (const control of [...controls.slice(1).reverse(), first]) {
      await user.tab({ shift: true })
      expect(document.activeElement).toBe(control)
    }
  })

  it.each([
    ['Tab', false, 'first'],
    ['Shift+Tab', true, 'last'],
  ])('%s brings focus back if it has left the drawer', async (_, shift, end) => {
    const drawer = openDrawer()
    document.activeElement.blur()
    await drawer.user.tab({ shift })
    expect(document.activeElement).toBe(drawer[end])
  })

  it('restores focus to the menu button after keyboard use, and stops trapping', async () => {
    const { user } = openDrawer()
    await user.tab()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(menu())
    await user.tab()
    expect(aside().contains(document.activeElement)).toBe(false)
  })

  it('does not trap focus on a wide screen', async () => {
    shell()
    const user = userEvent.setup()
    const controls = [...aside().querySelectorAll('a[href]')]
    controls.at(-1).focus()
    await user.tab()
    expect(aside().contains(document.activeElement)).toBe(false)
  })
})

describe('navigation', () => {
  it('shows the three Inventory sections and their entries', () => {
    shell()
    for (const text of ['INVENTORY', 'Catalog', 'Stock Control', 'Stock Operations', 'Products', 'Stock Movements']) {
      expect(screen.getByText(text)).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: 'Adjustments' }).getAttribute('href')).toBe('/inventory/adjustments')
    expect(screen.getByRole('link', { name: 'Transfers' }).getAttribute('href')).toBe('/inventory/transfers')
  })

  it('links a teammate entry only when its page exists', () => {
    shell()
    expect(Boolean(screen.queryByRole('link', { name: 'Products' }))).toBe(Boolean(inventoryPages.products))
    expect(Boolean(screen.queryByRole('link', { name: 'Low Stock' }))).toBe(Boolean(inventoryPages.lowStock))
  })

  it('hides Inventory from a user without inventory permissions, and keeps Identity', () => {
    shell('/', ['identity.user.read'])
    expect(screen.queryByText('INVENTORY')).toBeNull()
    expect(screen.queryByText('Stock Operations')).toBeNull()
    expect(screen.getByRole('link', { name: 'User Management' })).toBeTruthy()
  })

  it('shows the breadcrumb trail', () => {
    shell('/inventory/transfers')
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toBe('Inventory›Stock Operations›Transfers')
  })
})
