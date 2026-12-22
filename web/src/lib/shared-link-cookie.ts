/**
 * Someone gets a link to an event in a group chat and has no account yet. Signing up takes several
 * pages and maybe an email, so the address waits in this cookie until the last step (shared-link.ts).
 */
export const SHARED_LINK_COOKIE = "pilott_shared_link";
export const SHARED_LINK_SECONDS = 24 * 60 * 60;
