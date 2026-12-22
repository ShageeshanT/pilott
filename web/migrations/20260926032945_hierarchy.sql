-- The hierarchy: Student Branch account → SB ExCom → chapters (each with an ExCom) → events with an
-- organizing committee (Chair, Vice Chair, …) and teams (leads and members).
--
-- Enum values are swapped through a renamed type rather than ADD VALUE, because Drizzle applies all
-- pending migrations in one transaction and Postgres refuses to use a value added in that same
-- transaction (a fresh install would otherwise fail on the backfill below).

-- Roles: branch "admin" and chapter "manager" become committee seats ("excom"); the post stays in position_title.
ALTER TYPE "public"."role" RENAME TO "role_old";--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('owner', 'excom', 'lead', 'member', 'volunteer');--> statement-breakpoint
ALTER TABLE "role_assignments" ALTER COLUMN "role" SET DATA TYPE "public"."role" USING (CASE "role"::text WHEN 'admin' THEN 'excom' WHEN 'manager' THEN 'excom' ELSE "role"::text END)::"public"."role";--> statement-breakpoint
DROP TYPE "public"."role_old";--> statement-breakpoint

-- Scopes: events get their own committee.
ALTER TYPE "public"."scope_type" RENAME TO "scope_type_old";--> statement-breakpoint
CREATE TYPE "public"."scope_type" AS ENUM('platform', 'branch', 'chapter', 'event', 'team');--> statement-breakpoint
ALTER TABLE "role_assignments" ALTER COLUMN "scope_type" SET DATA TYPE "public"."scope_type" USING "scope_type"::text::"public"."scope_type";--> statement-breakpoint
DROP TYPE "public"."scope_type_old";--> statement-breakpoint

-- Every event lead becomes the Chair of that event's committee.
INSERT INTO "role_assignments" ("user_id", "scope_type", "scope_id", "branch_id", "role", "position_title")
SELECT e."lead_user_id", 'event', e."id", e."branch_id", 'excom', 'Chair' FROM "events" e WHERE e."lead_user_id" IS NOT NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- The one auto-created "<title> OC" team becomes the event's core team; bigger events add more teams.
UPDATE "teams" SET "name" = 'Core team' WHERE "kind" = 'event' AND "name" LIKE '% OC';
