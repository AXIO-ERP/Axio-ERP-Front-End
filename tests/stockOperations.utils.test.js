import { describe, expect, it, vi } from 'vitest'
import {
  buildAdjustmentLines,
  buildTransferLines,
  countApiLines,
  findDuplicateLines,
  parseQuantity,
  serialsInWarehouse,
} from '@/features/inventory/stock-operations/utils.js'
import { product, units } from './helpers.jsx'

const serialProduct = product({ tracksSerials: true })
const values = (count) => units(count).map((s) => s.serialValue).join('\n')
const adjustment = (count) => ({ product: serialProduct, qty: String(count), serials: values(count) })
const serialApi = (known) => ({
  listSerials: vi.fn(async (_, { search }) => known.filter((s) => s.serialValue === search)),
  registerSerials: vi.fn(),
  listBatches: vi.fn(),
  createBatch: vi.fn(),
})

describe('200 line limit after serial expansion', () => {
  it('counts every serial number as a line, on both forms', () => {
    expect(countApiLines([adjustment(150), { product: product(), qty: '900' }])).toBe(151)
    expect(countApiLines([{ product: serialProduct, serials: units(3) }])).toBe(3)
  })

  it('builds exactly 200 lines', async () => {
    const { lines } = await buildAdjustmentLines([adjustment(200)], serialApi(units(200)))
    expect(lines).toHaveLength(200)
  })

  it('refuses 201 before looking up or registering anything', async () => {
    const api = serialApi([])
    await expect(buildAdjustmentLines([adjustment(200), { product: product({ id: 'p2' }), qty: '1' }], api)).rejects.toThrow('201')
    expect(api.listSerials).not.toHaveBeenCalled()
    expect(api.registerSerials).not.toHaveBeenCalled()
  })
})

describe('batch and serial tracking together', () => {
  const both = product({ tracksSerials: true, tracksBatches: true })

  it('sends batchId on serial adjustment lines', async () => {
    const api = { ...serialApi(units(2)), listBatches: async () => [{ id: 'b1', batchNumber: 'LOT-A' }] }
    const { lines } = await buildAdjustmentLines([{ product: both, qty: '-2', serials: values(2), batchNumber: 'lot-a' }], api)
    expect(lines).toEqual(units(2).map((s) => ({ productId: 'p1', quantityChange: -1, serialNumberId: s.id, batchId: 'b1' })))
  })

  it('sends batchId on serial transfer lines', () => {
    const { lines } = buildTransferLines([{ product: both, batchId: 'b1', serials: [{ id: 's1' }] }])
    expect(lines).toEqual([{ productId: 'p1', quantity: 1, serialNumberId: 's1', batchId: 'b1' }])
  })

  it('finds an exact serial that is beyond the first search page', async () => {
    const api = serialApi([])
    api.listSerials = vi.fn(async (_, { page }) => (page === 1 ? units(100, 'X') : [{ id: 'exact', serialValue: 'SN1' }]))
    const { lines } = await buildAdjustmentLines([{ product: serialProduct, qty: '-1', serials: 'sn1' }], api)
    expect(lines[0].serialNumberId).toBe('exact')
  })
})

describe('serials in the source warehouse', () => {
  const serials = units(4)
  const row = (index, quantity, extra) => ({ serialNumberId: serials[index].id, quantity, movementType: 'Transfer', ...extra })

  it('keeps only serials whose ledger balance is positive', () => {
    const movements = [
      row(0, 1),
      row(1, 1),
      row(1, -1), // left the warehouse
      row(2, 1, { movementType: 'Reservation' }), // not a physical movement
    ]
    expect(serialsInWarehouse({ movements, serials })).toEqual([serials[0]])
  })

  it('narrows to the chosen batch', () => {
    const movements = [row(0, 1, { batchId: 'b1' }), row(1, 1, { batchId: 'b2' })]
    expect(serialsInWarehouse({ movements, serials }, 'b2')).toEqual([serials[1]])
  })
})

describe('duplicate lines and quantities', () => {
  it('flags the later line of a clash', () => {
    const batch = product({ id: 'p2', tracksBatches: true })
    const found = findDuplicateLines([
      { product: product(), qty: '1' },
      { product: batch, batchNumber: 'A' },
      { product: batch, batchNumber: 'B' },
      { product: batch, batchNumber: ' a ' },
      { product: product(), qty: '2' },
      { product: serialProduct, serials: 'X1' },
      { product: serialProduct, serials: 'x1, X2' },
    ])
    expect(found.map((f) => [f.index, f.field])).toEqual([[3, 'batchNumber'], [4, 'qty'], [6, 'serials']])
  })

  it('accepts only 32-bit whole numbers', () => {
    expect(['5', '-3', '1.5', '', '2147483648'].map(parseQuantity)).toEqual([5, -3, null, null, null])
  })
})
