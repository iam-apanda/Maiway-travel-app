import type { ReactNode } from "react";

/** Stroke icons drawn on a 24px grid; they take the text colour. */
function Svg({ size = 20, width = 1.8, children }: { size?: number; width?: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

type P = { size?: number };

export const HomeIcon = ({ size }: P) => (
  <Svg size={size}>
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </Svg>
);
export const CalendarIcon = ({ size }: P) => (
  <Svg size={size}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
  </Svg>
);
export const ChecklistIcon = ({ size }: P) => (
  <Svg size={size}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
  </Svg>
);
export const BagIcon = ({ size }: P) => (
  <Svg size={size}>
    <rect x="4" y="7" width="16" height="13" rx="2" />
    <path d="M9 7V5a3 3 0 0 1 6 0v2" />
  </Svg>
);
export const WalletIcon = ({ size }: P) => (
  <Svg size={size}>
    <rect x="2" y="6" width="20" height="13" rx="2" />
    <path d="M2 10h20M6 15h4" />
  </Svg>
);
export const PlusIcon =({ size = 22 }: P) => (
  <Svg size={size} width={2.4}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const ChevronRight = ({ size = 16 }: P) => (
  <Svg size={size} width={2.2}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
export const ChevronLeft = ({ size = 20 }: P) => (
  <Svg size={size} width={2}>
    <path d="M15 18l-6-6 6-6" />
  </Svg>
);
export const MapIcon = ({ size }: P) => (
  <Svg size={size}>
    <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
    <path d="M9 4v14M15 6v14" />
  </Svg>
);
export const PinIcon = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Svg>
);
export const PlaneIcon = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <path d="M10.5 13.5L3 11l1.5-1.5 7.5 1L17 5.5a2 2 0 0 1 3 3L15 13.5l1 7.5-1.5 1.5-2.5-7.5L9 18v2.5L7.5 22 6 18l-4-1.5L3.5 15H6z" />
  </Svg>
);
export const ClockIcon = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
export const UsersIcon = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.2 2.2 3.8 5" />
  </Svg>
);
export const SearchIcon = ({ size = 20 }: P) => (
  <Svg size={size}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </Svg>
);
export const BellIcon = ({ size = 20 }: P) => (
  <Svg size={size}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
    <path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
  </Svg>
);
export const CloseIcon = ({ size = 18 }: P) => (
  <Svg size={size}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const PencilIcon = ({ size = 18 }: P) => (
  <Svg size={size}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Svg>
);
