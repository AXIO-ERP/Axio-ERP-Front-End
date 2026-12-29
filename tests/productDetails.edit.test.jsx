// Regression: "Edit Product" on Product Details opens the edit page of the product being viewed.
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '@/App.jsx'
import { http } from '@/api/http.js'
import { queryClient } from '@/app/queryClient.js'

describe('product details', () => {
  it.each(['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'])('"Edit Product" opens the edit page of product %s', async (id) => {
    const user = { id: 'u', fullName: 'Test User', roles: ['Manager'], permissions: ['inventory.product.read', 'inventory.product.update'] }
    const product = { id, sku: `SKU-${id}`, name: `Widget ${id}`, categoryId: 'c1', barcode: null, unitPrice: 2, unitCost: 1, currencyCode: 'EGP', minStockLevel: 1, tracksBatches: false, tracksSerials: false, isActive: true }
    vi.spyOn(http, 'post').mockResolvedValue({ status: 200, data: { data: { accessToken: 't', user } } })
    vi.spyOn(http, 'get').mockImplementation(async (url) => ({
      status: 200,
      data: { data: url === '/auth/me' ? user : url === `/products/${id}` ? product : [], meta: { totalCount: 0 } },
    }))
    window.history.pushState({}, '', `/inventory/products/${id}`)
    queryClient.clear()
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Product' }))

    expect(window.location.pathname).toBe(`/inventory/products/${id}/edit`)
    expect(await screen.findByDisplayValue(`Widget ${id}`)).toBeTruthy()
  })
})
