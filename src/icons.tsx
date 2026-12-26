// Simple line icons. Every icon except play/pause sits beside a visible Hindi word.
const common = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const PlayIcon = () => <svg {...common} width={36} height={36}><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
export const PauseIcon = () => <svg {...common} width={36} height={36}><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" /></svg>
export const BackIcon = () => <svg {...common}><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4v4h4" /></svg>
export const ForwardIcon = () => <svg {...common}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" /></svg>
export const MoreIcon = () => <svg {...common}><circle cx="5" cy="12" r="1.5" fill="currentColor" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /><circle cx="19" cy="12" r="1.5" fill="currentColor" /></svg>
export const ArrowDownIcon = () => <svg {...common}><path d="M12 5v14M6 13l6 6 6-6" /></svg>
