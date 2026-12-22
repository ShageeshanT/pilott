CREATE TABLE "event_chapters" (
	"event_id" uuid NOT NULL,
	"chapter_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_chapters_event_id_chapter_id_pk" PRIMARY KEY("event_id","chapter_id")
);
--> statement-breakpoint
ALTER TABLE "event_chapters" ADD CONSTRAINT "event_chapters_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_chapters" ADD CONSTRAINT "event_chapters_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_chapters_chapter_idx" ON "event_chapters" USING btree ("chapter_id");--> statement-breakpoint
-- Events created before collabs existed have exactly one organising chapter: the one on the event row.
INSERT INTO "event_chapters" ("event_id", "chapter_id") SELECT "id", "chapter_id" FROM "events" WHERE "chapter_id" IS NOT NULL ON CONFLICT DO NOTHING;
