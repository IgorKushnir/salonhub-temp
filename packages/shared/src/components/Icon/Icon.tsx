const paths = {
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4" />,
  pin: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2.5" />
    </>
  ),
  heart: <path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.8.7-.8a5 5 0 0 1 7.1 7.1Z" />,
  share: <path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6" />,
  'arrow-left': <path d="M20 12H4m0 0 6-6m-6 6 6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  user: <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1z" />,
  login: <path d="M10 4h10v16H10M4 12h11m0 0-4-4m4 4-4 4" />,
  logout: <path d="M14 4H4v16h10M9 12h11m0 0-4-4m4 4-4 4" />,
  globe: (
    <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c5 5 5 13 0 18m0-18c-5 5-5 13 0 18" />
  ),
  'chevron-right': <path d="m9 5 7 7-7 7" />,
  briefcase: <path d="M4 8h16v12H4zM9 8V5h6v3M4 13h16" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v5m8-5v5" />,
  check: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 3 3 5-6" />,
  users: (
    <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-9.5a3 3 0 0 0 0-6m2 9.5a5.5 5.5 0 0 1 3 5" />
  ),
  chat: <path d="M4 5h16v12H9l-5 4zM8 9h8m-8 4h5" />,
  chart: <path d="M4 20h16M7 20v-7m5 7V5m5 15v-10" />,
  image: <path d="M4 5h16v14H4zm0 11 5-5 4 4 3-3 4 4M15 9h.01" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2" />,
  percent: (
    <path d="m7 17 10-10M8 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
  ),
  tag: <path d="M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01" />,
  phone: (
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z" />
  ),
};

export type IconName = keyof typeof paths;

export interface IconProps {
  name: IconName;
  /** Fills the shape, for example a chosen heart. */
  filled?: boolean;
  className?: string;
}

/** Line icon in the color of the text. It is decoration: say what it means next to it. */
export function Icon({ name, filled = false, className = 'size-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-icon={name}
      className={`shrink-0 ${className}`}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
