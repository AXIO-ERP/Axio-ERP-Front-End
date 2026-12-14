import { useEffect, useState } from 'react'

// "⋯" button with a popover, as in the design. The popover uses fixed positioning
// so the table's horizontal scroll area cannot clip it.
// items: [{ label, onSelect, danger? }]
export default function RowMenu({ items, label }) {
  const [position, setPosition] = useState(null)

  useEffect(() => {
    if (!position) return undefined
    const close = () => setPosition(null)
    const onKey = (event) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [position])

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          if (position) {
            setPosition(null)
            return
          }
          const rect = event.currentTarget.getBoundingClientRect()
          setPosition({ top: rect.bottom + 4, right: window.innerWidth - rect.right })
        }}
        className="cursor-pointer rounded-lg border border-[#E4E9F1] bg-white px-[10px] py-[2px] text-base font-medium leading-none text-[#0F1B2D]"
      >
        ⋯
      </button>

      {position && (
        <div
          role="menu"
          onMouseDown={(event) => event.stopPropagation()}
          style={{ top: position.top, right: position.right }}
          className="fixed z-20 min-w-[190px] rounded-[10px] border border-[#E4E9F1] bg-white p-[6px] shadow-[0_8px_24px_rgba(15,27,45,.12)]"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={(event) => {
                event.stopPropagation()
                setPosition(null)
                item.onSelect()
              }}
              className={`block w-full cursor-pointer rounded-lg border-0 bg-transparent px-[10px] py-2 text-left hover:bg-[#EEF3FB] ${
                item.danger ? 'text-[#E5484D]' : 'text-[#0F1B2D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
