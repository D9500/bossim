// The alert song can be a file from this computer or a YouTube video.
// A YouTube video is played by YouTube's own embedded player (nothing is
// downloaded or converted). This file only reads the video id out of a link.

const ID = /^[\w-]{11}$/;

/**
 * The 11-character video id inside what the user pasted, or null.
 * Accepts youtube.com/watch?v=, youtu.be/, /shorts/, /embed/, /live/, a bare
 * id, and any other link that carries the id as ?v= (a converter page, for example).
 */
export function youtubeId(text) {
  const raw = (text ?? "").trim();
  if (ID.test(raw)) return raw;
  let url;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  const v = url.searchParams.get("v");
  if (v && ID.test(v)) return v;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be" && ID.test(parts[0] ?? "")) return parts[0];
  if ((host === "youtube.com" || host === "youtube-nocookie.com") && ["shorts", "embed", "live", "v"].includes(parts[0]) && ID.test(parts[1] ?? "")) return parts[1];
  return null;
}
