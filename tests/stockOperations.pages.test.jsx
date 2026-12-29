import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AdjustmentsPage from '@/features/inventory/stock-operations/pages/AdjustmentsPage.jsx'
import TransfersPage from '@/features/inventory/stock-operations/pages/TransfersPage.jsx'
import { ALL, arrivals, fakeApi, product, renderWithSession, units } from './helpers.jsx'

const without = (...codes) => ALL.filter((code) => !codes.includes(code))
const click = (element) => fireEvent.click(element)
const type = (element, value) => fireEvent.change(element, { target: { value } })

async function choose(label, option) {
  click(screen.getByRole('button', { name: new RegExp(label) }))
  click(await screen.findByRole('option', { name: option }))
}

async function addProduct() {
  fireEvent.focus(screen.getByRole('combobox'))
  click(await screen.findByRole('option', { name: /SKU-1/ }))
  click(screen.getByRole('button', { name: 'Add Line' }))
}

const stockRow = (sellable) => [{ productId: 'p1', warehouseId: 'w1', quantitySellable: sellable }]

describe('adjustment line limit in the page', () => {
  async function post(count) {
    const api = fakeApi({ products: [product({ tracksSerials: true })], serials: units(count), stock: stockRow(500) })
    renderWithSession(<AdjustmentsPage />)
    await choose('Target Warehouse', /WH1/)
    type(screen.getByLabelText(/Adjustment Reason/), 'count')
    await addProduct()
    type(screen.getByLabelText(/Quantity Change/), String(-count))
    type(screen.getByLabelText(/^Serial Numbers/), units(count).map((s) => s.serialValue).join('\n'))
    click(screen.getByRole('button', { name: 'Post Adjustment' }))
    return api
  }

  it('posts 200 expanded lines', async () => {
    const api = await post(200)
    await screen.findByText('Adjustment Posted')
    expect(api.post.mock.calls[0][1].lines).toHaveLength(200)
  })

  it('blocks 201 although only one card is visible', async () => {
    const api = await post(201)
    expect(await screen.findByText(/at most 200 lines and this one has 201/)).toBeTruthy()
    expect(api.post).not.toHaveBeenCalled()
  })
})

describe('transfer serial selection', () => {
  const serials = units(3)
  const data = {
    products: [product({ tracksSerials: true })],
    stock: stockRow(2),
    serials,
    movements: [...arrivals(serials.slice(0, 2), 'w1'), ...arrivals(serials.slice(2), 'w2')],
  }

  it('offers only the serials the ledger places in the source warehouse', async () => {
    const api = fakeApi(data)
    renderWithSession(<TransfersPage />)
    await choose('Source Warehouse', /WH1/)
    await choose('Destination Warehouse', /WH2/)
    await addProduct()
    click(screen.getByRole('button', { name: 'Choose serial numbers' }))
    await screen.findByRole('checkbox', { name: 'SN0000' })
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.queryByRole('checkbox', { name: 'SN0002' })).toBeNull()
    const ledgerCall = api.get.mock.calls.find(([url]) => url === '/inventory/movements')
    expect(ledgerCall[1].params).toEqual({ productId: 'p1', warehouseId: 'w1', sort: 'occurredAt', page: 1, pageSize: 100 })

    click(screen.getByRole('checkbox', { name: 'SN0001' }))
    click(screen.getByRole('button', { name: 'Post Transfer' }))
    await screen.findByText('Transfer Posted')
    expect(api.post.mock.calls[0][1]).toEqual({
      fromWarehouseId: 'w1',
      toWarehouseId: 'w2',
      lines: [{ productId: 'p1', quantity: 1, serialNumberId: serials[1].id }],
    })
  })

  it.each([200, 201])('applies the line limit to %i selected serials', async (count) => {
    const many = units(count)
    const api = fakeApi({ products: data.products, stock: stockRow(500), serials: many, movements: arrivals(many, 'w1') })
    renderWithSession(<TransfersPage />)
    await choose('Source Warehouse', /WH1/)
    await choose('Destination Warehouse', /WH2/)
    await addProduct()
    click(screen.getByRole('button', { name: 'Choose serial numbers' }))
    await screen.findByRole('checkbox', { name: 'SN0000' })
    screen.getAllByRole('checkbox').forEach(click)
    click(screen.getByRole('button', { name: 'Post Transfer' }))
    if (count === 200) {
      await screen.findByText('Transfer Posted')
      expect(api.post.mock.calls[0][1].lines).toHaveLength(200)
    } else {
      await screen.findByText(/at most 200 lines and this one has 201/)
      expect(api.post).not.toHaveBeenCalled()
    }
  })

  it('does not request the ledger without inventory.movement.read', async () => {
    const api = fakeApi(data)
    renderWithSession(<TransfersPage />, without('inventory.movement.read'))
    await choose('Source Warehouse', /WH1/)
    await addProduct()
    expect(screen.getByText(/needs permission to view stock and stock movements/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Choose serial numbers' })).toBeNull()
    expect(api.get.mock.calls.map(([url]) => url).filter((url) => /serials|movements/.test(url))).toEqual([])
  })
})

describe('permission-gated requests', () => {
  it.each([
    ['AdjustmentsPage', AdjustmentsPage, 'inventory.stock.adjust'],
    ['TransfersPage', TransfersPage, 'inventory.stock.transfer'],
  ])('%s sends nothing without its page permission', async (_, Page, code) => {
    const api = fakeApi()
    renderWithSession(<Page />, without(code))
    expect(screen.getByText('You don’t have permission to view this.')).toBeTruthy()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(api.get).not.toHaveBeenCalled()
  })

  it('does not list warehouses without inventory.warehouse.read', async () => {
    const api = fakeApi()
    renderWithSession(<AdjustmentsPage />, without('inventory.warehouse.read'))
    expect(screen.getByText('You don’t have permission to view warehouses.')).toBeTruthy()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(api.get).not.toHaveBeenCalled()
  })

  it('does not request products or stock without the read permissions', async () => {
    const api = fakeApi()
    renderWithSession(<AdjustmentsPage />, without('inventory.product.read', 'inventory.stock.read'))
    await choose('Target Warehouse', /WH1/)
    await waitFor(() => expect(screen.getByRole('combobox').disabled).toBe(true))
    expect(api.get.mock.calls.map(([url]) => url)).toEqual(['/warehouses'])
  })
})
