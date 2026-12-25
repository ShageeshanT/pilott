ALTER TABLE "service_letter_requests" ADD COLUMN "appeal_open" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TYPE "public"."service_letter_message_kind" AS ENUM('appeal', 'comment', 'reply', 'reissue');
--> statement-breakpoint
CREATE TABLE "service_letter_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"author_user_id" uuid,
	"kind" "service_letter_message_kind" NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_letter_messages" ADD CONSTRAINT "service_letter_messages_request_id_service_letter_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."service_letter_requests"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "service_letter_messages" ADD CONSTRAINT "service_letter_messages_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "service_letter_messages_request_idx" ON "service_letter_messages" USING btree ("request_id","created_at");
