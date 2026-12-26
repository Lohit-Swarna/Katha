// Simple line icons. Every icon except play/pause sits beside a visible Hindi word.
const common = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const PlayIcon = () => <svg {...common} width={36} height={36}><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
export const PauseIcon = () => <svg {...common} width={36} height={36}><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" /></svg>
export const BackIcon = () => <svg {...common}><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4v4h4" /></svg>
export const ForwardIcon = () => <svg {...common}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" /></svg>
export const MoreIcon = () => <svg {...common}><circle cx="5" cy="12" r="1.5" fill="currentColor" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /><circle cx="19" cy="12" r="1.5" fill="currentColor" /></svg>
export const ArrowDownIcon = () => <svg {...common}><path d="M12 5v14M6 13l6 6 6-6" /></svg>
export const HomeIcon = () => <svg {...common} width={24} height={24}><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></svg>
export const SettingsIcon = () => <svg {...common} width={24} height={24}><path d="M5 7h9M18 7h1M5 17h3M12 17h7" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
export const InfoIcon = () => <svg {...common} width={24} height={24}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
export const ChevronLeftIcon = () => <svg {...common} width={24} height={24}><path d="m14.5 6-6 6 6 6" /></svg>
export const ChevronRightIcon = () => <svg {...common} width={24} height={24}><path d="m9.5 6 6 6-6 6" /></svg>
export const CheckIcon = () => <svg {...common} width={20} height={20}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
export const HeadphonesIcon = () => <svg {...common} width={22} height={22}><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3.5" y="14" width="4" height="6" rx="1.5" /><rect x="16.5" y="14" width="4" height="6" rx="1.5" /></svg>
export const BookIcon = () => <svg {...common} width={22} height={22}><path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Z" /><path d="M12 6.5v13" /></svg>
