ALTER TABLE "events" ADD COLUMN "chair_names" text[] DEFAULT '{}'::text[] NOT NULL;
