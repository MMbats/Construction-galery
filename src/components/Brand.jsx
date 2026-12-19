// Logo mark + name, used in the header and on the sign-in pages.
export default function Brand({ small = false }) {
  return (
    <span className={'brand' + (small ? ' small' : '')}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M3 11.5 12 4l9 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 10.5V20h12v-9.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M6 15h12" stroke="#f0b429" strokeWidth="2" />
      </svg>
      Site Progress
    </span>
  )
}
