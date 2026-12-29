const pixels: Record<string, string> = {
  mix: '<path d="M1 3h2V1h3v2h9v2H6v1H3V5H1zm0 4h9V6h3v1h2v2h-2v1h-3V9H1zm0 4h4v-1h3v1h7v2H8v2H5v-2H1z"/>',
  lock: '<path d="M5 1h6v1h1v1h1v4h1v8H2V7h1V3h1V2h1zm0 6h6V4h-1V3H6v1H5zm2 2v3h2V9z" fill-rule="evenodd"/>',
  coin: '<path fill="#ffb02c" d="M5 1h6v1h2v2h2v8h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2z"/><path fill="#fff492" d="M5 1h6v2H5v2H3v6H1V4h2V2h2z"/><path fill="#ca6416" d="M6 4h4v2H8v4h2v2H6z"/>',
  skip: '<path d="M1 2h2v2h2v2h2v1h1v2H7v1H5v2H3v2H1zm7 0h2v2h2v2h2v1h1v2h-1v1h-2v2h-2v2H8z"/>',
  trophy:
    '<path fill="#ffc334" d="M3 1h10v1h3v5h-1v1h-1v1h-2v1h-2v1H9v2h3v2H4v-2h3v-2H6v-1H4V9H2V8H1V7H0V2h3zm0 3H1.5v3H3zm10 0v3h1.5V4z" fill-rule="evenodd"/><path fill="#fff394" d="M3 1h10v1H3zm2 2h2v4H5zm2 4h1v1H7z"/><path fill="#ec772d" d="M11 3h2v5h-1v1h-2v1H8V9h2V8h1zM4 14h8v1H4z"/>',
  sound:
    '<path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zm9-1h1v1h1v4h-1v1h-1V9h1V7h-1zm2-3h1v1h1v1h1v2h1v4h-1v2h-1v1h-1v1h-1v-2h1v-2h1V6h-1V4h-1z"/>',
  muted:
    '<path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zm9-1h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z"/>',
  expand: '<path d="M1 1h5v2H3v3H1zm9 0h5v5h-2V3h-3zM1 10h2v3h3v2H1zm12 0h2v5h-5v-2h3z"/>',
  contract: '<path d="M1 4h3V1h2v5H1zm9-3h2v3h3v2h-5zM1 10h5v5H4v-3H1zm9 0h5v2h-3v3h-2z"/>',
  play: '<path d="M3 1h2v1h2v1h2v2h2v1h2v1h1v2h-1v1h-2v1H9v2H7v1H5v1H3z"/>',
  hangar:
    '<path d="M7 1h2v2h1v4h2V5h1v4h2v5h-2v-1h-2v-1H5v1H3v1H1V9h2V5h1v2h2V3h1z"/><path fill="#88a8fd" d="M3 11h3V9h4v2h3v1h-2v1H5v-1H3z"/><path fill="#54eaff" d="M7 5h2v3H7zm-1 8h1v2H6zm3 0h1v2H9z"/><path fill="#ff7774" d="M1 10h2v3H1zm12 0h2v3h-2z"/>',
  pad: '<path fill-rule="evenodd" d="M3 3h4v1h2V3h4v1h1v1h1v3h1v5h-1v1h-2v-1h-1v-1h-1v-1H5v1H4v1H3v1H1v-1H0V8h1V5h1V4h1zM2 7v1h2v2h1V8h2V7H5V5H4v2z"/><path fill="#646ab6" d="M11 5h2v2h-2zM9 8h2v2H9z"/>',
  close:
    '<path d="M2 2h2v2h2v2h4V4h2V2h2v2h-2v2h-2v4h2v2h2v2h-2v-2h-2v-2H6v2H4v2H2v-2h2v-2h2V6H4V4H2z"/>',
  pause: '<path d="M3 2h3v12H3zm7 0h3v12h-3z"/>',
  left: '<path d="M10 2h3v2h-2v2H9v2H7v1h2v2h2v2h2v2h-3v-2H8v-2H6V9H4V7h2V5h2V3h2z"/>',
  heart:
    '<path fill="#ff4769" d="M2 2h4v1h1v1h2V3h1V2h4v1h1v1h1v5h-2v2h-2v2h-2v2H6v-2H4v-2H2V9H0V4h1V3h1z"/><path fill="#ffb6ad" d="M2 4h3v1H3v2H2z"/><path fill="#b41d56" d="M15 5h1v4h-2v2h-2v2h-2v2H6v-2h4v-2h2V9h2V7h1z"/>',
  pulse: '<path d="M3 3h1V1h2v2h1v8H3zm1 9h2v3H4zm5-9h1V1h2v2h1v8H9zm1 9h2v3h-2z"/>',
  fan: '<path d="M7 0h2v2h1v7H6V2h1zM0 4h2v1h1v2h1v2h1v3H3v-2H2V9H1V7H0zm14 0h2v3h-1v2h-1v1h-1v2h-2V9h1V7h1V5h1zM6 12h4v3H6z"/>',
  orb: '<path d="M6 1h4v1h2v2h2v2h1v4h-1v2h-2v2h-2v1H6v-1H4v-2H2v-2H1V6h1V4h2V2h2zm0 2v1H4v2H3v4h1v2h2v1h4v-1h2v-2h1V6h-1V4h-2V3zm1 2h2v2h2v2H9v2H7V9H5V7h2z" fill-rule="evenodd"/>',
  nova: '<path d="M7 0h2v4h2V3h2V2h1v2h-1v2h-2v1h5v2h-5v1h2v2h1v2h-2v-1h-2v-2H9v5H7v-5H6v2H4v1H2v-2h1v-2h2V9H0V7h5V6H3V4H2V2h2v1h2v2h1z"/>',
  shield:
    '<path fill-rule="evenodd" d="M7 1h2v1h4v1h2v6h-1v2h-2v2h-2v1H9v1H7v-1H6v-1H4v-2H2V9H1V3h2V2h4zm1 2v10h1v-1h2v-2h1V8h1V5h-3V4z"/>',
  missile:
    '<path d="M12 1h3v4h-1v2h-2v2h-2v3H9v2H7v-4H5V8H2V6h2V5h3V4h1V3h2V2h2zM2 11h3v2H3v2H1v-2h1z"/>',
  bolt: '<path d="M8 0h6v2h-2v2h-2v2h4v2h-2v2h-2v2H8v2H6v2H4v-3h1v-3h1V9H2V7h2V5h2V3h1V1h1z"/>',
  magnet: '<path d="M1 1h5v2H1zm9 0h5v2h-5zM1 4h5v5h1v1h2V9h1V4h5v6h-1v2h-2v2H4v-2H2v-2H1z"/>',
  drone:
    '<path d="M2 1h1v3h2v2h1v4H5v2H1v-2H0V6h1V4h1zm11 0h1v3h1v2h1v4h-1v2h-4v-2h-1V6h1V4h2zM2 13h2v2H2zm10 0h2v2h-2z"/>',
  skull:
    '<path fill-rule="evenodd" d="M4 1h8v1h2v2h1v7h-2v3h-2v-2H9v2H7v-2H5v2H3v-3H1V4h1V2h2zm-1 5v3h4V6zm6 0v3h4V6z"/>',
}
export function icon(name: string) {
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges">' +
    pixels[name] +
    '</svg>'
  )
}
