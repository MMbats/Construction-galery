// Circular progress indicator with the percentage in the middle.
export default function ProgressRing({ value, size = 76 }) {
  const r = 30
  const c = 2 * Math.PI * r
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={`${value}% complete`}>
      <circle cx="36" cy="36" r={r} fill="none" stroke="var(--line)" strokeWidth="7" />
      <circle
        cx="36" cy="36" r={r} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${(c * value) / 100} ${c}`} transform="rotate(-90 36 36)"
      />
      <text x="36" y="41" textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--ink)">{value}%</text>
    </svg>
  )
}
