// The page's icons and its small mascot. All of them are simple drawings made
// for this page. An icon is the inside of a 24x24 picture, drawn with lines in
// the colour of the text around it.
const NS = "http://www.w3.org/2000/svg";
const FILL = 'fill="currentColor" stroke="none"';

const ICONS = {
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M12 13V8M9.5 10.3 12 7.8l2.5 2.5"/>',
  stop: `<rect x="6.5" y="6.5" width="11" height="11" rx="2" ${FILL}/>`,
  play: `<path d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4a.8.8 0 0 0-1.2.7z" ${FILL}/>`,
  pause: `<rect x="6.5" y="5.5" width="4" height="13" rx="1.2" ${FILL}/><rect x="13.5" y="5.5" width="4" height="13" rx="1.2" ${FILL}/>`,
  music: '<path d="M9 17.5V6.2l10-2v11.3"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  camera: '<path d="M4 9a2 2 0 0 1 2-2h1.7l1.3-2.2h6L16.3 7H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.2"/>',
  chat: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.2L8.5 20.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 10h8M8 13h5"/>',
  sliders: '<path d="M4 7h8M16 7h4M4 12h3M11 12h9M4 17h10M18 17h2"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="17" r="2"/>',
  crown: `<path d="M3.2 8.2 7.6 12 12 5l4.4 7 4.4-3.8-1.6 9.6a1 1 0 0 1-1 .8H5.8a1 1 0 0 1-1-.8z" ${FILL}/>`,
  ruler: '<path d="M3.5 16.5 16.5 3.5l4 4-13 13z"/><path d="M7.5 12.5 9 14M10.5 9.5 12 11M13.5 6.5 15 8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-6 7-6s6.4 2.2 7 6"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v6M14 10.5v6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.1v.2"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.6a2.2 2.2 0 0 0 4 0"/>',
  mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.3-5.2"/><path d="M5 4.5v4h4"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M12.5 3.5a6.5 6.5 0 0 0 8 8 8.5 8.5 0 1 1-8-8z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.7v.2"/>',
  spark: `<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" ${FILL}/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" ${FILL}/>`,
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  float: '<path d="M20 10.5V6.5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h4.5"/><rect x="12.5" y="13" width="9" height="7" rx="1.5"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 2"/>',
  folder: '<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9M12 16.6v.2"/>',
  enter: '<path d="M13 4.5h4.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H13"/><path d="M4 12h10M10.5 8.5 14 12l-3.5 3.5"/>',
  leave: '<path d="M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H11"/><path d="M9.5 12H20M16.5 8.5 20 12l-3.5 3.5"/>',
  // A made-up monster: what a monster without a picture looks like here.
  monster: `<path d="M4.5 20.2V11a7.5 7.5 0 0 1 15 0v9.2l-2.5-2-2.5 2-2.5-2-2.5 2-2.5-2z" ${FILL}/><circle cx="9.3" cy="11" r="1.5" fill="var(--pic-eye, #fff)" stroke="none"/><circle cx="14.7" cy="11" r="1.5" fill="var(--pic-eye, #fff)" stroke="none"/>`,
};

const LOOK = { fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", class: "ico" };

/** An icon as a page element. `label` makes it speak; without one it is decoration. */
export function icon(name, { size = 18, label = "" } = {}) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  for (const [key, value] of Object.entries(LOOK)) svg.setAttribute(key, value);
  if (label) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); } else svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = ICONS[name] ?? ICONS.info; // fixed drawings from this file only
  return svg;
}

/**
 * The same decoration icon as text. tools/build-pages.mjs writes it into the
 * elements marked data-icon, so the page does not move when the script starts.
 */
export function iconMarkup(name, size = 18) {
  const look = Object.entries(LOOK).map(([key, value]) => `${key}="${value}"`).join(" ");
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" ${look} aria-hidden="true">${ICONS[name] ?? ICONS.info}</svg>`;
}

export const ICON_NAMES = Object.keys(ICONS);

/** Puts an icon into every element marked data-icon="name" that has none yet (the built pages come with theirs). */
export function fillIcons(root = document) {
  for (const node of root.querySelectorAll("[data-icon]")) {
    if (node.querySelector(":scope > svg.ico")) continue;
    node.prepend(icon(node.dataset.icon, { size: Number(node.dataset.iconSize) || 18 }));
  }
}

// The mascot: an owl that keeps watch. Its eyes show the state of the page:
// asleep (nothing shared), awake (setting up), looking down (learning),
// looking around (watching), wide open (something big was counted).
const OWL = `
  <path class="owl-ear" d="M13 21 10 6l14 7z"/><path class="owl-ear" d="M51 21 54 6 40 13z"/>
  <rect class="owl-body" x="8" y="11" width="48" height="47" rx="22"/>
  <ellipse class="owl-belly" cx="32" cy="46" rx="14" ry="10"/>
  <circle class="owl-eye" cx="21.5" cy="30" r="10.5"/><circle class="owl-eye" cx="42.5" cy="30" r="10.5"/>
  <g class="owl-look">
    <circle class="owl-pupil" cx="21.5" cy="30" r="4.8"/><circle class="owl-pupil" cx="42.5" cy="30" r="4.8"/>
    <circle class="owl-glint" cx="23.3" cy="28.2" r="1.6"/><circle class="owl-glint" cx="44.3" cy="28.2" r="1.6"/>
  </g>
  <path class="owl-sleep" d="M14.5 31c2.4 3.4 11.6 3.4 14 0M35.5 31c2.4 3.4 11.6 3.4 14 0"/>
  <path class="owl-beak" d="M32 35.5l4.2 4.6L32 44.5l-4.2-4.4z"/>
  <path class="owl-feet" d="M22.5 58h7M34.5 58h7"/>
  <g class="owl-alarm"><circle cx="54" cy="12" r="9"/><path d="M54 7v6.2M54 16.3v.4"/></g>`;

export function owl(size = 40) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("class", "owl");
  svg.setAttribute("aria-hidden", "true");
  svg.dataset.state = "idle";
  svg.innerHTML = OWL;
  return svg;
}
