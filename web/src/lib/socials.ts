/**
 * Social links can be typed as a handle ("shageeshan") or pasted as a URL. Both are stored as a
 * full URL; the forms show just the handle again when the URL is on the expected site.
 */
export type SocialKind = "linkedin" | "github" | "twitter" | "instagram";

export const SOCIALS: { kind: SocialKind; field: "linkedinUrl" | "githubUrl" | "twitterUrl" | "instagramUrl"; label: string; prefix: string; base: string; hosts: string[] }[] = [
  { kind: "linkedin", field: "linkedinUrl", label: "LinkedIn", prefix: "linkedin.com/in/", base: "https://www.linkedin.com/in/", hosts: ["linkedin.com"] },
  { kind: "github", field: "githubUrl", label: "GitHub", prefix: "github.com/", base: "https://github.com/", hosts: ["github.com"] },
  { kind: "twitter", field: "twitterUrl", label: "X", prefix: "x.com/", base: "https://x.com/", hosts: ["x.com", "twitter.com"] },
  { kind: "instagram", field: "instagramUrl", label: "Instagram", prefix: "instagram.com/", base: "https://www.instagram.com/", hosts: ["instagram.com"] },
];

const HANDLE_RE = /^[A-Za-z0-9._-]{1,100}$/;

/** "@shagee", "shagee", "github.com/shagee" or "https://github.com/shagee" → "https://github.com/shagee". */
export function toSocialUrl(kind: SocialKind, raw: string): string | null {
  const s = SOCIALS.find((x) => x.kind === kind)!;
  let v = raw.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (s.hosts.some((h) => v.toLowerCase().replace(/^www\./, "").startsWith(h))) return `https://${v.replace(/^www\./i, "www.")}`;
  v = v.replace(/^@/, "").replace(/\/+$/, "");
  if (kind === "linkedin") v = v.replace(/^in\//i, "");
  return HANDLE_RE.test(v) ? s.base + v : null;
}

/** The part a person would recognise as their handle, or the full URL when it is somewhere else. */
export function socialHandle(kind: SocialKind, url: string | null | undefined): string {
  if (!url) return "";
  const s = SOCIALS.find((x) => x.kind === kind)!;
  const m = url.match(/^https?:\/\/(?:www\.)?([^/]+)\/(.*)$/i);
  if (!m || !s.hosts.includes(m[1].toLowerCase())) return url;
  let rest = m[2].replace(/\/+$/, "");
  if (kind === "linkedin") rest = rest.replace(/^in\//i, "");
  return rest;
}

/** Normalises a website: adds https:// when the scheme is missing. */
export function toWebsiteUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(url);
    return u.hostname.includes(".") ? u.toString().replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}
