import { relations, sql } from 'drizzle-orm';
import type { Reason } from '@rota/engine';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/** What the requester was shown before sending, kept so a decision can be audited. */
export type SwapImpactSnapshot = {
  spreadChange: number;
  coverageChange: number;
  allowed: boolean;
  violations: { slotId: string; memberName: string; rule: string }[];
};

export const memberRole = pgEnum('member_role', ['lead', 'engineer']);
export const swapStatus = pgEnum('swap_status', [
  'requested',
  'accepted',
  'rejected',
  'cancelled',
  'expired',
]);
export const holidaySource = pgEnum('holiday_source', ['nager', 'builtin', 'manual', 'none']);

// --- Better Auth owns these four tables. Names match its drizzle adapter. ---

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [index('session_user_idx').on(t.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    /** Hashed by Better Auth; never a plaintext password. */
    password: text('password'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// --- The application's own tables ---

/**
 * A person on the rota. Separate from `user` because a member exists as soon as
 * the lead adds them, before that person has ever signed in. `userId` is filled
 * on their first sign-in, which is how an invite becomes an account.
 */
export const member = pgTable(
  'member',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    /** ISO 3166-1 alpha-2, drives the holiday lookup. */
    countryCode: text('country_code').notNull(),
    /** IANA name such as Asia/Kolkata. Never an offset: DST would be wrong. */
    timezone: text('timezone').notNull(),
    role: memberRole('role').notNull().default('engineer'),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('member_email_idx').on(sql`lower(${t.email})`),
    index('member_active_idx').on(t.active),
  ],
);

/** One generated month. The coverage config is kept so a rota can be explained later. */
export const rotaMonth = pgTable(
  'rota_month',
  {
    id: text('id').primaryKey(),
    year: integer('year').notNull(),
    month: integer('month').notNull(),
    referenceTimezone: text('reference_timezone').notNull().default('UTC'),
    shiftsPerDay: integer('shifts_per_day').notNull().default(1),
    maxConsecutiveDays: integer('max_consecutive_days').notNull().default(2),
    spreadScore: real('spread_score'),
    openSlots: integer('open_slots').notNull().default(0),
    generatedAt: timestamp('generated_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('rota_month_period_idx').on(t.year, t.month)],
);

export const shift = pgTable(
  'shift',
  {
    id: text('id').primaryKey(),
    rotaMonthId: text('rota_month_id')
      .notNull()
      .references(() => rotaMonth.id, { onDelete: 'cascade' }),
    /** The engine's slot id, stable across regeneration of the same month. */
    slotId: text('slot_id').notNull(),
    startUtc: timestamp('start_utc', { withTimezone: true }).notNull(),
    endUtc: timestamp('end_utc', { withTimezone: true }).notNull(),
    /** Null means the slot could not be covered; the reason says why. */
    memberId: text('member_id').references(() => member.id, { onDelete: 'set null' }),
    // Typed so the engine's explanation reaches the clients intact. Leaving
    // jsonb untyped would surface as `unknown` in every consumer.
    reason: jsonb('reason').$type<Reason>().notNull(),
    isWeekendForAssignee: boolean('is_weekend_for_assignee').notNull().default(false),
    isHolidayForAssignee: boolean('is_holiday_for_assignee').notNull().default(false),
    isNightForAssignee: boolean('is_night_for_assignee').notNull().default(false),
  },
  (t) => [
    uniqueIndex('shift_month_slot_idx').on(t.rotaMonthId, t.slotId),
    index('shift_month_start_idx').on(t.rotaMonthId, t.startUtc),
    index('shift_member_idx').on(t.memberId, t.startUtc),
  ],
);

/**
 * Holidays fetched from the external API, cached per country and year so a
 * regeneration does not re-hit the network. `source` records which link in the
 * resolution chain answered, and is shown in the UI.
 */
export const holidayCache = pgTable(
  'holiday_cache',
  {
    countryCode: text('country_code').notNull(),
    year: integer('year').notNull(),
    date: text('date').notNull(),
    name: text('name').notNull(),
    source: holidaySource('source').notNull(),
    fetchedAt: timestamp('fetched_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.countryCode, t.date] }),
    index('holiday_country_year_idx').on(t.countryCode, t.year),
  ],
);

/**
 * Dates the lead entered by hand. Needed because Nager.Date does not cover
 * India or most of the Gulf, and lunar holidays are not predictable a year out.
 */
export const manualHoliday = pgTable(
  'manual_holiday',
  {
    id: text('id').primaryKey(),
    countryCode: text('country_code').notNull(),
    date: text('date').notNull(),
    name: text('name').notNull(),
    createdBy: text('created_by').references(() => member.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('manual_holiday_idx').on(t.countryCode, t.date)],
);

/**
 * A proposed one-for-one exchange. Nothing moves until the target accepts, so
 * the shifts themselves are untouched while the status is `requested`.
 */
export const swapRequest = pgTable(
  'swap_request',
  {
    id: text('id').primaryKey(),
    shiftAId: text('shift_a_id')
      .notNull()
      .references(() => shift.id, { onDelete: 'cascade' }),
    shiftBId: text('shift_b_id')
      .notNull()
      .references(() => shift.id, { onDelete: 'cascade' }),
    requesterId: text('requester_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    targetId: text('target_id')
      .notNull()
      .references(() => member.id, { onDelete: 'cascade' }),
    status: swapStatus('status').notNull().default('requested'),
    message: text('message'),
    /** The impact shown to the requester, kept so the decision can be audited. */
    previewImpact: jsonb('preview_impact').$type<SwapImpactSnapshot>(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at'),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (t) => [
    index('swap_status_idx').on(t.status),
    index('swap_target_idx').on(t.targetId, t.status),
    index('swap_requester_idx').on(t.requesterId, t.status),
    // At most one open request per shift, enforced by the database rather than
    // by a check that a concurrent request could slip past.
    uniqueIndex('swap_open_shift_a_idx')
      .on(t.shiftAId)
      .where(sql`status = 'requested'`),
    uniqueIndex('swap_open_shift_b_idx')
      .on(t.shiftBId)
      .where(sql`status = 'requested'`),
  ],
);

export const memberRelations = relations(member, ({ one, many }) => ({
  user: one(user, { fields: [member.userId], references: [user.id] }),
  shifts: many(shift),
}));

export const shiftRelations = relations(shift, ({ one }) => ({
  rotaMonth: one(rotaMonth, { fields: [shift.rotaMonthId], references: [rotaMonth.id] }),
  member: one(member, { fields: [shift.memberId], references: [member.id] }),
}));

export const rotaMonthRelations = relations(rotaMonth, ({ many }) => ({
  shifts: many(shift),
}));
