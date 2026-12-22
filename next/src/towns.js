// The towns of the game world as the map files name them (a map's "mapMark"),
import { t } from "./i18n.js";
// each with the emblem and the colour it gets on this page. The emblems are
// simple drawings made for the page, one per town, in the spirit of the small
// mark the game shows next to a map's name. No page elements in the table
// itself, so tests can read it.
const NS = "http://www.w3.org/2000/svg";
const SHADE = 'fill="#000" fill-opacity=".26"';
const LINE = 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

export const TOWNS = {
  Henesys: {
    name: "Henesys", color: "#4f9a1c", // a mushroom house
    glyph: `<path d="M3.5 12.4C3.5 7.8 7.3 4 12 4s8.5 3.8 8.5 8.4c0 .6-.4 1.1-1 1.1h-15c-.6 0-1-.5-1-1.1z"/><path d="M8.3 13.5h7.4v5a1.5 1.5 0 0 1-1.5 1.5H9.8a1.5 1.5 0 0 1-1.5-1.5z"/><circle cx="8.4" cy="9.3" r="1.4" ${SHADE}/><circle cx="14.4" cy="7.9" r="1.9" ${SHADE}/><path d="M10.8 20v-3.3a1.2 1.2 0 0 1 2.4 0V20z" ${SHADE}/>`,
  },
  Ellinia: {
    name: "Ellinia", color: "#0c8f6a", // the forest
    glyph: '<circle cx="12" cy="8.3" r="5.4"/><circle cx="7.4" cy="11.6" r="3.7"/><circle cx="16.6" cy="11.6" r="3.7"/><path d="M10.7 13h2.6v6.2c0 .4-.4.8-.8.8h-1c-.4 0-.8-.4-.8-.8z"/>',
  },
  Perion: {
    name: "Perion", color: "#b8501c", // the rocky highlands
    glyph: `<path d="M1.9 19.2 8.5 7.4c.4-.7 1.3-.7 1.7 0l2.3 4.1 1.6-2.7c.4-.7 1.3-.7 1.7 0l6.3 10.4c.3.4 0 .8-.4.8H2.3c-.4 0-.7-.4-.4-.8z"/><path d="M9.35 8.1 7.2 12l2.1-1.1L11.5 12z" ${SHADE}/>`,
  },
  KerningCity: {
    name: "Kerning City", color: "#4f6384", // the city skyline
    glyph: `<path d="M3.5 20v-9a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v9z"/><path d="M9.5 20V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v15z"/><path d="M15.5 20v-7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v7z"/><path d="M11 6.4h2V8h-2zM11 9.9h2v1.6h-2zM11 13.4h2V15h-2zM5 12.4h2v1.5H5zM5 15.6h2v1.5H5zM17 14.4h2v1.5h-2z" ${SHADE}/>`,
  },
  Rith: {
    name: "Lith Harbor", color: "#0c84c4", // the harbour
    glyph: `<g ${LINE}><circle cx="12" cy="5.6" r="2.1"/><path d="M12 7.7V20M8.6 11h6.8M5 13.4c0 3.7 3.1 6.6 7 6.6s7-2.9 7-6.6M3.4 15.2 5 13.2l2 1.5M20.6 15.2 19 13.2l-2 1.5"/></g>`,
  },
  Dungeon: {
    name: "Sleepywood", color: "#6541b8", // night in the deep forest
    glyph: '<path d="M11.5 3.6a6.6 6.6 0 0 0 8.9 8.9 8.6 8.6 0 1 1-8.9-8.9z"/><path d="M17.2 3.6l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  },
  ForgottenHollow: {
    name: "Forgotten Hollow", color: "#257a82", // a cave mouth with a light inside
    glyph: '<path d="M3.5 20v-7.4a8.5 8.5 0 0 1 17 0V20h-4.3v-6.7a4.2 4.2 0 0 0-8.4 0V20z"/><path d="M12 12l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
  },
  Amherst: {
    name: "Amherst", color: "#c98a12", // Maple Island: a maple leaf
    glyph: '<path d="M12 2.5l1.7 3.6 2.7-1.2-.6 4.1 4.1-.6-2.2 3.3 3.2 1.6-5 1.6.6 2.4-3.8-1.2.3 5.4h-2l.3-5.4-3.8 1.2.6-2.4-5-1.6 3.2-1.6-2.2-3.3 4.1.6-.6-4.1 2.7 1.2z"/>',
  },
  SouthPerry: {
    name: "Southperry", color: "#1596a8", // the port of Maple Island
    glyph: '<path d="M11.2 3.6v11.2H4.7c-.5 0-.8-.6-.5-1z"/><path d="M13 6.6l5.5 7.3c.3.4 0 .9-.5.9H13z"/><path d="M2.9 16.5h18.2c.5 0 .7.5.5.8l-1.6 2.6c-.3.4-.8.7-1.3.7H5.3c-.5 0-1-.3-1.3-.7l-1.6-2.6c-.2-.3 0-.8.5-.8z"/>',
  },
  MushroomVillage: {
    name: "Mushroom Town", color: "#d2562f", // two little mushrooms
    glyph: '<path d="M2.5 12.6a6 6 0 0 1 12 0c0 .5-.4.9-.9.9H3.4c-.5 0-.9-.4-.9-.9z"/><path d="M6.4 13.5h4.2v5a1.5 1.5 0 0 1-1.5 1.5H7.9a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M13.6 15.6a4 4 0 0 1 8 0c0 .4-.3.7-.7.7h-6.6c-.4 0-.7-.3-.7-.7z"/><path d="M16.2 16.3h2.8v2.5c0 .7-.5 1.2-1.2 1.2h-.4c-.7 0-1.2-.5-1.2-1.2z"/>',
  },
  Event: {
    name: "Event", color: "#c6398f", // a star
    glyph: '<path d="M12 2.9l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  },
  HappyVillage: {
    name: "Happyville", color: "#bf2f3a", // the winter town: a pine tree
    glyph: '<path d="M12 3l4.3 5.4h-2.1l3.7 4.7h-2.3l3.9 4.9H4.5l3.9-4.9H6.1l3.7-4.7H7.7z"/><path d="M10.7 18h2.6v2.2c0 .4-.4.8-.8.8h-1c-.4 0-.8-.4-.8-.8z"/>',
  },
};

// A map with no town mark, or a town this page does not know yet (a new one
// after a game update): a compass, so it still gets an emblem.
export const ELSEWHERE = {
  name: "", color: "#5c6591",
  glyph: `<circle cx="12" cy="12" r="8.3" ${LINE}/><path d="M16 8l-2.3 5.7L8 16l2.3-5.7z"/><circle cx="12" cy="12" r="1.1" ${SHADE}/>`,
};

/** The town of a mark: { name, color, glyph }, or null for an unknown one. */
export const townOf = (mark) => (Object.hasOwn(TOWNS, mark ?? "") ? TOWNS[mark] : null);

/** A small landscape in the town's colour, with its emblem standing large in it: the backdrop of the map card. Decoration only. */
export function scenery(mark) {
  const town = townOf(mark) ?? ELSEWHERE;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 360 84");
  svg.setAttribute("preserveAspectRatio", "xMidYMax slice");
  svg.setAttribute("class", "scenery");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<g fill="${town.color}"><path d="M0 60c50-22 110-18 170-6s130 8 190-12v42H0z" fill-opacity=".2"/><path d="M0 72c70-14 130-8 190-2s110 2 170-8v22H0z" fill-opacity=".28"/><g transform="translate(34 6) scale(2.9)" fill-opacity=".3" opacity=".55">${town.glyph.replaceAll("#fff", town.color)}</g></g><g fill="currentColor" fill-opacity=".09"><path d="M214 30a9 9 0 0 1-1-18 13 13 0 0 1 24-5 10 10 0 0 1 17 6 9 9 0 0 1 5 17z"/><path d="M130 24a6 6 0 0 1 0-12 9 9 0 0 1 16-3 7 7 0 0 1 11 4 6 6 0 0 1 3 11z"/></g>`;
  return svg;
}

/** The emblem of a town mark as a page element (a rounded tile in the town's colour). */
export function emblem(mark, size = 24) {
  const town = townOf(mark) ?? ELSEWHERE;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("class", "emblem");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", town.name ? t`סמל ${town.name}` : t("סמל מפה"));
  // Fixed drawings and colours from the table above; `mark` only picks a row.
  svg.innerHTML = `<rect width="32" height="32" rx="9" fill="${town.color}"/><path d="M0 9a9 9 0 0 1 9-9h14a9 9 0 0 1 9 9v5H0z" fill="#fff" fill-opacity=".13"/><g transform="translate(4 4)" fill="#fff">${town.glyph}</g>`;
  return svg;
}
