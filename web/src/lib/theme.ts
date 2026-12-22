/**
 * The look: light or dark. It follows the device until someone picks one with the toggle; the choice
 * lives in a cookie. A tiny inline script in the root layout sets it before the first paint, so pages
 * stay static and nothing flashes.
 * Kept out of the "use client" file because the server layout needs these as plain values.
 */
export const THEME_COOKIE = "pilott_theme";
export type Theme = "dark" | "light";

/** The page colour behind each theme, for the browser chrome (<meta name="theme-color">). */
export const THEME_COLOR: Record<Theme, string> = { dark: "#303031", light: "#f6f4f2" };

/** Runs in <head> before anything paints: puts the saved or device theme onto <html data-theme>. */
export const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)/);if(m?m[1]==="light":!matchMedia("(prefers-color-scheme: dark)").matches){document.documentElement.setAttribute("data-theme","light");var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content","${THEME_COLOR.light}")}}catch(e){}})()`;
