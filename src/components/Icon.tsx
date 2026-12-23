type IconName = "l" | "r" | "reset" | "dl" | "img" | "none" | "shuffle" | "save" | "check" | "search" | "grid" | "chart";

const PATHS: Record<IconName, string[]> = {
  l: ["m15 18-6-6 6-6"],
  r: ["m9 18 6-6-6-6"],
  reset: ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"],
  dl: ["M12 15V3", "m7 10 5 5 5-5", "M5 21h14"],
  img: ["M3 3h18v18H3z", "M9 9h.01", "m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"],
  none: ["M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0", "m5.7 5.7 12.6 12.6"],
  save: ["M6 4h12v16l-6-4-6 4z"],
  check: ["m5 12 5 5 9-10"],
  search: ["m20 20-4-4"],
  grid: [
    "M4 4h6.5v6.5H4z",
    "M13.5 4H20v6.5h-6.5z",
    "M4 13.5h6.5V20H4z",
    "M13.5 13.5H20V20h-6.5z",
  ],
  chart: ["M5 19V11", "M12 19V5", "M19 19v-6"],
  shuffle: [
    "m16 3 4 4-4 4",
    "m16 17 4 4-4 4",
    "M4 7h3.5a4 4 0 0 1 3.4 1.9l.2.3",
    "M4 17h3.5a4 4 0 0 0 3.4-1.9L15 9.5A4 4 0 0 1 18.4 7.6H20",
    "M20 16.5h-1.6a4 4 0 0 1-3.4-1.9l-.3-.5",
  ],
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {name === "none" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m5.7 5.7 12.6 12.6" />
        </>
      ) : null}
      {name === "img" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
        </>
      ) : null}
      {name === "search" ? (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4-4" />
        </>
      ) : null}
      {name !== "none" && name !== "img" && name !== "search"
        ? PATHS[name].map((d) => <path key={d} d={d} />)
        : null}
    </svg>
  );
}
