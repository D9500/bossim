// Monster pictures. The game data this page reads has no pictures in it, so
// they are shown straight from maplestory.io, a public service that serves the
// game's pictures by monster number; the atlas says which number goes with
// which monster. Nothing is copied into this site. A monster without a picture
// (one that is new in Classic World, or when the service does not answer) gets
// a drawn figure instead, so the page never shows a broken picture.
import { icon } from "./icons.js";

export const ART_CREDIT = { name: "maplestory.io", url: "https://maplestory.io/" };
const BASE = "https://maplestory.io/api/GMS/83/mob";

/** The address of a monster's picture: a still one, or its standing animation. */
export const artUrl = (id, moving = false) => `${BASE}/${id}/${moving ? "render/stand" : "icon"}`;

let shown = true;
/** Pictures can be switched off on the page; the drawn figures are then used everywhere. */
export function showPictures(on) { shown = Boolean(on); }

/**
 * A monster as a page element: the drawn figure, and over it the picture once
 * it has loaded.
 * box: the side of the square it sits in (the picture is fitted into it);
 * scale: instead of a box, page pixels per game pixel (for the to-scale line-up);
 * moving: ask for the animation (not when the visitor asked for less motion).
 */
export function picture(mob, { box = 36, scale = null, moving = false } = {}) {
  const wrap = document.createElement("span");
  wrap.className = `pic${mob.boss ? " boss" : ""}`;
  if (!scale) wrap.style.inlineSize = wrap.style.blockSize = `${box}px`;
  wrap.append(icon("monster", { size: scale ? 24 : Math.round(box * 0.7) }));
  if (!shown || !Number.isInteger(mob.art)) return wrap;

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = new Image();
  Object.assign(img, { alt: "", decoding: "async", referrerPolicy: "no-referrer", draggable: false });
  img.onload = () => {
    if (scale) {
      img.style.inlineSize = `${Math.max(4, img.naturalWidth * scale)}px`;
    } else {
      // Small pictures keep their own size and their sharp pixels; big ones are fitted in.
      const fit = Math.min(1, box / img.naturalWidth, box / img.naturalHeight);
      img.style.inlineSize = `${Math.round(img.naturalWidth * fit)}px`;
      img.classList.toggle("smooth", fit < 1);
    }
    wrap.classList.add("has-art");
  };
  img.onerror = () => {
    if (img.dataset.moving) { delete img.dataset.moving; img.src = artUrl(mob.art); } // no animation for this one: the still picture
    else img.remove();
  };
  if (moving && !calm) img.dataset.moving = "1";
  img.src = artUrl(mob.art, moving && !calm);
  wrap.append(img);
  return wrap;
}
