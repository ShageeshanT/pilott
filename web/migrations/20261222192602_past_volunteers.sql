CREATE TABLE "past_volunteer_seats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"volunteer_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"role" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "past_volunteers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"emails" text[] DEFAULT '{}'::text[] NOT NULL,
	"student_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"member_numbers" text[] DEFAULT '{}'::text[] NOT NULL,
	"phone" text,
	"faculty" text,
	"user_id" uuid,
	"claimed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "past_volunteer_seats" ADD CONSTRAINT "past_volunteer_seats_volunteer_id_past_volunteers_id_fk" FOREIGN KEY ("volunteer_id") REFERENCES "public"."past_volunteers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_volunteer_seats" ADD CONSTRAINT "past_volunteer_seats_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_volunteers" ADD CONSTRAINT "past_volunteers_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_volunteers" ADD CONSTRAINT "past_volunteers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "past_volunteer_seats_once_idx" ON "past_volunteer_seats" USING btree ("volunteer_id","event_id");--> statement-breakpoint
CREATE INDEX "past_volunteer_seats_event_idx" ON "past_volunteer_seats" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "past_volunteers_branch_idx" ON "past_volunteers" USING btree ("branch_id");--> statement-breakpoint
CREATE INDEX "past_volunteers_user_idx" ON "past_volunteers" USING btree ("user_id");
