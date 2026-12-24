// The icons, drawn on a 24x24 grid in the same round shapes as the letters. f: filled, w: a thicker line
const ICONS = {
  quote: ["f", "M6 3h12a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-1v4l-6-4H6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM8.5 8.8a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zm7 0a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"],
  pair: ["", "M3 8h15M14 4l4 4-4 4M21 16H6M10 12l-4 4 4 4"],
  most: ["w", "M5 20v-4M12 20V11M19 20V4"],
  word: ["", "M2 12h3M19 12h3M10.5 6h3a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 8 15.5v-7A2.5 2.5 0 0 1 10.5 6z"],
  photo: ["f", "M9 3h6l2 3h2a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h2zM12 8.5a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4z"],
  pic: ["", "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 17l5-5 4 4 3-3 4 4M15.5 8h.01"],
  next: ["w", "M4 5.5l6.5 6.5L4 18.5M13 5.5l6.5 6.5-6.5 6.5"],
  cap: ["", "M4 20l1.2-5.2L16 4l4 4L9.2 18.8zM13.5 6.5l4 4"],
  fake: ["", "M2 11h20M6.5 11l1.3-6h8.4l1.3 6M7 14.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm10 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 17.5h4"],
  vote: ["f", "M9 12.5V4a2 2 0 0 1 4 0v6l6 1.2a2.5 2.5 0 0 1 2 2.5V16a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.8-2.4L4 15.5a1.9 1.9 0 0 1 2.9-2.4l2.1 2z"],
  me: ["", "M12 2.5a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6zM12 18v3.5M8 21.5h8M9.5 9h.01M14.5 9h.01M9.5 12.5q2.5 2 5 0"],
  same: ["", "M8.5 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15.5 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z"],
  act: ["", "M3.5 5.5q8.5 3 17 0V12c0 5-4 8.5-8.5 8.5S3.5 17 3.5 12zM8.5 11h.01M15.5 11h.01M8.5 14.5q3.5 3 7 0"],
  imp: ["", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01"],
  dice: ["", "M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zM8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"],
  cup: ["f", "M6 2h12v2h4v3a5 5 0 0 1-5 5 6 6 0 0 1-3.5 2.7V18H17a1 1 0 0 1 1 1v3H6v-3a1 1 0 0 1 1-1h3.5v-3.3A6 6 0 0 1 7 12a5 5 0 0 1-5-5V4h4zM4 6v1a3 3 0 0 0 2 2.8V6zm16 0h-2v3.8A3 3 0 0 0 20 7z"],
  crown: ["f", "M2.2 7.6a1.2 1.2 0 0 1 1.9-1L8 9.5l3-5.7a1.15 1.15 0 0 1 2 0l3 5.7 3.9-2.9a1.2 1.2 0 0 1 1.9 1L20 19.5H4z"],
};
// label: what a screen reader says. Without one the icon is decoration
const icon = (k, label) => { const [c, d] = ICONS[k] || ICONS.quote; return `<svg class="ic ${c}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`}><path fill-rule="evenodd" d="${d}"/></svg>`; };
const EYES = `<span class="eyes" aria-hidden="true"><u></u><u></u></span>`;
