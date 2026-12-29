import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
}

export function IconUpload(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
      <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
    </svg>
  )
}

export function IconCheck(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2l2.4 2.4 4.6-4.8" />
    </svg>
  )
}

export function IconWarn(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4.5l8 14H4l8-14z" />
      <path d="M12 10v4m0 2.6v.2" />
    </svg>
  )
}

export function IconFail(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </svg>
  )
}

export function IconSkip(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12h7" />
    </svg>
  )
}

export function IconDownload(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4v11m0 0l-4-4m4 4l4-4" />
      <path d="M5 19h14" />
    </svg>
  )
}

export function IconPrinter(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 9V4h10v5" />
      <rect x="4" y="9" width="16" height="7" rx="1.6" />
      <path d="M7 16h10v4H7z" />
    </svg>
  )
}

export function IconRotateLeft(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 9V5m0 4h4" />
      <path d="M4.6 9.6A8 8 0 1 0 12 4" />
    </svg>
  )
}

export function IconRotateRight(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 9V5m0 4h-4" />
      <path d="M19.4 9.6A8 8 0 1 1 12 4" />
    </svg>
  )
}


export function IconShield(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5l7 2.6v5.4c0 4.2-2.9 7.3-7 8.9-4.1-1.6-7-4.7-7-8.9V6.1l7-2.6z" />
      <path d="M9.2 12l2 2 3.6-3.8" />
    </svg>
  )
}

export function IconClose(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function IconReset(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 12a8 8 0 1 0 2.7-6" />
      <path d="M4 4v4.5h4.5" />
    </svg>
  )
}

