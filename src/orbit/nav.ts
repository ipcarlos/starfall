const icons: Record<string, string> = {
  play: '<path fill="currentColor" stroke="none" d="M5 2L22 12 5 22z"/>',
  arrow: '<path d="M3 5l7 7-7 7M12 5l7 7-7 7"/>',
  camera: '<path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/>',
  close: '<path d="M5 5l14 14m0-14L5 19"/>',
  timer: '<path d="M9 2h6m-3 0v3m6 2 2-2m-8 9 4-5"/><circle cx="12" cy="14" r="8"/>',
  map: '<circle cx="5" cy="17" r="2.7"/><circle cx="18" cy="5" r="2.7"/><path d="M5 14V8h7l3-3M8 17h10v-5M2 5h6M16 21h5"/>',
  hangar: '<path d="M2 20V8l10-5 10 5v12h-5V10H7v10zM10 15h4m-4 4h4"/>',
  pad: '<path d="M8 6h8c3 0 4 2 5 6l1 5c0 3-3 4-5 1l-2-2H9l-2 2c-2 3-5 2-5-1l1-5c1-4 2-6 5-6zM6 11h4m-2-2v4m7-1v.5m2-3V10"/>',
  trophy:
    '<path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1q0 6 6 6m10-7h4v1q0 6-6 6m-4 2v5m-6 2h12m-9-.5 3-3 3 3"/>',
  mix: '<path d="M4 3v9m0 4v5m8-18v4m0 4v10m8-18v11m0 4v3M1 13h6m2-5h6m2 7h6"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3zm13 1 5 5m0-5-5 5"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  contract: '<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
}
export const nav = (name: string) =>
  '<svg class="icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">' +
  icons[name] +
  '</svg>'
