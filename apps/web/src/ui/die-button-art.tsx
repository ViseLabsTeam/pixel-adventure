import { useId } from "react";
import "./dice-roll.css";

// Cada instancia usa sus propios gradientes, incluso en tiradas simultáneas.
export function DieFace({
  sides,
  value,
  icon = false,
}: {
  sides: 6 | 20;
  value?: number | "×";
  icon?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const facet = `url(#${id}-facet)`;
  const edge = `url(#${id}-edge)`;
  const twenty = sides === 20;
  return (
    <svg
      className="cut-die"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id + "-facet"} x1="0" y1="0" x2=".4" y2="1">
          <stop stopColor="var(--die-light)" />
          <stop offset=".19" stopColor="var(--die-mid)" />
          <stop offset=".78" stopColor="var(--die-dark)" />
          <stop offset="1" stopColor="var(--die-mid)" />
        </linearGradient>
        <linearGradient id={id + "-edge"} x1="0" x2=".55" y2="1">
          <stop stopColor="#fffeeb" />
          <stop offset=".38" stopColor="var(--die-light)" />
          <stop offset=".73" stopColor="var(--die-mid)" />
          <stop offset="1" stopColor="var(--die-light)" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round" stroke="var(--die-ink)" strokeWidth="2.5">
        {twenty ? (
          <>
            <path
              d="M60 4 109 31 113 87 60 116 7 87 11 31Z"
              fill="var(--die-dark)"
              strokeWidth="5"
            />
            <path d="M11 31 60 4 109 31 60 20Z" fill={edge} />
            <path d="M11 31 60 20 109 31 103 35 17 35Z" fill="var(--die-mid)" />
            <path
              d="M11 31 17 35 7 87Z M109 31 103 35 113 87Z"
              fill="var(--die-light)"
            />
            <path d="M7 87 17 35 32 78Z" fill={facet} />
            <path d="M113 87 103 35 88 78Z" fill="var(--die-mid)" />
            <path
              d="M7 87 32 78 60 104 88 78 113 87 60 116Z"
              fill="var(--die-dark)"
            />
            <path d="M7 87 60 104 113 87 60 116Z" fill="var(--die-ink)" />
            <path
              d="M17 35 103 35 60 104Z"
              fill={facet}
              stroke={edge}
              strokeWidth="3"
            />
            <path
              d="M26 39H94L48 43 37 55Z"
              fill="#fff9db"
              opacity=".24"
              stroke="none"
            />
            <path
              d="M60 8 65 15 60 22 55 15Z M60 80 63 84 60 89 57 84Z"
              fill="#fff7cc"
              strokeWidth="1"
            />
          </>
        ) : (
          <>
            <path
              d="M8 25 24 9H97L112 23V96L98 111H25L8 95Z"
              fill="var(--die-dark)"
              strokeWidth="5"
            />
            <path d="M8 25 24 9H97L90 21H20Z" fill={edge} />
            <path d="M97 9 112 23V96L101 89V30Z" fill="var(--die-mid)" />
            <path d="M8 25 19 31V87L25 111 8 95Z" fill="var(--die-light)" />
            <path
              d="M8 95 19 87 30 99H91L101 89 112 96 98 111H25Z"
              fill="var(--die-dark)"
            />
            <path d="M25 111 30 99H91L98 111Z" fill="var(--die-ink)" />
            <path
              d="M18 32 30 20H90L102 32V87L90 99H30L18 87Z"
              fill={facet}
              stroke={edge}
              strokeWidth="3"
            />
            <path
              d="M23 34 32 25H86L43 32 23 57Z"
              fill="#fff9db"
              opacity=".27"
              stroke="none"
            />
            <path
              d="M25 43V35L34 27H42 M95 76V84L86 92H78"
              stroke="#fff4c5"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M60 23 65 28 60 33 55 28Z M60 86 65 91 60 96 55 91Z"
              fill="#fff5c7"
              strokeWidth="1"
            />
          </>
        )}
      </g>
      {icon && !twenty ? (
        [36, 60, 84].flatMap((y) =>
          [41, 79].map((x) => (
            <circle
              key={x + "-" + y}
              cx={x}
              cy={y}
              r="7.5"
              fill="#fffae5"
              stroke="var(--die-ink)"
              strokeWidth="2"
            />
          )),
        )
      ) : value !== undefined || icon ? (
        <text
          x="60"
          y={twenty ? 68 : 78}
          textAnchor="middle"
          fontSize={twenty ? 31 : 52}
          className="die-numeral"
          fill="#fffdf1"
          stroke="var(--die-ink)"
          strokeWidth={twenty ? 3 : 4}
          paintOrder="stroke"
        >
          {icon ? "20" : value}
        </text>
      ) : (
        <path
          d="M60 44 64 55 74 58 64 61 60 72 56 61 46 58 56 55Z"
          fill="#fff6ce"
        />
      )}
    </svg>
  );
}

export function DieButtonArt({
  sides,
  enabled,
  reducedMotion,
}: {
  sides: 6 | 20;
  enabled: boolean;
  reducedMotion: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="die-button-icon"
      data-sides={sides}
      data-ready={enabled && !reducedMotion}
    >
      <DieFace sides={sides} icon />
    </span>
  );
}
