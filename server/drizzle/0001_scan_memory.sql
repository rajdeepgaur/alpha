CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"scan_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_messages_role_check" CHECK ("chat_messages"."role" IN ('user', 'assistant'))
);
--> statement-breakpoint
ALTER TABLE "chart_scans" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chart_scans" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "chart_scans" ADD COLUMN "analysis" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_scans" ADD COLUMN "analysis_version" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_scans" ADD COLUMN "model" text NOT NULL;--> statement-breakpoint
ALTER TABLE "chart_scans" ADD COLUMN "image_key" text;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_scan_id_chart_scans_id_fk" FOREIGN KEY ("scan_id") REFERENCES "public"."chart_scans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_messages_scan_created_idx" ON "chat_messages" USING btree ("scan_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_messages_user_created_idx" ON "chat_messages" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "chart_scans" ADD CONSTRAINT "chart_scans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chart_scans_user_created_idx" ON "chart_scans" USING btree ("user_id","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);--> statement-breakpoint
ALTER TABLE "chart_scans" DROP COLUMN "trade_setup";--> statement-breakpoint
ALTER TABLE "chart_scans" DROP COLUMN "confluences";--> statement-breakpoint
ALTER TABLE "chart_scans" DROP COLUMN "pattern_embedding";