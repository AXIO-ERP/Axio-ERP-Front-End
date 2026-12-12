// The design's page header card: title, subtitle and an optional actions area.
export default function PageHead({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9F1] bg-white p-5">
      <div>
        <h1 className="m-0 text-[26px] font-bold">{title}</h1>
        <p className="mt-1 text-[#5B6B7F]">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">{actions}</div>
    </div>
  )
}
