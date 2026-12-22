CREATE TYPE "public"."feedback_status" AS ENUM('submitted', 'verified');--> statement-breakpoint
CREATE TYPE "public"."leadership_poll" AS ENUM('not_ready', 'team_lead', 'event_chair');--> statement-breakpoint
CREATE TYPE "public"."oc_status" AS ENUM('invited', 'requested', 'registered');--> statement-breakpoint
CREATE TYPE "public"."service_letter_status" AS ENUM('pending', 'in_progress', 'ready', 'delivered', 'rejected');--> statement-breakpoint
CREATE TABLE "awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text DEFAULT 'Volunteer of the Month' NOT NULL,
	"caption" text NOT NULL,
	"period_month" integer,
	"period_year" integer NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_volunteers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'OC Member' NOT NULL,
	"status" "oc_status" DEFAULT 'invited' NOT NULL,
	"note" text,
	"invited_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_letter_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"status" "service_letter_status" DEFAULT 'pending' NOT NULL,
	"needed_by" date NOT NULL,
	"estimated_delivery" date NOT NULL,
	"event_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"note" text,
	"admin_note" text,
	"processed_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "volunteer_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "feedback_status" DEFAULT 'submitted' NOT NULL,
	"impact_statement" text NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hours" integer NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"excom_comment" text,
	"verified_by_id" uuid,
	"verified_at" timestamp with time zone,
	"performance_rating" integer,
	"leadership_poll" "leadership_poll",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_volunteers" ADD CONSTRAINT "event_volunteers_invited_by_id_users_id_fk" FOREIGN KEY ("invited_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD CONSTRAINT "service_letter_requests_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD CONSTRAINT "service_letter_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_letter_requests" ADD CONSTRAINT "service_letter_requests_processed_by_id_users_id_fk" FOREIGN KEY ("processed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_feedback" ADD CONSTRAINT "volunteer_feedback_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_feedback" ADD CONSTRAINT "volunteer_feedback_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_feedback" ADD CONSTRAINT "volunteer_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_feedback" ADD CONSTRAINT "volunteer_feedback_verified_by_id_users_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "awards_branch_idx" ON "awards" USING btree ("branch_id","period_year");--> statement-breakpoint
CREATE INDEX "awards_user_idx" ON "awards" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_volunteers_event_user_idx" ON "event_volunteers" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "event_volunteers_user_idx" ON "event_volunteers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "event_volunteers_branch_status_idx" ON "event_volunteers" USING btree ("branch_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "service_letters_user_year_idx" ON "service_letter_requests" USING btree ("branch_id","user_id","year");--> statement-breakpoint
CREATE INDEX "service_letters_branch_status_idx" ON "service_letter_requests" USING btree ("branch_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "volunteer_feedback_event_user_idx" ON "volunteer_feedback" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "volunteer_feedback_user_idx" ON "volunteer_feedback" USING btree ("user_id");
