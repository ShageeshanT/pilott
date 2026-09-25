/** Cookie that remembers whether the sidebar is collapsed. Shared by the server layouts and the client shell,
 *  so it must not live in a "use client" module (the server would only see a client reference). */
export const SIDEBAR_COOKIE = "pilott_sidebar";
