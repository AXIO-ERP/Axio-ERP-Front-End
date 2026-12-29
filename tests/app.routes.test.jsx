// The real <App>, with only the network faked: identity and inventory URLs resolve to their pages.
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '@/App.jsx'
import { http } from '@/api/http.js'
import { queryClient } from '@/app/queryClient.js'
import { ALL } from './helpers.jsx'

function open(path, permissions = ALL) {
  const user = { id: 'u', fullName: 'Test User', roles: ['Manager'], permissions }
  vi.spyOn(http, 'post').mockResolvedValue({ status: 200, data: { data: { accessToken: 't', user } } })
  vi.spyOn(http, 'get').mockImplementation(async (url) => ({ status: 200, data: { data: url === '/auth/me' ? user : [], meta: { totalCount: 0 } } }))
  window.history.pushState({}, '', path)
  queryClient.clear()
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  )
}

describe('application routes', () => {
  it.each([
    ['/inventory/adjustments', 'New Stock Adjustment'],
    ['/inventory/transfers', 'New Stock Transfer'],
  ])('%s opens %s', async (path, heading) => {
    open(path)
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
  })

  it.each([
    ['/users', 'User Management'],
    ['/roles', 'Roles'],
    ['/permission-management', 'Permission Management'],
  ])('keeps the identity route %s', async (path, crumb) => {
    open(path)
    const nav = await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(nav.textContent).toBe(crumb)
    expect(window.location.pathname).toBe(path)
  })

  it('guards an inventory route by permission', async () => {
    open('/inventory/adjustments', ['identity.user.read'])
    expect(await screen.findByText('You don’t have permission to view this.')).toBeTruthy()
  })
})
