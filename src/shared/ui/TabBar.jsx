// The design's tab row (.tabs). tabs: [{ key, label }]
export default function TabBar({ tabs, current, onChange }) {
  return (
    <div role="tablist" className="mb-4 flex gap-6 overflow-x-auto border-b border-[#E4E9F1]">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={tab.key === current}
          onClick={() => onChange(tab.key)}
          className={`cursor-pointer whitespace-nowrap py-[10px] ${
            tab.key === current
              ? 'border-b-2 border-[#60D9A7] font-semibold text-[#0F1B2D]'
              : 'text-[#5B6B7F]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
