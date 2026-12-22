ALTER TABLE "ieee_members" ADD COLUMN "program" text;--> statement-breakpoint
ALTER TABLE "ieee_members" ADD COLUMN "degree" text;--> statement-breakpoint
ALTER TABLE "ieee_members" ADD COLUMN "graduation_date" text;--> statement-breakpoint
ALTER TABLE "ieee_members" ADD COLUMN "field_of_study" text;--> statement-breakpoint
ALTER TABLE "ieee_members" ADD COLUMN "student_type" text;--> statement-breakpoint
ALTER TABLE "member_imports" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "handle" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "twitter_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "instagram_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "member_status" "membership_status" DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "member_imports" ADD CONSTRAINT "member_imports_branch_id_student_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."student_branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "users_handle_idx" ON "users" USING btree ("handle");
