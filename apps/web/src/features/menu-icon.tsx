// Iconos del menú en la misma cuadrícula que los emblemas de dificultad.
const blade = (
  <>
    <path
      fill="#392139"
      d="M0 0h4v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1V7h2v3h-1v1h1v1h2v4h-4v-2h-1v-1h-1v1H7v-2h1v-1H7v-1H6V9H5V8H4V7H3V6H2V5H1V4H0Z"
    />
    <path
      fill="#a2bdd4"
      d="M1 1h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v2H9v-1H8V9H7V8H6V7H5V6H4V5H3V4H2V3H1Z"
    />
    <path
      fill="#fff"
      d="M1 1h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H8V8H7V7H6V6H5V5H4V4H3V3H2V2H1Z"
    />
    <path
      fill="#f19739"
      d="M12 8h1v2h-1v1h-1v1h-1v1H8v-1h1v-1h1v-1h1V9h1Zm1 5h2v2h-2Z"
    />
  </>
);

const icons = {
  journal: (
    <>
      <path fill="#b57140" d="M2 1h11v1h1v13H2v-1H1V2h1Z" />
      <path fill="#ffe5a0" d="M2 2h10v1H2zm0 11h10v1H2Z" />
      <path fill="#4d948c" d="M4 3h10v9H4z" />
      <path fill="#fdda75" d="M8 4h2v2h2v2h-2v2H8V8H6V6h2Z" />
      <path fill="#fb6e5b" d="M10 11h2v5h-1v-1h-1Z" />
    </>
  ),
  swords: (
    <>
      {blade}
      <g transform="translate(16) scale(-1 1)">{blade}</g>
    </>
  ),
  world: (
    <>
      <path
        fill="#4564a2"
        d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2Z"
      />
      <path
        fill="#66c2fd"
        d="M5 1h6v1h2v1h1v6h-1v2h-2v2H5v-1H3v-2H1V5h1V3h1V2h2Z"
      />
      <path
        fill="#78db95"
        d="M5 1h5v2H8v2H5v2H3v2H2V4h1V3h2ZM5 8h3v1h2v2H8v2H7v1H6v-4H5Zm8-4h1v2h1v4h-3V8h-2V6h3Z"
      />
      <path fill="#dffff6" d="M5 2h3v1H5ZM3 4h2v2H3Z" />
    </>
  ),
  team: (
    <>
      <path fill="#b19af5" d="M10 3h4v1h1v4h-1v1h-4V8H9V4h1Zm0 7h4v1h2v3h-6Z" />
      <path
        fill="#ffcf77"
        stroke="#21172d"
        d="M3 2h4v1h1v5H7v1H3V8H2V3h1Zm0 8h4v1h2v1h1v3H0v-3h1v-1h2Z"
      />
      <path fill="#fff5bd" d="M3 3h3v1H4v2H3Zm-1 9h4v1H2Z" />
    </>
  ),
  scroll: (
    <>
      <path fill="#b7753f" d="M4 1h10v1h1v3h-3v9h-1v1H2v-1H1v-3h2V2h1Z" />
      <path fill="#ffe59a" d="M4 2h8v1h-1v10h-1v-2H4ZM2 12h7v2H2Z" />
      <path fill="#a46036" d="M5 4h5v1H5Zm0 2h4v1H5Z" />
      <path fill="#cb4345" d="M8 8h4v3h-1v2l-1-1-1 1v-2H8Z" />
    </>
  ),
  book: (
    <>
      <path fill="#ae5530" d="M0 3h6v1h4V3h6v10h-6v1H6v-1H0Z" />
      <path fill="#ffdf94" d="M1 2h5v1h1v9H6v-1H1Zm14 0h-5v1H9v9h1v-1h5Z" />
      <path fill="#fff4ce" d="M1 2h4v8H1Zm10 0h4v8h-4Z" />
      <path fill="#f06051" d="M10 2h2v6l-1-1-1 1Z" />
    </>
  ),
  target: (
    <>
      <path
        fill="#ed6156"
        d="M4 2h6v1h2v2h1v1h1v6h-2v2h-2v1H4v-1H2v-2H1v-2H0V7h1V5h1V3h2Z"
      />
      <path fill="#ffedbd" d="M5 4h4v1h2v2h1v4h-2v2H4v-1H3v-2H2V7h1V6h1V5h1Z" />
      <path fill="#dc4651" d="M5 6h4v1h1v4H5v-1H4V7h1Z" />
      <path
        fill="#3b2837"
        d="M6 8h2V7h1V6h1V5h1V4h1V3h2v2h-1v1h-1v1h-1v1h-1v1H8v1H6Z"
      />
      <path fill="#ffce60" d="M11 2h2V0h2v3h1v1h-5Z" />
    </>
  ),
  potion: (
    <>
      <path fill="#eb9d5a" d="M6 0h4v4H6Z" />
      <path
        fill="#c7d8ff"
        d="M5 3h6v2h-1v2h2v1h1v1h1v4h-1v1h-1v1H4v-1H3v-1H2V9h1V8h1V7h2V5H5Z"
      />
      <path fill="#9a4ad4" d="M3 9h4v1h2V9h4v4h-2v1H5v-1H3Z" />
      <path fill="#ea8bff" d="M4 10h6v2H4Z" />
      <path fill="white" d="M4 8h2v3H4Zm2-5h2v1H6Z" />
    </>
  ),
  map: (
    <>
      <path
        fill="#d29b58"
        d="M0 4h3V3h2V2h1v1h3v1h2V3h2V2h3v10h-2v1h-2v1H9v-1H6v-1H4v1H2v1H0Z"
      />
      <path fill="#ffe499" d="M0 4h3V3h2v9H3v1H0Zm11 0h2V3h2v9h-2v1h-2Z" />
      <path fill="#55a37d" d="M1 6h1V5h1V4h1v3h2v1H1Zm9 5h2V9h2v3h-4Z" />
      <path
        fill="#d94232"
        d="M8 5h1v1h1v1h1V6h1V5h1v2h-1v1h1v1h-2V8h-1v1H8V8h1V7H8Z"
      />
    </>
  ),
  shield: (
    <>
      <path
        fill="#ffce76"
        d="M1 2h4V1h6v1h4v8h-1v2h-2v1h-2v1H9v1H7v-1H6v-1H4v-1H2v-2H1Z"
      />
      <path fill="#a2324d" d="M3 4h4V3h2v1h4v6h-2v1H9v2H7v-2H5v-1H3Z" />
      <path fill="#f45359" d="M3 4h4v7H5V9H3Z" />
      <path fill="#ffeda8" d="M7 4h2v2h2v2H9v3H7V8H5V6h2Z" />
    </>
  ),
};

export function MenuIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      className="menu-icon"
      viewBox="0 0 16 16"
      width="24"
      height="24"
      shapeRendering="crispEdges"
    >
      {icons[name]}
    </svg>
  );
}
