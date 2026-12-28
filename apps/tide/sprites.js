// Pixel sprites share the same 48 × 36 tile. Coordinates are in source pixels.
const tree = (x, y) =>
  `<g transform="translate(${x} ${y})"><path fill="#173051" d="M-1 0h2v4h2v4h2v4h2v4H1v3h-2v-3h-6v-4h2V8h2V4h2z"/><path fill="#008881" d="M-1 1h2v4h1v4h2v4h1v1H-6v-2h2V9h2V5h1z"/><path fill="#68db91" d="M-1 1h1v7h-1v3h-2v2h-2v-1h1V9h2V5h1z"/></g>`;
function cottage(x, y, lit) {
  return `<g transform="translate(${x} ${y})">
 <path fill="#2c2749" d="M0 6h12v8H0z"/><path fill="#fcdf8b" d="M1 6h6v7H1z"/>
 <path fill="#cd735a" d="M7 7h4v6H7z"/><path fill="#912f46" d="M-1 6h1V4h2V2h2V1h5v2h2v2h2v3H-1z"/>
 <path fill="#ff6242" d="M0 6h2V4h2V2h5v2h1v2h2v1H0z"/><path fill="#ffb966" d="M0 6h2V4h2V2h4v1H5v2H3v2H0z"/>
 <path fill="#513052" d="M3 10h2v4H3z"/><path fill="${lit ? "#fffa9a" : "#272e53"}" d="M8 9h2v2H8z"/></g>`;
}
const beacon = `<path fill="#222249" d="M18 24V9h-2V6h2V4h3V2h5v2h3v2h2v3h-2v15Z"/>
<path fill="#ff6043" d="M18 7V6h2V4h2V3h3v1h2v2h2v1zM19 10h9v14h-9z"/>
<path fill="#fff2bc" d="M19 12h8v3h-8zm0 6h8v6h-8z"/><path fill="#feb047" d="M19 8h9v3h-9z"/><path fill="#fffec1" d="M20 8h4v3h-4z"/><path fill="#31305b" d="M21 20h3v4h-3zm-4-9h13v1H17z"/>`;
export function sprite(k, done) {
  return `<svg viewBox="0 0 48 36" shape-rendering="crispEdges" aria-hidden="true">
 <path fill="#4cc8ed" d="M0 23h5v-3h37v3h5v4h-3v3h-5v2h-8v2H13v-1H8v-2H4v-3H0z"/>
 <path fill="#c2f5f3" d="M1 24h6v-3h35v3h4v3h-4v3h-6v1H12v-1H8v-2H3v-1H1z"/>
 <path fill="#253260" d="M4 20h4v-3h7v-2h17v1h6v3h4v2h2v5h-5v2h-7v2H16v-1H9v-2H5z"/>
 <path fill="#b16049" d="M6 23h34v3h-6v2H17v-1H9v-2H6z"/><path fill="#ffce72" d="M5 21h4v-3h29v2h4v4h-6v2H15v-1H8v-2H5z"/>
 <path fill="#36a36f" d="M7 20h3v-2h5v-2h18v1h4v3h3v2h-6v2H14v-1H8z"/>
 <path fill="#a4e76c" d="M8 20h3v-2h21v2h4v2H12v-1H8z"/>
 ${tree(13, 4 + (k % 3))}${tree(32, 3 + (k % 6))}
 ${k % 5 === 0 ? beacon : k % 3 === 1 ? cottage(16, 9, done) + cottage(25, 11, done) : tree(21, 1) + cottage(24, 11, done)}
 </svg>`;
}
