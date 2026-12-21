CREATE TYPE "public"."holiday_source" AS ENUM('nager', 'builtin', 'manual', 'none');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('lead', 'engineer');--> statement-breakpoint
CREATE TYPE "public"."swap_status" AS ENUM('requested', 'accepted', 'rejected', 'cancelled', 'expired');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "holiday_cache" (
	"country_code" text NOT NULL,
	"year" integer NOT NULL,
	"date" text NOT NULL,
	"name" text NOT NULL,
	"source" "holiday_source" NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "holiday_cache_country_code_date_pk" PRIMARY KEY("country_code","date")
);
--> statement-breakpoint
CREATE TABLE "manual_holiday" (
	"id" text PRIMARY KEY NOT NULL,
	"country_code" text NOT NULL,
	"date" text NOT NULL,
	"name" text NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"country_code" text NOT NULL,
	"timezone" text NOT NULL,
	"role" "member_role" DEFAULT 'engineer' NOT NULL,
	"user_id" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rota_month" (
	"id" text PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"reference_timezone" text DEFAULT 'UTC' NOT NULL,
	"shifts_per_day" integer DEFAULT 1 NOT NULL,
	"max_consecutive_days" integer DEFAULT 2 NOT NULL,
	"spread_score" real,
	"open_slots" integer DEFAULT 0 NOT NULL,
	"generated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "shift" (
	"id" text PRIMARY KEY NOT NULL,
	"rota_month_id" text NOT NULL,
	"slot_id" text NOT NULL,
	"start_utc" timestamp with time zone NOT NULL,
	"end_utc" timestamp with time zone NOT NULL,
	"member_id" text,
	"reason" jsonb NOT NULL,
	"is_weekend_for_assignee" boolean DEFAULT false NOT NULL,
	"is_holiday_for_assignee" boolean DEFAULT false NOT NULL,
	"is_night_for_assignee" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "swap_request" (
	"id" text PRIMARY KEY NOT NULL,
	"shift_a_id" text NOT NULL,
	"shift_b_id" text NOT NULL,
	"requester_id" text NOT NULL,
	"target_id" text NOT NULL,
	"status" "swap_status" DEFAULT 'requested' NOT NULL,
	"message" text,
	"preview_impact" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_holiday" ADD CONSTRAINT "manual_holiday_created_by_member_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_rota_month_id_rota_month_id_fk" FOREIGN KEY ("rota_month_id") REFERENCES "public"."rota_month"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "swap_request" ADD CONSTRAINT "swap_request_shift_a_id_shift_id_fk" FOREIGN KEY ("shift_a_id") REFERENCES "public"."shift"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "swap_request" ADD CONSTRAINT "swap_request_shift_b_id_shift_id_fk" FOREIGN KEY ("shift_b_id") REFERENCES "public"."shift"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "swap_request" ADD CONSTRAINT "swap_request_requester_id_member_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "swap_request" ADD CONSTRAINT "swap_request_target_id_member_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "holiday_country_year_idx" ON "holiday_cache" USING btree ("country_code","year");--> statement-breakpoint
CREATE UNIQUE INDEX "manual_holiday_idx" ON "manual_holiday" USING btree ("country_code","date");--> statement-breakpoint
CREATE UNIQUE INDEX "member_email_idx" ON "member" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "member_active_idx" ON "member" USING btree ("active");--> statement-breakpoint
CREATE UNIQUE INDEX "rota_month_period_idx" ON "rota_month" USING btree ("year","month");--> statement-breakpoint
CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shift_month_slot_idx" ON "shift" USING btree ("rota_month_id","slot_id");--> statement-breakpoint
CREATE INDEX "shift_month_start_idx" ON "shift" USING btree ("rota_month_id","start_utc");--> statement-breakpoint
CREATE INDEX "shift_member_idx" ON "shift" USING btree ("member_id","start_utc");--> statement-breakpoint
CREATE INDEX "swap_status_idx" ON "swap_request" USING btree ("status");--> statement-breakpoint
CREATE INDEX "swap_target_idx" ON "swap_request" USING btree ("target_id","status");--> statement-breakpoint
CREATE INDEX "swap_requester_idx" ON "swap_request" USING btree ("requester_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "swap_open_shift_a_idx" ON "swap_request" USING btree ("shift_a_id") WHERE status = 'requested';--> statement-breakpoint
CREATE UNIQUE INDEX "swap_open_shift_b_idx" ON "swap_request" USING btree ("shift_b_id") WHERE status = 'requested';