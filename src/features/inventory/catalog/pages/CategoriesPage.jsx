import { useEffect, useMemo, useRef, useState } from 'react'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '@/features/inventory/catalog/hooks.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import {
  Btn,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Modal,
  inputClass,
} from '@/shared/ui/primitives.jsx'

const EMPTY_LIST = []
const CONFLICT_NOTE =
  'Categories with child subcategories or assigned products cannot be deleted until dependencies are moved or reassigned.'

const ICON_PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
  tree: '<rect x="3" y="3" width="7" height="4" rx="1"/><rect x="14" y="10" width="7" height="4" rx="1"/><rect x="14" y="17" width="7" height="4" rx="1"/><path d="M6.5 7v12H14"/><path d="M6.5 12H14"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  folderOpen:
    '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1H6.4a2 2 0 0 0-1.9 1.4L3 17V7Z"/><path d="M3.4 18.2 5.1 12a1 1 0 0 1 1-.6h14.4a1 1 0 0 1 .96 1.3l-1.4 4.7a2 2 0 0 1-1.9 1.4H5.2a1.8 1.8 0 0 1-1.8-1.6Z"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  more: '<circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  drag: '<circle cx="9" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1" fill="currentColor" stroke="none"/>',
  check: '<path d="m5 12 4 4L19 7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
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

function apiError(error) {
  const envelope = error?.response?.data?.error
  const detail = envelope?.details?.find((item) =>
    String(item.field ?? '').toLowerCase().endsWith('name'),
  )
  const network = Boolean(error?.isAxiosError && !error.response)
  return {
    status: error?.response?.status,
    code: envelope?.code,
    message:
      detail?.message ??
      envelope?.message ??
      (network ? 'Couldn’t reach the server.' : null),
  }
}

function buildTree(categories) {
  const sorted = [...categories].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  )
  const byId = new Map(sorted.map((category) => [category.id, category]))
  const childrenByParent = new Map()
  for (const category of sorted) {
    const parentId =
      category.parentCategoryId != null &&
      category.parentCategoryId !== category.id &&
      byId.has(category.parentCategoryId)
        ? category.parentCategoryId
        : null
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, [])
    childrenByParent.get(parentId).push(category)
  }
  return {
    sorted,
    byId,
    childrenByParent,
    roots: childrenByParent.get(null) ?? [],
  }
}

function pathFor(category, byId) {
  const path = []
  const seen = new Set()
  let current = category
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    path.unshift(current)
    current = current.parentCategoryId != null ? byId.get(current.parentCategoryId) : null
  }
  return path
}

function ParentDropdown({
  parentId,
  onChange,
  byId,
  childrenByParent,
  forbiddenIds,
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const options = useMemo(() => {
    const list = []
    const walk = (parent, depth) => {
      for (const category of childrenByParent.get(parent) ?? []) {
        list.push({ category, depth })
        walk(category.id, depth + 1)
      }
    }
    walk(null, 0)
    return list
  }, [childrenByParent])

  const selectedName = parentId != null ? byId.get(parentId)?.name : null

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#E4E9F1] bg-white px-[10px] py-2 text-left text-[#0F1B2D] focus:outline-2 focus:outline-[#60D9A7]"
      >
        <span className="truncate">{selectedName ?? 'None (Root Category)'}</span>
        <Icon
          name="chevronDown"
          className={`h-[18px] w-[18px] text-[#5B6B7F] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Parent category options"
          className="absolute inset-x-0 top-full z-30 mt-1.5 flex max-h-[min(15rem,45vh)] flex-col gap-0.5 overflow-y-auto rounded-lg border border-[#E4E9F1] bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="option"
            aria-selected={parentId == null}
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md py-2 pr-2 text-left text-sm hover:bg-[#F4F7FA] ${
              parentId == null ? 'bg-[#E6F4EA] font-medium text-[#1E3A2F]' : 'text-[#0F1B2D]'
            }`}
            style={{ paddingLeft: '10px' }}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Icon name="tree" className="h-4 w-4 text-[#5B6B7F]" />
              <span className="truncate">None (Root Category)</span>
            </span>
            {parentId == null && <Icon name="check" className="h-4 w-4 text-[#006C4C]" />}
          </button>

          <div className="my-1 border-t border-[#E4E9F1]" />

          {options.map(({ category, depth }) => {
            const disabled = forbiddenIds.has(category.id)
            const selected = parentId === category.id
            return (
              <button
                key={category.id}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={disabled}
                onClick={() => {
                  if (disabled) return
                  onChange(category.id)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-md py-2 pr-2 text-left text-sm ${
                  disabled
                    ? 'cursor-not-allowed opacity-45'
                    : selected
                      ? 'cursor-pointer bg-[#E6F4EA] font-medium text-[#1E3A2F]'
                      : 'cursor-pointer text-[#0F1B2D] hover:bg-[#F4F7FA]'
                }`}
                style={{ paddingLeft: `${depth * 16 + 10}px` }}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Icon name="folder" className="h-4 w-4 text-[#5B6B7F]" />
                  <span className="truncate">
                    {category.name}
                    {disabled ? ' (Invalid)' : ''}
                  </span>
                </span>
                {selected && <Icon name="check" className="h-4 w-4 text-[#006C4C]" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CategoryModal({
  editing,
  defaultParentId,
  byId,
  childrenByParent,
  onClose,
  onSaved,
}) {
  const createMutation = useCreateCategory()
  const updateMutation = useUpdateCategory()
  const isEdit = Boolean(editing)
  const [name, setName] = useState(editing?.name ?? '')
  const [parentId, setParentId] = useState(
    editing ? (editing.parentCategoryId ?? null) : (defaultParentId ?? null),
  )
  const [error, setError] = useState('')
  const pending = createMutation.isPending || updateMutation.isPending

  const title = isEdit
    ? 'Edit / Move Category'
    : defaultParentId != null
      ? 'Add Subcategory'
      : 'Add Category'

  const forbiddenIds = useMemo(() => {
    const ids = new Set()
    if (!editing) return ids
    const stack = [editing.id]
    while (stack.length) {
      const id = stack.pop()
      if (ids.has(id)) continue
      ids.add(id)
      for (const child of childrenByParent.get(id) ?? []) stack.push(child.id)
    }
    return ids
  }, [editing, childrenByParent])

  const close = () => {
    if (!pending) onClose()
  }

  const submit = async (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Category name is required.')
      return
    }
    setError('')
    try {
      const body = { name: trimmed, parentCategoryId: parentId ?? null }
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: editing.id, ...body })
        : await createMutation.mutateAsync(body)
      onSaved(saved, isEdit)
    } catch (err) {
      const parsed = apiError(err)
      setError(
        parsed.code === 'CATEGORY_NAME_EXISTS'
          ? 'A category with this name already exists (CATEGORY_NAME_EXISTS).'
          : (parsed.message ?? 'Couldn’t save the category.'),
      )
    }
  }

  return (
    <Modal onClose={close}>
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E9F1] pb-3">
        <h3 className="m-0 text-lg font-bold">{title}</h3>
        <button
          type="button"
          aria-label="Close modal"
          onClick={close}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#5B6B7F] hover:bg-[#EEF2F6]"
        >
          <Icon name="close" />
        </button>
      </div>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-4" noValidate>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-[#0F1B2D]">Category Name</span>
          <input
            type="text"
            required
            maxLength={100}
            autoFocus
            placeholder="e.g. Gaming Laptops"
            aria-label="Category Name"
            aria-invalid={error && !name.trim() ? 'true' : undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </label>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-[#0F1B2D]">Parent Category</span>
          <ParentDropdown
            parentId={parentId}
            onChange={setParentId}
            byId={byId}
            childrenByParent={childrenByParent}
            forbiddenIds={forbiddenIds}
          />
          <span className="text-xs text-[#5B6B7F]">
            A category cannot be placed under itself or its descendants.
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#E5484D]/25 bg-[#FFEDEA] px-3 py-2 text-sm text-[#93000B]"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E9F1] pt-4">
          <Btn onClick={close} disabled={pending}>
            Cancel
          </Btn>
          <Btn type="submit" variant="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save Category'}
          </Btn>
        </div>
      </form>
    </Modal>
  )
}

export default function CategoriesPage() {
  const toast = useToast()
  const canManage = useHasPermission('inventory.category.manage')
  const categoriesQuery = useCategories(true)
  const deleteMutation = useDeleteCategory()

  const [search, setSearch] = useState('')
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [selectedId, setSelectedId] = useState(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [openMenuId, setOpenMenuId] = useState(null)
  const [menuUp, setMenuUp] = useState(false)
  const [blockedId, setBlockedId] = useState(null)
  const [modal, setModal] = useState(null)

  const categories = categoriesQuery.data?.items ?? EMPTY_LIST
  const { sorted, byId, childrenByParent, roots } = useMemo(
    () => buildTree(categories),
    [categories],
  )

  const normalizedQuery = search.trim().toLowerCase()

  const matchingIds = useMemo(() => {
    if (!normalizedQuery) return null
    const ids = new Set()
    for (const category of sorted) {
      if (!category.name.toLowerCase().includes(normalizedQuery)) continue
      let current = category
      let guard = 0
      while (current && guard++ < 100) {
        ids.add(current.id)
        current = current.parentCategoryId != null ? byId.get(current.parentCategoryId) : null
      }
    }
    return ids
  }, [sorted, byId, normalizedQuery])

  const effectiveExpanded = useMemo(() => {
    if (!matchingIds) return expandedIds
    const next = new Set(expandedIds)
    for (const id of matchingIds) next.add(id)
    return next
  }, [expandedIds, matchingIds])

  useEffect(() => {
    if (openMenuId == null) return undefined
    const onPointerDown = (event) => {
      if (!event.target.closest('[data-category-menu]')) setOpenMenuId(null)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpenMenuId(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenuId])

  const detailsCategory =
    detailsOpen && selectedId != null ? (byId.get(selectedId) ?? null) : null

  const listError = categoriesQuery.isError && !categoriesQuery.data
  const isPending = categoriesQuery.isPending

  const toggleMenu = (event, categoryId) => {
    if (openMenuId === categoryId) {
      setOpenMenuId(null)
      return
    }
    const button = event.currentTarget.getBoundingClientRect()
    setMenuUp(window.innerHeight - button.bottom < 160)
    setOpenMenuId(categoryId)
  }

  const toggleExpanded = (id) => {
    setExpandedIds((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectCategory = (id) => {
    setSelectedId(id)
    setBlockedId(null)
    setOpenMenuId(null)
  }

  const openDetails = (id) => {
    setSelectedId(id)
    setBlockedId(null)
    setDetailsOpen(true)
    setOpenMenuId(null)
  }

  const closeDetails = () => {
    setDetailsOpen(false)
    setBlockedId(null)
  }

  const openCreate = (parentId = null) => {
    setOpenMenuId(null)
    setModal({ editing: null, defaultParentId: parentId })
  }

  const openEdit = (category) => {
    setOpenMenuId(null)
    setModal({ editing: category, defaultParentId: null })
  }

  const handleDelete = (category) => {
    setOpenMenuId(null)
    const children = childrenByParent.get(category.id) ?? []
    if (children.length > 0) {
      setSelectedId(category.id)
      setDetailsOpen(true)
      setBlockedId(category.id)
      return
    }
    if (deleteMutation.isPending) return
    deleteMutation.mutate(category.id, {
      onSuccess: () => {
        toast('Category deleted')
        setExpandedIds((previous) => {
          if (!previous.has(category.id)) return previous
          const next = new Set(previous)
          next.delete(category.id)
          return next
        })
        if (selectedId === category.id) {
          setSelectedId(null)
          setDetailsOpen(false)
        }
        if (blockedId === category.id) setBlockedId(null)
      },
      onError: (error) => {
        const parsed = apiError(error)
        if (parsed.status === 409) {
          setSelectedId(category.id)
          setDetailsOpen(true)
          setBlockedId(category.id)
        }
        toast(
          parsed.message
            ? `Couldn’t delete category: ${parsed.message}`
            : 'Couldn’t delete category.',
        )
      },
    })
  }

  const handleSaved = (saved, isEdit) => {
    setModal(null)
    setSearch('')
    setBlockedId(null)
    setSelectedId(saved.id)
    setExpandedIds((previous) => {
      const next = new Set(previous)
      let cursor = saved.parentCategoryId ?? null
      let guard = 0
      while (cursor != null && guard++ < 100) {
        next.add(cursor)
        cursor = byId.get(cursor)?.parentCategoryId ?? null
      }
      return next
    })
    toast(isEdit ? 'Category updated' : 'Category created')
  }

  const renderNode = (category, depth) => {
    if (matchingIds && !matchingIds.has(category.id)) return null
    const children = childrenByParent.get(category.id) ?? []
    const hasChildren = children.length > 0
    const isExpanded = effectiveExpanded.has(category.id)
    const isSelected = selectedId === category.id
    const isMenuOpen = openMenuId === category.id

    return (
      <div key={category.id}>
        <div
          role="treeitem"
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-selected={isSelected}
          className={`relative flex items-center justify-between gap-1 rounded-lg py-2 pr-2 transition-colors ${
            isMenuOpen ? 'z-30' : ''
          } ${
            isSelected
              ? 'bg-[#E6F4EA] text-[#1E3A2F]'
              : 'text-[#0F1B2D] hover:bg-[#F4F7FA]'
          }`}
          style={{ paddingLeft: `${depth * 24 + 8}px` }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
            <Icon
              name="drag"
              className="hidden h-4 w-4 text-[#CBD5E1] sm:inline-block"
            />
            {hasChildren ? (
              <button
                type="button"
                aria-label={`Toggle ${category.name}`}
                aria-expanded={isExpanded}
                onClick={() => toggleExpanded(category.id)}
                className="inline-flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-md text-[#5B6B7F] hover:bg-[#EEF2F6]"
              >
                <Icon name={isExpanded ? 'chevronDown' : 'chevronRight'} />
              </button>
            ) : (
              <span className="inline-flex h-6 w-6 flex-none items-center justify-center" aria-hidden="true">
                <span className="h-1.5 w-1.5 rounded-full bg-[#CBD5E1]" />
              </span>
            )}
            <button
              type="button"
              title={category.name}
              onClick={() => selectCategory(category.id)}
              onDoubleClick={() => openDetails(category.id)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
            >
              <Icon
                name={hasChildren && isExpanded ? 'folderOpen' : 'folder'}
                className={`h-[18px] w-[18px] ${isSelected ? 'text-[#006C4C]' : 'text-[#475569]'}`}
              />
              <span className="truncate text-sm">{category.name}</span>
              {hasChildren && (
                <span className="flex-none text-xs font-semibold text-[#5B6B7F] tabular-nums">
                  ({children.length})
                </span>
              )}
            </button>
          </div>

          <div data-category-menu className="relative flex-none">
            <button
              type="button"
              aria-label={`Category actions for ${category.name}`}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={(event) => toggleMenu(event, category.id)}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#5B6B7F] hover:bg-[#EEF2F6]"
            >
              <Icon name="more" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className={`absolute right-0 z-20 flex w-44 flex-col gap-0.5 rounded-lg border border-[#E4E9F1] bg-white p-1 shadow-lg ${
                  menuUp ? 'bottom-full mb-1' : 'top-full mt-1'
                }`}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openDetails(category.id)}
                  className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm text-[#0F1B2D] hover:bg-[#F4F7FA]"
                >
                  View Details
                </button>
                {canManage && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openCreate(category.id)}
                      className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm text-[#0F1B2D] hover:bg-[#F4F7FA]"
                    >
                      Add Subcategory
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openEdit(category)}
                      className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm text-[#0F1B2D] hover:bg-[#F4F7FA]"
                    >
                      Edit / Move
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleDelete(category)}
                      className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm text-[#BF0715] hover:bg-[#FFEDEA]"
                    >
                      Delete Category
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-1 flex flex-col gap-1">
            {children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  let treeBody
  if (isPending) {
    treeBody = <p className="m-0 px-3 py-8 text-center text-sm text-[#5B6B7F]">Loading…</p>
  } else if (sorted.length === 0) {
    treeBody = (
      <p className="m-0 px-3 py-8 text-center text-sm text-[#5B6B7F]">No categories yet.</p>
    )
  } else if (matchingIds && matchingIds.size === 0) {
    treeBody = (
      <p className="m-0 px-3 py-8 text-center text-sm text-[#5B6B7F]">
        No categories match your search.
      </p>
    )
  } else {
    treeBody = roots.map((root) => renderNode(root, 0))
  }

  const summary = isPending
    ? 'Loading…'
    : `${roots.length} root categories · ${sorted.length} total`

  return (
    <>
      <PageHead
        title="Categories"
        subtitle="Organize products into structured category groups."
        actions={
          canManage ? (
            <Btn variant="primary" onClick={() => openCreate(null)}>
              + Add Category
            </Btn>
          ) : undefined
        }
      />

      {listError ? (
        categoriesQuery.error?.response?.status === 403 ? (
          <InPlaceMessage tone="muted" message={NO_PERMISSION} />
        ) : (
          <InPlaceMessage message={LOAD_ERROR} onRetry={() => categoriesQuery.refetch()} />
        )
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex w-full items-center sm:w-72">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#5B6B7F]"
                />
                <input
                  type="search"
                  aria-label="Search categories"
                  placeholder="Search categories..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="border-r border-[#E4E9F1] pr-2 text-sm text-[#5B6B7F] tabular-nums">
                  {summary}
                </span>
                <Btn
                  onClick={() => setExpandedIds(new Set(sorted.map((category) => category.id)))}
                  disabled={isPending || sorted.length === 0}
                >
                  Expand All
                </Btn>
                <Btn
                  onClick={() => setExpandedIds(new Set())}
                  disabled={expandedIds.size === 0}
                >
                  Collapse All
                </Btn>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <section
              aria-label="Category hierarchy tree"
              className={`min-w-0 rounded-xl border border-[#E4E9F1] bg-white ${
                detailsCategory ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-[11px] border-b border-[#E4E9F1] bg-[#F8FAFD] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon name="tree" className="h-[18px] w-[18px] text-[#0B6B4A]" />
                  <h2 className="m-0 text-base font-bold">Product Categories</h2>
                </div>
                <span className="hidden text-xs text-[#5B6B7F] sm:inline">
                  Frontend tree from parentCategoryId
                </span>
              </div>

              <div
                role="tree"
                aria-label="Product categories"
                className="flex flex-col gap-1 p-2 pb-3 sm:p-3 sm:pb-4"
              >
                {treeBody}
              </div>
            </section>

            {detailsCategory && (
              <aside
                aria-label="Category details"
                className="min-w-0 rounded-xl border border-[#E4E9F1] bg-white p-4 sm:p-5 lg:col-span-5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#E4E9F1] pb-4">
                  <div className="min-w-0">
                    <p className="m-0 text-[11px] font-semibold uppercase tracking-wider text-[#5B6B7F]">
                      Selected Category
                    </p>
                    <h2 className="m-0 mt-1 break-words text-xl font-bold">
                      {detailsCategory.name}
                    </h2>
                  </div>
                  <div className="flex flex-none items-center gap-1">
                    <span className="rounded-md border border-[#E4E9F1] bg-[#EEF2F6] px-2 py-0.5 font-mono text-[11px] text-[#5B6B7F] tabular-nums">
                      ID: {detailsCategory.id}
                    </span>
                    <button
                      type="button"
                      aria-label="Close category details"
                      onClick={closeDetails}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#5B6B7F] hover:bg-[#EEF2F6]"
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-4">
                  <DetailBlock label="Parent Category">
                    <span className="break-words text-sm">
                      {detailsCategory.parentCategoryId != null &&
                      byId.get(detailsCategory.parentCategoryId)
                        ? byId.get(detailsCategory.parentCategoryId).name
                        : 'None (Root Category)'}
                    </span>
                  </DetailBlock>

                  <DetailBlock label="Full Hierarchy Path">
                    <span className="flex flex-wrap items-center gap-1 text-sm font-medium text-[#0B6B4A]">
                      {pathFor(detailsCategory, byId).map((item, index) => (
                        <span key={item.id} className="inline-flex min-w-0 items-center gap-1">
                          {index > 0 && (
                            <Icon
                              name="chevronRight"
                              className="h-3.5 w-3.5 text-[#5B6B7F]"
                            />
                          )}
                          <span className="break-words">{item.name}</span>
                        </span>
                      ))}
                    </span>
                  </DetailBlock>

                  <DetailBlock label="Direct Subcategories">
                    <span className="break-words text-sm tabular-nums">
                      {(() => {
                        const children = childrenByParent.get(detailsCategory.id) ?? []
                        return children.length > 0
                          ? `${children.length} (${children.map((child) => child.name).join(', ')})`
                          : '0 subcategories (Leaf category)'
                      })()}
                    </span>
                  </DetailBlock>

                  {blockedId === detailsCategory.id && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/25 bg-[#FFEDE3] p-3"
                    >
                      <Icon name="info" className="mt-0.5 h-[18px] w-[18px] text-[#904D00]" />
                      <p className="m-0 text-sm text-[#6E3900]">{CONFLICT_NOTE}</p>
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        </>
      )}

      {modal && (
        <CategoryModal
          editing={modal.editing}
          defaultParentId={modal.defaultParentId}
          byId={byId}
          childrenByParent={childrenByParent}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  )
}

function DetailBlock({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B7F]">
        {label}
      </span>
      {children}
    </div>
  )
}
