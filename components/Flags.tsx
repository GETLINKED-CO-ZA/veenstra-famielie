import type { Lang } from "@/lib/i18n";

// Small hand-drawn SVG flags. (Emoji flags don't show up on Windows computers, so we draw them instead.)
const heart = "M0 -2.2C-4.5 -7 -9 -1 0 5.5C9 -1 4.5 -7 0 -2.2Z";

export function Flag({ lang, className }: { lang: Lang; className?: string }) {
  const common = { className, viewBox: "0 0 90 60", preserveAspectRatio: "xMidYMid slice" as const, "aria-hidden": true, focusable: false };
  if (lang === "nl")
    return (
      <svg {...common}>
        <rect width="90" height="20" fill="#AE1C28" />
        <rect y="20" width="90" height="20" fill="#fff" />
        <rect y="40" width="90" height="20" fill="#21468B" />
      </svg>
    );
  if (lang === "en")
    return (
      <svg {...common} viewBox="0 0 60 30">
        <clipPath id="uk-clip"><rect width="60" height="30" /></clipPath>
        <g clipPath="url(#uk-clip)">
          <rect width="60" height="30" fill="#012169" />
          <path d="M0 0L60 30M60 0L0 30" stroke="#fff" strokeWidth="6" />
          <path d="M0 0L60 30M60 0L0 30" stroke="#C8102E" strokeWidth="2" />
          <path d="M30 0V30M0 15H60" stroke="#fff" strokeWidth="10" />
          <path d="M30 0V30M0 15H60" stroke="#C8102E" strokeWidth="6" />
        </g>
      </svg>
    );
  if (lang === "af")
    return (
      <svg {...common} viewBox="0 0 900 600">
        <clipPath id="za-clip"><rect width="900" height="600" /></clipPath>
        <g clipPath="url(#za-clip)">
          <rect width="900" height="300" fill="#DE3831" />
          <rect y="300" width="900" height="300" fill="#002395" />
          <g fill="none" strokeLinecap="butt">
            <path d="M0 0L300 300L0 600M300 300H900" stroke="#fff" strokeWidth="190" />
            <path d="M0 0L300 300L0 600M300 300H900" stroke="#007A4D" strokeWidth="110" />
          </g>
          <path d="M0 78L222 300L0 522Z" fill="#FFB612" />
          <path d="M0 135L165 300L0 465Z" fill="#000" />
        </g>
      </svg>
    );
  // Frisian flag: 4 blue + 3 white diagonal stripes with 7 red lily-pad hearts (pompeblêden)
  const h = 100 / 7;
  const y0 = 30 - 50;
  const hearts: [number, number][] = [
    [45 - 15, 1], [45 + 15, 1],
    [45 - 26, 3], [45, 3], [45 + 26, 3],
    [45 - 15, 5], [45 + 15, 5],
  ];
  return (
    <svg {...common}>
      <clipPath id="fy-clip"><rect width="90" height="60" /></clipPath>
      <g clipPath="url(#fy-clip)">
        <rect width="90" height="60" fill="#fff" />
        <g transform="rotate(33.7 45 30)">
          {[0, 2, 4, 6].map(i => <rect key={i} x="-40" width="170" y={y0 + i * h} height={h + 0.2} fill="#21468B" />)}
          {hearts.map(([x, s], i) => <path key={i} d={heart} fill="#E31B23" transform={`translate(${x} ${y0 + s * h + h / 2}) scale(.95) rotate(-33.7)`} />)}
        </g>
      </g>
    </svg>
  );
}
