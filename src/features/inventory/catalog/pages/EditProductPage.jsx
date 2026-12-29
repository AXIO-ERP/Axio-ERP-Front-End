import { useNavigate, useParams } from 'react-router-dom'
import { useProduct } from '@/features/inventory/catalog/hooks.js'
import CreateProductPage from '@/features/inventory/catalog/pages/CreateProductPage.jsx'
import PageHead from '@/shared/layout/PageHead.jsx'
import { Btn, Card, InPlaceMessage, LOAD_ERROR, NO_PERMISSION } from '@/shared/ui/primitives.jsx'

export default function EditProductPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const productQuery = useProduct(id)

  const head = (
    <PageHead
      title="Edit Product"
      subtitle="Update pricing, category, and reorder threshold. SKU and tracking rules are fixed after creation."
      actions={<Btn onClick={() => navigate('/inventory/products')}>Cancel</Btn>}
    />
  )

  if (productQuery.isError) {
    const status = productQuery.error?.response?.status
    return (
      <>
        {head}
        <InPlaceMessage
          tone={status === 403 || status === 404 ? 'muted' : 'danger'}
          message={
            status === 403 ? NO_PERMISSION : status === 404 ? 'Product not found.' : LOAD_ERROR
          }
          onRetry={status === 403 || status === 404 ? undefined : () => productQuery.refetch()}
        />
      </>
    )
  }

  if (!productQuery.data) {
    return (
      <>
        {head}
        <Card>
          <p className="m-0 py-6 text-center text-sm text-[#5B6B7F]">Loading product…</p>
        </Card>
      </>
    )
  }

  return (
    <CreateProductPage
      key={productQuery.data.id}
      mode="edit"
      productId={id}
      product={productQuery.data}
    />
  )
}
