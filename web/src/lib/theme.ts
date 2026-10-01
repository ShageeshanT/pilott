/**
 * The look: dark (the default) or light. The choice lives in a cookie that a tiny inline script in
 * the root layout reads before the first paint, so pages stay static and nothing flashes.
 * Kept out of the "use client" file because the server layout needs these as plain values.
 */
export const THEME_COOKIE = "pilott_theme";
export type Theme = "dark" | "light";

/** The page colour behind each theme, for the browser chrome (<meta name="theme-color">). */
export const THEME_COLOR: Record<Theme, string> = { dark: "#161617", light: "#f4f7f9" };

/** Runs in <head> before anything paints: copies the cookie onto <html data-theme>. */
export const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)/);if(m&&m[1]==="light"){document.documentElement.setAttribute("data-theme","light");var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content","${THEME_COLOR.light}")}}catch(e){}})()`;
