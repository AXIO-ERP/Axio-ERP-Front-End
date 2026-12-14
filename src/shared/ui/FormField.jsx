// Label, control and an inline error (the design's red field error text).
export default function FormField({ label, required = false, error, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block font-medium">
        {label}
        {required && ' *'}
      </span>
      {children}
      {error && (
        <span role="alert" className="mt-1 block text-xs text-[#E5484D]">
          {error}
        </span>
      )}
    </label>
  )
}
