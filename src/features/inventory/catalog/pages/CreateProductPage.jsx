import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { useCategories, useCreateProduct, useUpdateProduct } from '@/features/inventory/catalog/hooks.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import { Btn, Modal } from '@/shared/ui/primitives.jsx'

const CURRENCY = 'USD'
const EMPTY_LIST = []
const EMPTY_FORM = {
  name: '',
  categoryId: '',
  sku: '',
  barcode: '',
  unitCost: '',
  unitPrice: '',
  minStockLevel: '10',
  tracksBatches: false,
  tracksSerials: false,
}
function formFromProduct(product) {
  return {
    name: product.name ?? '',
    categoryId: product.categoryId != null ? String(product.categoryId) : '',
    sku: product.sku ?? '',
    barcode: product.barcode ?? '',
    unitCost: product.unitCost != null ? String(product.unitCost) : '',
    unitPrice: product.unitPrice != null ? String(product.unitPrice) : '',
    minStockLevel: product.minStockLevel != null ? String(product.minStockLevel) : '',
    tracksBatches: Boolean(product.tracksBatches),
    tracksSerials: Boolean(product.tracksSerials),
  }
}

const SKU_PATTERN = /^[A-Za-z0-9\-_.]+$/
const BARCODE_PATTERN = /^[A-Za-z0-9-]+$/
const FIELD_ORDER = ['name', 'categoryId', 'sku', 'barcode', 'unitCost', 'unitPrice', 'minStockLevel']
const DETAIL_FIELDS = {
  sku: 'sku',
  name: 'name',
  categoryid: 'categoryId',
  barcode: 'barcode',
  unitprice: 'unitPrice',
  unitcost: 'unitCost',
  minstocklevel: 'minStockLevel',
}

const ICON_PATHS = {
  cube: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  payments:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01"/><path d="M18 15v.01"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v3"/><path d="M14 20h3"/><path d="M20 20h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sparkles:
    '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
  barcode:
    '<path d="M4 6v12"/><path d="M7.5 6v12"/><path d="M11 6v12"/><path d="M14 6v12"/><path d="M17.5 6v12"/><path d="M20.5 6v12"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  tag: '<path d="M20 13 13 20l-9-9V4h7l9 9Z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
}

function Icon({ name, className = 'h-[18px] w-[18px]' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  )
}

const baseInput =
  'block h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm text-[#0F1B2D] focus:outline-2 focus:outline-[#60D9A7]'
const inputCls = (hasError) =>
  `${baseInput} ${hasError ? 'border-[#E5484D]' : 'border-[#E4E9F1]'}`

function apiError(error) {
  const envelope = error?.response?.data?.error
  const network = Boolean(error?.isAxiosError && !error.response)
  return {
    status: error?.response?.status,
    code: envelope?.code,
    details: Array.isArray(envelope?.details) ? envelope.details : [],
    message: envelope?.message ?? (network ? 'Couldn’t reach the server.' : null),
  }
}

function buildCategoryOptions(categories) {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const pathFor = (category) => {
    const names = []
    const seen = new Set()
    let current = category
    while (current && !seen.has(current.id)) {
      seen.add(current.id)
      names.unshift(current.name)
      current = current.parentCategoryId != null ? byId.get(current.parentCategoryId) : null
    }
    return names.join(' › ')
  }
  return categories
    .map((category) => ({ id: category.id, label: pathFor(category) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }))
}

function generateSku() {
  return `PRD-${Math.floor(100 + Math.random() * 900)}-AX`
}

function generateEan13() {
  let digits = '622'
  for (let i = 0; i < 9; i += 1) digits += Math.floor(Math.random() * 10)
  let sum = 0
  for (let i = 0; i < 12; i += 1) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3)
  return `${digits}${(10 - (sum % 10)) % 10}`
}

function formatAmount(value) {
  return Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function Field({ htmlFor, label, required = false, error, hint, action, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-[#0F1B2D]">
          {label}
          {required && (
            <span className="ml-0.5 text-[#E5484D]" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {action}
      </div>
      {children}
      {error && (
        <span role="alert" className="text-xs font-medium text-[#E5484D]">
          {error}
        </span>
      )}
      {!error && hint && <span className="text-xs text-[#5B6B7F]">{hint}</span>}
    </div>
  )
}

function FormSection({ icon, title, subtitle, badge, children }) {
  return (
    <section className="mb-5 rounded-xl border border-[#E4E9F1] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E9F1] pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-[#E4E9F1] bg-[#F4F7FB] text-[#0B6B4A]">
            <Icon name={icon} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="m-0 text-[17px] font-bold text-[#0F1B2D]">{title}</h2>
            <p className="m-0 mt-0.5 text-[13px] text-[#5B6B7F]">{subtitle}</p>
          </div>
        </div>
        {badge}
      </div>
      {children}
    </section>
  )
}

function ActionLink({ icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#0B6B4A] hover:underline"
    >
      <Icon name={icon} className="h-3.5 w-3.5" />
      {children}
    </button>
  )
}

export default function CreateProductPage({ mode = 'create', productId = null, product = null }) {
  const isEdit = mode === 'edit'
  const navigate = useNavigate()
  const toast = useToast()
  const canReadCategories = useHasPermission('inventory.category.read')
  const categoriesQuery = useCategories(canReadCategories)
  const categories = categoriesQuery.data?.items ?? EMPTY_LIST
  const categoryOptions = useMemo(() => buildCategoryOptions(categories), [categories])
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()

  const [form, setForm] = useState(() => (isEdit && product ? formFromProduct(product) : EMPTY_FORM))
  const [errors, setErrors] = useState({})
  const [generalError, setGeneralError] = useState(null)
  const [created, setCreated] = useState(null)

  const nameRef = useRef(null)
  const categoryRef = useRef(null)
  const skuRef = useRef(null)
  const barcodeRef = useRef(null)
  const costRef = useRef(null)
  const priceRef = useRef(null)
  const minRef = useRef(null)

  const cost = form.unitCost.trim() === '' ? null : Number(form.unitCost)
  const price = form.unitPrice.trim() === '' ? null : Number(form.unitPrice)
  const minStock = form.minStockLevel.trim() === '' ? null : Number(form.minStockLevel)
  const costValue = Number.isFinite(cost) ? cost : 0
  const priceValue = Number.isFinite(price) ? price : 0
  const diff = priceValue - costValue
  const marginPct = priceValue > 0 ? ((diff / priceValue) * 100).toFixed(1) : '0.0'
  const markupPct = costValue > 0 ? ((diff / costValue) * 100).toFixed(1) : '0.0'
  const profitText = `${diff < 0 ? '-' : ''}${CURRENCY} ${formatAmount(diff)}`
  const alertUnits = Number.isInteger(minStock) && minStock >= 0 ? minStock : 0
  const pricingInvalid =
    cost != null &&
    price != null &&
    Number.isFinite(cost) &&
    Number.isFinite(price) &&
    cost > price

  const trackingModes = [
    form.tracksBatches ? 'Batch' : null,
    form.tracksSerials ? 'Serial' : null,
  ].filter(Boolean)
  const trackingLabel = trackingModes.length ? `${trackingModes.join(' + ')} Tracked` : 'Standard'

  const pending = isEdit ? updateProduct.isPending : createProduct.isPending
  const createDisabled = pricingInvalid || pending

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    if (generalError) setGeneralError(null)
  }

  const focusFirstError = (fieldErrors) => {
    const refMap = {
      name: nameRef,
      categoryId: categoryRef,
      sku: skuRef,
      barcode: barcodeRef,
      unitCost: costRef,
      unitPrice: priceRef,
      minStockLevel: minRef,
    }
    const first = FIELD_ORDER.find((key) => fieldErrors[key])
    if (first) refMap[first].current?.focus()
  }

  const validateForm = () => {
    const next = {}
    const name = form.name.trim()
    if (!name) next.name = 'Product Name is required.'
    else if (name.length > 200) next.name = 'Product Name must be at most 200 characters.'

    if (!form.categoryId) next.categoryId = 'Category is required.'

    if (!isEdit) {
      const sku = form.sku.trim()
      if (!sku) next.sku = 'SKU is required.'
      else if (sku.length > 50) next.sku = 'SKU must be at most 50 characters.'
      else if (!SKU_PATTERN.test(sku)) {
        next.sku = 'SKU may contain only letters, digits, hyphens, underscores and dots.'
      }
    }

    const barcode = form.barcode.trim()
    if (barcode) {
      if (barcode.length > 64) next.barcode = 'Barcode must be at most 64 characters.'
      else if (!BARCODE_PATTERN.test(barcode)) {
        next.barcode = 'Barcode may contain only letters, digits and hyphens.'
      }
    }

    if (form.unitCost.trim() === '' || !Number.isFinite(Number(form.unitCost)) || Number(form.unitCost) < 0) {
      next.unitCost = 'Unit Cost is required (0 or greater).'
    }
    if (form.unitPrice.trim() === '' || !Number.isFinite(Number(form.unitPrice)) || Number(form.unitPrice) <= 0) {
      next.unitPrice = 'Unit Price is required (greater than 0).'
    }
    if (
      form.minStockLevel.trim() === '' ||
      !Number.isInteger(Number(form.minStockLevel)) ||
      Number(form.minStockLevel) < 0
    ) {
      next.minStockLevel =
        form.minStockLevel.trim() === ''
          ? 'Minimum Stock Level is required.'
          : 'Minimum Stock Level must be a whole number (0 or greater).'
    }
    return next
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setErrors({})
    setGeneralError(null)
    requestAnimationFrame(() => nameRef.current?.focus())
  }

  const goBack = () => {
    if (!pending) navigate('/inventory/products')
  }

  const closeAfterCreate = () => {
    setCreated(null)
    navigate('/inventory/products')
  }

  const addAnotherFromModal = () => {
    setCreated(null)
    resetForm()
  }

  const applyServerError = (error) => {
    const api = apiError(error)
    const fieldErrors = {}
    for (const detail of api.details) {
      const mapped = DETAIL_FIELDS[String(detail.field ?? '').toLowerCase()]
      if (mapped && detail.message) fieldErrors[mapped] = detail.message
    }
    if (api.code === 'PRODUCT_SKU_EXISTS') {
      fieldErrors.sku = api.message ?? 'SKU is already in use.'
    } else if (api.code === 'PRODUCT_BARCODE_EXISTS') {
      fieldErrors.barcode = api.message ?? 'Barcode is already in use.'
    }
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors)
      focusFirstError(fieldErrors)
    } else if (api.status === 403) {
      setGeneralError(
        isEdit
          ? 'You don’t have permission to update products.'
          : 'You don’t have permission to create products.',
      )
    } else {
      setGeneralError(
        api.message ?? (isEdit ? 'Couldn’t update the product.' : 'Couldn’t create the product.'),
      )
    }
    toast(
      `Couldn’t ${isEdit ? 'update' : 'create'} product: ${api.message ?? 'request failed'}`,
    )
  }

  const handleCreate = (addAnother) => {
    if (pending) return
    const validationErrors = validateForm()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      focusFirstError(validationErrors)
      return
    }
    if (pricingInvalid) {
      costRef.current?.focus()
      return
    }
    setErrors({})
    setGeneralError(null)
    const editableBody = {
      name: form.name.trim(),
      categoryId: Number(form.categoryId),
      barcode: form.barcode.trim() || null,
      unitPrice: Number(form.unitPrice),
      unitCost: Number(form.unitCost),
      minStockLevel: Number(form.minStockLevel),
    }

    if (isEdit) {
      updateProduct.mutate(
        { id: productId, body: editableBody },
        {
          onSuccess: (product) => {
            toast(`Product updated: ${product.name} (${product.sku})`)
            navigate('/inventory/products')
          },
          onError: applyServerError,
        },
      )
      return
    }

    const body = {
      sku: form.sku.trim(),
      ...editableBody,
      tracksBatches: form.tracksBatches,
      tracksSerials: form.tracksSerials,
    }
    createProduct.mutate(body, {
      onSuccess: (product) => {
        if (addAnother) {
          toast(`Product created: ${product.name} (${product.sku})`)
          resetForm()
        } else {
          setCreated(product)
        }
      },
      onError: applyServerError,
    })
  }

  const categoryHint = !canReadCategories
    ? 'You don’t have permission to view categories.'
    : categoriesQuery.isError
      ? 'Couldn’t load categories.'
      : undefined
  const categoryDisabled =
    !canReadCategories ||
    categoriesQuery.isPending ||
    categoriesQuery.isError ||
    categories.length === 0

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          handleCreate(false)
        }}
        noValidate
      >
        <PageHead
          title={isEdit ? 'Edit Product' : 'Add Product'}
          subtitle={
            isEdit
              ? 'Update pricing, category, and reorder threshold. SKU and tracking rules are fixed after creation.'
              : 'Create a new catalog SKU with pricing, reorder thresholds, and immutable tracking rules.'
          }
          actions={
            <>
              <Btn onClick={goBack} disabled={pending}>
                Cancel
              </Btn>
              <Btn type="submit" variant="primary" disabled={createDisabled}>
                {pending
                  ? isEdit
                    ? 'Saving…'
                    : 'Creating…'
                  : isEdit
                    ? 'Save Changes'
                    : '+ Create Product'}
              </Btn>
            </>
          }
        />

        {generalError && (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-[#E5484D]/20 bg-[#FFEDEA] px-4 py-3"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Icon name="alert" className="mt-0.5 h-5 w-5 flex-none text-[#BF0715]" />
              <p className="m-0 break-words text-sm font-medium text-[#93000B]">{generalError}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setGeneralError(null)}
              className="grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg text-[#93000B] hover:bg-[#E5484D]/10"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        )}

        <FormSection
          icon="cube"
          title="Basic Identification"
          subtitle="Core SKU identity, scannable barcode, and catalog classification."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field htmlFor="prod-name" label="Product Name" required error={errors.name}>
              <input
                id="prod-name"
                ref={nameRef}
                type="text"
                autoFocus
                maxLength={200}
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder='e.g. UltraSharp 27" 4K USB-C Monitor'
                aria-invalid={Boolean(errors.name)}
                className={`${inputCls(errors.name)} placeholder:text-[#8A99AD]`}
              />
            </Field>

            <Field
              htmlFor="prod-category"
              label="Category"
              required
              error={errors.categoryId}
              hint={categoryHint}
            >
              <div className="relative">
                <select
                  id="prod-category"
                  ref={categoryRef}
                  value={form.categoryId}
                  onChange={(event) => updateField('categoryId', event.target.value)}
                  disabled={categoryDisabled}
                  aria-invalid={Boolean(errors.categoryId)}
                  className={`${inputCls(errors.categoryId)} appearance-none pr-9 disabled:cursor-not-allowed disabled:bg-[#F8FAFD] disabled:text-[#5B6B7F]`}
                >
                  <option value="">
                    {!canReadCategories
                      ? 'Categories unavailable'
                      : categoriesQuery.isPending
                        ? 'Loading categories…'
                        : categoriesQuery.isError
                          ? 'Couldn’t load categories'
                          : categories.length === 0
                            ? 'No categories available'
                            : 'Select a category'}
                  </option>
                  {categoryOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Icon
                  name="chevronDown"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B7F]"
                />
              </div>
            </Field>

            <Field
              htmlFor="prod-sku"
              label="SKU"
              required
              error={errors.sku}
              hint={isEdit ? 'SKU cannot be changed after creation.' : undefined}
              action={
                isEdit ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6B7F]">
                    <Icon name="lock" className="h-3.5 w-3.5" />
                    Locked
                  </span>
                ) : (
                  <ActionLink icon="sparkles" onClick={() => updateField('sku', generateSku())}>
                    Auto-generate
                  </ActionLink>
                )
              }
            >
              <input
                id="prod-sku"
                ref={skuRef}
                type="text"
                maxLength={50}
                readOnly={isEdit}
                disabled={isEdit}
                aria-readonly={isEdit ? 'true' : undefined}
                value={form.sku}
                onChange={(event) => updateField('sku', event.target.value)}
                placeholder="e.g. MON-U27-4K"
                aria-invalid={Boolean(errors.sku)}
                className={`${inputCls(errors.sku)} font-mono uppercase placeholder:font-sans placeholder:normal-case placeholder:text-[#8A99AD] ${
                  isEdit ? 'cursor-default bg-[#F8FAFD] text-[#5B6B7F]' : ''
                }`}
              />
            </Field>

            <Field
              htmlFor="prod-barcode"
              label="Barcode (EAN / UPC)"
              error={errors.barcode}
              action={
                <ActionLink icon="qr" onClick={() => updateField('barcode', generateEan13())}>
                  Generate EAN-13
                </ActionLink>
              }
            >
              <div className="relative">
                <Icon
                  name="barcode"
                  className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#5B6B7F]"
                />
                <input
                  id="prod-barcode"
                  ref={barcodeRef}
                  type="text"
                  maxLength={64}
                  value={form.barcode}
                  onChange={(event) => updateField('barcode', event.target.value)}
                  placeholder="e.g. 6221048920145"
                  aria-invalid={Boolean(errors.barcode)}
                  className={`${inputCls(errors.barcode)} pl-10 font-mono tabular-nums placeholder:font-sans placeholder:text-[#8A99AD]`}
                />
              </div>
            </Field>
          </div>
        </FormSection>

        <FormSection
          icon="payments"
          title="Pricing & Reorder Thresholds"
          subtitle="Set cost basis, unit price, and Low Stock alert threshold."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              htmlFor="prod-currency"
              label="Currency"
              required
              hint="Fixed for the whole catalogue."
            >
              <input
                id="prod-currency"
                type="text"
                readOnly
                disabled
                value={`${CURRENCY} · US Dollar`}
                aria-readonly="true"
                className={`${inputCls(false)} cursor-default bg-[#F8FAFD] text-[#5B6B7F]`}
              />
            </Field>

            <Field
              htmlFor="prod-cost"
              label={`Unit Cost (${CURRENCY})`}
              required
              error={errors.unitCost}
            >
              <input
                id="prod-cost"
                ref={costRef}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.unitCost}
                onChange={(event) => updateField('unitCost', event.target.value)}
                placeholder="0.00"
                aria-invalid={Boolean(errors.unitCost) || pricingInvalid}
                className={`${inputCls(errors.unitCost || pricingInvalid)} tabular-nums placeholder:text-[#8A99AD]`}
              />
            </Field>

            <Field
              htmlFor="prod-price"
              label={`Unit Price (${CURRENCY})`}
              required
              error={errors.unitPrice}
            >
              <input
                id="prod-price"
                ref={priceRef}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.unitPrice}
                onChange={(event) => updateField('unitPrice', event.target.value)}
                placeholder="0.00"
                aria-invalid={Boolean(errors.unitPrice)}
                className={`${inputCls(errors.unitPrice)} tabular-nums placeholder:text-[#8A99AD]`}
              />
            </Field>

            <Field
              htmlFor="prod-min"
              label="Minimum Stock Level"
              required
              error={errors.minStockLevel}
            >
              <input
                id="prod-min"
                ref={minRef}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.minStockLevel}
                onChange={(event) => updateField('minStockLevel', event.target.value)}
                placeholder="0"
                aria-invalid={Boolean(errors.minStockLevel)}
                className={`${inputCls(errors.minStockLevel)} tabular-nums placeholder:text-[#8A99AD]`}
              />
            </Field>
          </div>

          {pricingInvalid && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#E5484D]/20 bg-[#FFEDEA] px-3.5 py-3 text-sm text-[#93000B]"
            >
              <Icon name="alert" className="h-[18px] w-[18px] flex-none text-[#BF0715]" />
              <span>Unit Cost cannot exceed Unit Price.</span>
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#E4E9F1] bg-[#F8FAFD] p-4 sm:grid-cols-3">
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">
                Unit Profit
              </p>
              <p
                className={`m-0 mt-1 text-[15px] font-bold tabular-nums ${
                  pricingInvalid ? 'text-[#E5484D]' : 'text-[#0F1B2D]'
                }`}
              >
                {profitText}
              </p>
            </div>
            <div className="min-w-0 border-t border-[#E4E9F1] pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">
                Markup / Margin
              </p>
              <p className="m-0 mt-1 break-words text-[15px] font-bold tabular-nums text-[#0B6B4A]">
                {markupPct}% markup · {marginPct}% margin
              </p>
            </div>
            <div className="min-w-0 border-t border-[#E4E9F1] pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">
                Low Stock Trigger
              </p>
              <p className="m-0 mt-1 break-words text-sm font-medium tabular-nums text-[#0F1B2D]">
                Alerts when Sellable &lt; {alertUnits} units
              </p>
            </div>
          </div>
        </FormSection>

        <FormSection
          icon="qr"
          title="Inventory Tracking Rules"
          subtitle="Choose how units are traced across receipts, adjustments, and transfers."
          badge={
            <span
              className={`inline-flex flex-none items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                trackingModes.length
                  ? 'bg-[#E6F4EA] text-[#1E3A2F]'
                  : 'bg-[#EEF2F6] text-[#5B6B7F]'
              }`}
            >
              {trackingLabel}
            </span>
          }
        >
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#E4E9F1] bg-[#F8FAFD] px-3.5 py-3"
          >
            <Icon
              name="lock"
              className={`mt-0.5 h-[18px] w-[18px] flex-none ${
                isEdit ? 'text-[#5B6B7F]' : 'text-[#E5484D]'
              }`}
            />
            <p
              className={`m-0 text-[13px] leading-relaxed ${
                isEdit ? 'text-[#5B6B7F]' : 'text-[#93000B]'
              }`}
            >
              {isEdit
                ? 'Batch and serial tracking flags are locked for existing products and cannot be modified.'
                : 'Batch and serial tracking flags cannot be modified once the product is created. Initial stock balances are recorded via Stock Adjustments or Purchase Receipts.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[720px]:grid-cols-2">
            <label
              className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                isEdit
                  ? ' border-[#E4E9F1] bg-[#F8FAFD]'
                  : form.tracksBatches
                    ? 'cursor-pointer border-[#60D9A7] bg-[#EAF8F2]'
                    : 'cursor-pointer border-[#E4E9F1] bg-white hover:bg-[#F8FAFD]'
              }`}
            >
              <input
                type="checkbox"
                checked={form.tracksBatches}
                disabled={isEdit}
                onChange={(event) => updateField('tracksBatches', event.target.checked)}
                className={`mt-0.5 h-4 w-4 flex-none ${
                  isEdit ? ' accent-[#6B7C93]' : 'cursor-pointer accent-[#006C4C]'
                }`}
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <Icon
                    name="layers"
                    className={`h-[18px] w-[18px] ${
                      !isEdit && form.tracksBatches ? 'text-[#0B6B4A]' : 'text-[#5B6B7F]'
                    }`}
                  />
                  <span className="text-[14px] font-bold text-[#0F1B2D]">Track Batches</span>
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-[#5B6B7F]">
                  Require batch numbers and expiry dates on stock receipts, adjustments, and transfers.
                </span>
              </span>
            </label>

            <label
              className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                isEdit
                  ? ' border-[#E4E9F1] bg-[#F8FAFD]'
                  : form.tracksSerials
                    ? 'cursor-pointer border-[#60D9A7] bg-[#EAF8F2]'
                    : 'cursor-pointer border-[#E4E9F1] bg-white hover:bg-[#F8FAFD]'
              }`}
            >
              <input
                type="checkbox"
                checked={form.tracksSerials}
                disabled={isEdit}
                onChange={(event) => updateField('tracksSerials', event.target.checked)}
                className={`mt-0.5 h-4 w-4 flex-none ${
                  isEdit ? ' accent-[#6B7C93]' : 'cursor-pointer accent-[#006C4C]'
                }`}
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <Icon
                    name="tag"
                    className={`h-[18px] w-[18px] ${
                      !isEdit && form.tracksSerials ? 'text-[#0B6B4A]' : 'text-[#5B6B7F]'
                    }`}
                  />
                  <span className="text-[14px] font-bold text-[#0F1B2D]">
                    Track Serial Numbers
                  </span>
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-[#5B6B7F]">
                  Require unique serial numbers for every unit entering or leaving stock.
                </span>
              </span>
            </label>
          </div>
        </FormSection>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E9F1] pt-4">
          {!isEdit && (
            <Btn onClick={() => handleCreate(true)} disabled={createDisabled}>
              Save &amp; Add Another
            </Btn>
          )}
          <Btn type="submit" variant="primary" disabled={createDisabled}>
            {pending
              ? isEdit
                ? 'Saving…'
                : 'Creating…'
              : isEdit
                ? 'Save Changes'
                : '+ Create Product'}
          </Btn>
        </div>
      </form>

      {!isEdit && created && (
        <Modal onClose={closeAfterCreate}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <div className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#E6F4EA] text-[#0B6B4A]">
                <Icon name="checkCircle" className="h-[22px] w-[22px]" />
              </div>
              <div className="min-w-0">
                <h2 className="m-0 text-[18px] font-bold">Product Created</h2>
                <p className="m-0 mt-1 break-words text-sm text-[#5B6B7F]">
                  {created.name} ({created.sku}) has been added to your Axio ERP catalog.
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={closeAfterCreate}
              className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg text-[#5B6B7F] hover:bg-[#EEF2F6] hover:text-[#0F1B2D]"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E9F1] pt-4">
            <Btn onClick={addAnotherFromModal}>Add Another Product</Btn>
            <Btn variant="primary" onClick={() => navigate('/inventory/products')}>
              View Products →
            </Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
