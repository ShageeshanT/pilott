DROP INDEX "service_letters_user_year_idx";--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD COLUMN "event_id" uuid;--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD CONSTRAINT "service_letter_requests_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "service_letters_user_event_idx" ON "service_letter_requests" USING btree ("branch_id","user_id","event_id");
