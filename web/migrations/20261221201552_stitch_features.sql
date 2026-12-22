CREATE TYPE "public"."nomination_status" AS ENUM('open', 'awarded', 'declined');--> statement-breakpoint
CREATE TABLE "award_nominations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"category" text NOT NULL,
	"year" integer NOT NULL,
	"nominee_id" uuid NOT NULL,
	"nominated_by_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"status" "nomination_status" DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"branch_id" uuid,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"path" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "past_positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "scope_type" NOT NULL,
	"title" text NOT NULL,
	"place" text NOT NULL,
	"started_on" date,
	"ended_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "roles_needed" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "join_by" date;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "estimated_hours" integer;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "album_url" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "closeout" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "closed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD COLUMN "purpose" text;--> statement-breakpoint
ALTER TABLE "student_branches" ADD COLUMN "hours_goal" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "student_branches" ADD COLUMN "max_active_events" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "student_branches" ADD COLUMN "year_start_month" integer DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "award_nominations" ADD CONSTRAINT "award_nominations_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "award_nominations" ADD CONSTRAINT "award_nominations_nominee_id_users_id_fk" FOREIGN KEY ("nominee_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "award_nominations" ADD CONSTRAINT "award_nominations_nominated_by_id_users_id_fk" FOREIGN KEY ("nominated_by_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_positions" ADD CONSTRAINT "past_positions_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "past_positions" ADD CONSTRAINT "past_positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "award_nominations_once_idx" ON "award_nominations" USING btree ("branch_id","category","year","nominee_id","nominated_by_id");--> statement-breakpoint
CREATE INDEX "award_nominations_branch_idx" ON "award_nominations" USING btree ("branch_id","year","status");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "past_positions_user_idx" ON "past_positions" USING btree ("user_id","branch_id");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_closed_by_id_users_id_fk" FOREIGN KEY ("closed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
