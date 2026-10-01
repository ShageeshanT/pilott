/**
 * Runs the migrations and the first-boot setup (chapter catalog, Student Branch account, SLIIT
 * branch, roster) once, then exits. The Vercel build calls it through `npm run build:vercel`, so
 * the function instances can skip both. Safe to run again: every step checks before it writes.
 */
import { setupDb } from "../src/db/client";

setupDb()
  .then(() => {
    console.log("[pilott] database is migrated and set up");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
