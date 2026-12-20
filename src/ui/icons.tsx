import type { SVGProps } from 'react'
import type { FavoritesIconMode } from './displayPrefs'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Svg({ size = 18, children, ...props }: IconProps) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      className="logo-mark"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M20.5 8.2a9.3 9.3 0 1 0 3.3 12.7A8.1 8.1 0 0 1 20.5 8.2z"
        fill="currentColor"
        opacity="0.9"
      />
      <path
        d="M22.3 10.3l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"
        fill="currentColor"
      />
    </svg>
  )
}

export function HeartIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 20.4l-1.2-1.1C6.2 15.1 3.4 12.6 3.4 9.4 3.4 6.9 5.3 5 7.8 5c1.4 0 2.8.7 3.7 1.8L12 7.5l.5-.7C13.4 5.7 14.8 5 16.2 5c2.5 0 4.4 1.9 4.4 4.4 0 3.2-2.8 5.7-7.4 9.9L12 20.4z" />
    </Svg>
  )
}

export function BookmarkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-3.8L5.5 20V5.5a1 1 0 0 1 1-1z" />
    </Svg>
  )
}

export function FavoritesIcon({
  mode,
  filled = false,
  ...props
}: IconProps & { mode: FavoritesIconMode; filled?: boolean }) {
  const common = {
    ...props,
    'data-icon': mode,
    fill: filled ? 'currentColor' : 'none',
  }
  return mode === 'bookmark' ? <BookmarkIcon {...common} /> : <HeartIcon {...common} />
}

export function SunIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </Svg>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20.2 14.2A8.4 8.4 0 0 1 9.8 3.8a8.6 8.6 0 1 0 10.4 10.4z" />
    </Svg>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.7" />
      <path d="M12 7.4V12l3 1.8" />
    </Svg>
  )
}

export function UserIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8.2" r="3.7" />
      <path d="M5 20c.6-3.5 3.2-5.5 7-5.5s6.4 2 7 5.5" />
    </Svg>
  )
}

export function LoginIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M13.5 4.5h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-5" />
      <path d="M10 16l4-4-4-4M14 12H4" />
    </Svg>
  )
}

export function SparkleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" />
      <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
      <path d="M5.5 15.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z" />
    </Svg>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Svg>
  )
}

export function CardsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="7" y="3.8" width="10" height="14" rx="1.8" />
      <path d="M5 6.8v11.7a1.8 1.8 0 0 0 1.8 1.8h9.4" />
      <path d="M12 8l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1L12 8z" />
    </Svg>
  )
}

export function MessageIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3v-3h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" />
      <path d="M8 10h8M8 13h5" />
    </Svg>
  )
}
