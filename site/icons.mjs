const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  up: 'M5 19 19 5M6 5h13v13',
  back: 'm15 4-8 8 8 8',
  send: 'm21 3-7 18-4-8-8-4 19-6ZM10 13 21 3',
  comment: 'M21 11.5a9 9 0 0 1-13.4 8L3 21l1.4-4.7A9 9 0 1 1 21 11.5Z',
  heart: 'M12 21 3.6 12.6C-2 6 7 0 12 6.5 17 0 26 6 20.4 12.6Z',
  save: 'M5 3h14v18l-7-5-7 5z',
  check: 'm4 12 5 5L20 6',
  play: 'M7 4v16l13-8z',
  globe: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM2.5 12h19M12 2.5q-8 9.5 0 19 8-9.5 0-19Z',
  bolt: 'M13 2 4 14h7l-1 8 10-12h-8z',
  branch:
    'M5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm14 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5 9v3h14V9m-7 3v4',
  chart: 'M4 3v17h17M9 15v-5m5 5V5m5 10v-3',
  key: 'M10 15a7 7 0 1 1 5 4L11 23H5v-5l5-5M17 7h.01',
  shield: 'M12 2 4 5v7q0 6 8 10 8-4 8-10V5zM8 12l3 3 5-6',
  mcp: 'M4 15l9-9a4 4 0 0 1 6 6l-6 6 4 4M1 12l8-8a4 4 0 0 1 6 0l1 1M8 17l9-9M14 21l7-7a4 4 0 0 0 0-6',
  cloud: 'M7 18a5 5 0 1 1 0-10 6.3 6.3 0 0 1 12 3 3.5 3.5 0 0 1 0 7H7Z',
  menu: 'M2 7h20M2 17h20',
  zoom: 'M3 10V3h7M14 3h7v7M21 14v7h-7M10 21H3v-7',
  close: 'M5 5l14 14M19 5 5 19',
  github:
    'M12 .8a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.55v-2.15c-3.2.69-3.88-1.36-3.88-1.36-.52-1.34-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.35.95.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04a4.44 4.44 0 0 1 1.19 3.09c0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.79.55A11.5 11.5 0 0 0 12 .8Z',
}
export const icon = (k) =>
  '<svg class="ic ' + k + '" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
export const mark = '<img src="/mark.svg" width="36" height="36" alt="">DropDM'
export const openingMark = `<svg class="opening-mark" width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
  <rect width="40" height="40" rx="13" fill="#3056fc"/>
  <path fill="white" d="M7 8h13a12 12 0 0 1 0 24h-4l-9 3 2-7q-2-3-2-8Z"/>
  <path fill="#3056fc" d="M10 20 27 13 21 28 18 22 24 16 16 21Z"/>
</svg>DropDM`
export const landscape =
  '<svg class="portrait" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="#ffd28b"/><circle cx="32" cy="15" r="8" fill="#fff1d3"/><path fill="#cd5f45" d="M0 38 21 13 48 46v2H0Z"/><path fill="#34304b" d="M0 33 14 22 48 48H0Z"/><path fill="#584f94" d="m0 46 38-22 10 7v17H0Z"/></svg>'
export const avatar =
  '<svg class="portrait" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="#fad9c3"/><path fill="#442519" d="M6 42Q5 3 24 4q17-2 18 38Z"/><path d="M5 48q0-15 19-15t20 15" fill="#4563c7"/><path fill="#cb7e56" d="M20 29h8v7q-4 6-8 0Z"/><path d="M12 18q9 0 16-8 1 7 8 9 0 14-12 15-11-1-12-16" fill="#eaa97f"/><path d="M18 20v2m11-2v2m-8 5q3 3 6 0" fill="none" stroke="#382312" stroke-width="1.7" stroke-linecap="round"/></svg>'
