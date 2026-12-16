import { randomUUID } from "node:crypto";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { InvitationDesignType } from "@/lib/invitation-design";

const id = () => text("id").primaryKey().$defaultFn(() => randomUUID());
const createdAt = () => timestamp("createdAt", { precision: 3 }).notNull().defaultNow();
const updatedAt = () => timestamp("updatedAt", { precision: 3 }).notNull().$onUpdate(() => new Date());
const nullableTimestamp = (name: string) => timestamp(name, { precision: 3 });

export const userRole = pgEnum("UserRole", ["CUSTOMER", "ADMIN"]);
export const invitationStatus = pgEnum("InvitationStatus", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const rsvpStatus = pgEnum("RsvpStatus", ["PENDING", "ATTENDING", "NOT_ATTENDING"]);
export const paymentStatus = pgEnum("PaymentStatus", ["PENDING", "PAID", "FAILED", "REFUNDED", "CANCELLED"]);

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: nullableTimestamp("emailVerified"),
  passwordHash: text("passwordHash"),
  whatsapp: text("whatsapp"),
  image: text("image"),
  role: userRole("role").notNull().default("CUSTOMER"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: nullableTimestamp("deletedAt"),
}, (table) => [
  uniqueIndex("users_email_active_key").on(table.email).where(sql`"deletedAt" IS NULL`),
  index("users_role_idx").on(table.role),
  index("users_createdAt_idx").on(table.createdAt),
]);

export const accounts = pgTable("accounts", {
  id: id(),
  userId: text("userId").notNull(),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refreshToken: text("refreshToken"),
  accessToken: text("accessToken"),
  expiresAt: integer("expiresAt"),
  tokenType: text("tokenType"),
  scope: text("scope"),
  idToken: text("idToken"),
  sessionState: text("sessionState"),
}, (table) => [
  unique("accounts_provider_providerAccountId_key").on(table.provider, table.providerAccountId),
  index("accounts_userId_idx").on(table.userId),
  foreignKey({
    name: "accounts_userId_fkey",
    columns: [table.userId],
    foreignColumns: [users.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const sessions = pgTable("sessions", {
  id: id(),
  sessionToken: text("sessionToken").notNull().unique("sessions_sessionToken_key"),
  userId: text("userId").notNull(),
  expires: timestamp("expires", { precision: 3 }).notNull(),
}, (table) => [
  index("sessions_userId_idx").on(table.userId),
  foreignKey({
    name: "sessions_userId_fkey",
    columns: [table.userId],
    foreignColumns: [users.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const verificationTokens = pgTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull().unique("verification_tokens_token_key"),
  expires: timestamp("expires", { precision: 3 }).notNull(),
}, (table) => [
  unique("verification_tokens_identifier_token_key").on(table.identifier, table.token),
]);

export const emailLoginCodes = pgTable("email_login_codes", {
  email: text("email").primaryKey(),
  codeHash: text("codeHash").notNull(),
  expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
  resendAfter: timestamp("resendAfter", { precision: 3 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("email_login_codes_expiresAt_idx").on(table.expiresAt),
]);

export const emailRegistrationCodes = pgTable("email_registration_codes", {
  email: text("email").primaryKey(),
  name: text("name").notNull(),
  whatsapp: text("whatsapp"),
  passwordHash: text("passwordHash").notNull(),
  codeHash: text("codeHash").notNull(),
  expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
  resendAfter: timestamp("resendAfter", { precision: 3 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("email_registration_codes_expiresAt_idx").on(table.expiresAt),
]);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  email: text("email").primaryKey(),
  tokenHash: text("tokenHash").notNull(),
  expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
  resendAfter: timestamp("resendAfter", { precision: 3 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("password_reset_tokens_expiresAt_idx").on(table.expiresAt),
]);

export const themeCategories = pgTable("theme_categories", {
  id: id(),
  name: text("name").notNull().unique("theme_categories_name_key"),
  slug: text("slug").notNull().unique("theme_categories_slug_key"),
  description: text("description"),
  sortOrder: integer("sortOrder").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const invitationThemes = pgTable("invitation_themes", {
  id: id(),
  categoryId: text("categoryId").notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique("invitation_themes_slug_key"),
  description: text("description"),
  primaryColor: text("primaryColor").notNull(),
  secondaryColor: text("secondaryColor"),
  fontFamily: text("fontFamily"),
  isActive: boolean("isActive").notNull().default(true),
  previewUrl: text("previewUrl"),
  config: jsonb("config").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: nullableTimestamp("deletedAt"),
}, (table) => [
  index("invitation_themes_categoryId_isActive_idx").on(table.categoryId, table.isActive),
  foreignKey({
    name: "invitation_themes_categoryId_fkey",
    columns: [table.categoryId],
    foreignColumns: [themeCategories.id],
  }).onDelete("restrict").onUpdate("cascade"),
]);

export const invitations = pgTable("invitations", {
  id: id(),
  ownerId: text("ownerId").notNull(),
  slug: text("slug").notNull().unique("invitations_slug_key"),
  title: text("title").notNull(),
  status: invitationStatus("status").notNull().default("DRAFT"),
  brideName: text("brideName"),
  brideNickname: text("brideNickname"),
  groomName: text("groomName"),
  groomNickname: text("groomNickname"),
  brideFather: text("brideFather"),
  brideMother: text("brideMother"),
  brideInstagramId: text("brideInstagramId"),
  groomFather: text("groomFather"),
  groomMother: text("groomMother"),
  groomInstagramId: text("groomInstagramId"),
  coverPhotoUrl: text("coverPhotoUrl"),
  coverPhotoPositionX: integer("coverPhotoPositionX").notNull().default(50),
  coverPhotoPositionY: integer("coverPhotoPositionY").notNull().default(50),
  openingMessage: text("openingMessage"),
  musicUrl: text("musicUrl"),
  couplePhotoUrl: text("couplePhotoUrl"),
  couplePhotoPositionX: integer("couplePhotoPositionX").notNull().default(50),
  couplePhotoPositionY: integer("couplePhotoPositionY").notNull().default(50),
  loveStory: text("loveStory"),
  description: text("description"),
  dressCode: text("dressCode"),
  rsvpEnabled: boolean("rsvpEnabled").notNull().default(true),
  wishesEnabled: boolean("wishesEnabled").notNull().default(true),
  adatKey: text("adatKey"),
  adatRitesEnabled: boolean("adatRitesEnabled").notNull().default(false),
  adatRites: jsonb("adatRites")
    .$type<{ title: string; description: string }[]>()
    .notNull()
    .default([]),
  walletEnabled: boolean("walletEnabled").notNull().default(false),
  maxGuests: integer("maxGuests").notNull().default(2),
  publishedAt: nullableTimestamp("publishedAt"),
  themeId: text("themeId"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: nullableTimestamp("deletedAt"),
}, (table) => [
  index("invitations_ownerId_status_idx").on(table.ownerId, table.status),
  index("invitations_status_publishedAt_idx").on(table.status, table.publishedAt),
  foreignKey({
    name: "invitations_ownerId_fkey",
    columns: [table.ownerId],
    foreignColumns: [users.id],
  }).onDelete("cascade").onUpdate("cascade"),
  foreignKey({
    name: "invitations_themeId_fkey",
    columns: [table.themeId],
    foreignColumns: [invitationThemes.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const invitationGuestbookEntries = pgTable("invitation_guestbook_entries", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  createdAt: createdAt(),
}, (table) => [
  index("invitation_guestbook_entries_invitationId_createdAt_idx").on(table.invitationId, table.createdAt),
  foreignKey({
    name: "invitation_guestbook_entries_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const invitationEvents = pgTable("invitation_events", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  name: text("name").notNull(),
  startsAt: timestamp("startsAt", { precision: 3 }).notNull(),
  endsAt: nullableTimestamp("endsAt"),
  venueName: text("venueName"),
  address: text("address"),
  mapsUrl: text("mapsUrl"),
  sortOrder: integer("sortOrder").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("invitation_events_invitationId_startsAt_idx").on(table.invitationId, table.startsAt),
  foreignKey({
    name: "invitation_events_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const invitationPhotos = pgTable("invitation_photos", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  url: text("url").notNull(),
  publicId: text("publicId"),
  kind: text("kind").notNull(),
  altText: text("altText"),
  sortOrder: integer("sortOrder").notNull().default(0),
  createdAt: createdAt(),
}, (table) => [
  index("invitation_photos_invitationId_sortOrder_idx").on(table.invitationId, table.sortOrder),
  foreignKey({
    name: "invitation_photos_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const invitationStories = pgTable("invitation_stories", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  date: nullableTimestamp("date"),
  sortOrder: integer("sortOrder").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("invitation_stories_invitationId_sortOrder_idx").on(table.invitationId, table.sortOrder),
  foreignKey({
    name: "invitation_stories_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const musicLibrary = pgTable("music_library", {
  id: id(),
  title: text("title").notNull(),
  artist: text("artist"),
  category: text("category").notNull(),
  audioUrl: text("audioUrl").notNull(),
  coverUrl: text("coverUrl"),
  isLicensed: boolean("isLicensed").notNull().default(false),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: nullableTimestamp("deletedAt"),
}, (table) => [
  index("music_library_category_isActive_idx").on(table.category, table.isActive),
]);

export const invitationMusic = pgTable("invitation_music", {
  invitationId: text("invitationId").notNull(),
  musicId: text("musicId").notNull(),
  volume: integer("volume").notNull().default(50),
  autoplay: boolean("autoplay").notNull().default(false),
  loop: boolean("loop").notNull().default(true),
}, (table) => [
  primaryKey({ name: "invitation_music_pkey", columns: [table.invitationId, table.musicId] }),
  foreignKey({
    name: "invitation_music_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
  foreignKey({
    name: "invitation_music_musicId_fkey",
    columns: [table.musicId],
    foreignColumns: [musicLibrary.id],
  }).onDelete("restrict").onUpdate("cascade"),
]);

export const guests = pgTable("guests", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  name: text("name").notNull(),
  phone: text("phone"),
  token: text("token").notNull().unique("guests_token_key"),
  maxCompanions: integer("maxCompanions").notNull().default(2),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: nullableTimestamp("deletedAt"),
}, (table) => [
  index("guests_invitationId_name_idx").on(table.invitationId, table.name),
  foreignKey({
    name: "guests_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const guestCheckIns = pgTable("guest_check_ins", {
  id: id(),
  guestId: text("guestId").notNull().unique("guest_check_ins_guestId_key"),
  attendeeCount: integer("attendeeCount").notNull().default(1),
  checkedInAt: timestamp("checkedInAt", { precision: 3 }).notNull().defaultNow(),
}, (table) => [
  index("guest_check_ins_checkedInAt_idx").on(table.checkedInAt),
  foreignKey({
    name: "guest_check_ins_guestId_fkey",
    columns: [table.guestId],
    foreignColumns: [guests.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const guestVisits = pgTable("guest_visits", {
  id: id(),
  guestId: text("guestId"),
  ipHash: text("ipHash"),
  userAgent: text("userAgent"),
  openedAt: timestamp("openedAt", { precision: 3 }).notNull().defaultNow(),
}, (table) => [
  index("guest_visits_guestId_openedAt_idx").on(table.guestId, table.openedAt),
  foreignKey({
    name: "guest_visits_guestId_fkey",
    columns: [table.guestId],
    foreignColumns: [guests.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const rsvps = pgTable("rsvps", {
  id: id(),
  guestId: text("guestId").unique("rsvps_guestId_key"),
  invitationId: text("invitationId"),
  guestName: text("guestName"),
  message: text("message"),
  isApproved: boolean("isApproved").notNull().default(true),
  status: rsvpStatus("status").notNull().default("PENDING"),
  companionCount: integer("companionCount").notNull().default(0),
  note: text("note"),
  confirmedAt: nullableTimestamp("confirmedAt"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("rsvps_invitationId_isApproved_createdAt_idx").on(table.invitationId, table.isApproved, table.createdAt),
  index("rsvps_status_confirmedAt_idx").on(table.status, table.confirmedAt),
  foreignKey({
    name: "rsvps_guestId_fkey",
    columns: [table.guestId],
    foreignColumns: [guests.id],
  }).onDelete("cascade").onUpdate("cascade"),
  foreignKey({
    name: "rsvps_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const wishes = pgTable("wishes", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  name: text("name").notNull(),
  message: text("message").notNull(),
  attendance: rsvpStatus("attendance").notNull().default("PENDING"),
  isApproved: boolean("isApproved").notNull().default(false),
  isHidden: boolean("isHidden").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("wishes_invitationId_isApproved_createdAt_idx").on(table.invitationId, table.isApproved, table.createdAt),
  foreignKey({
    name: "wishes_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const weddingGifts = pgTable("wedding_gifts", {
  id: id(),
  invitationId: text("invitationId").notNull(),
  bankName: text("bankName"),
  accountName: text("accountName"),
  accountNumber: text("accountNumber"),
  shippingAddress: text("shippingAddress"),
  sortOrder: integer("sortOrder").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("wedding_gifts_invitationId_sortOrder_idx").on(table.invitationId, table.sortOrder),
  foreignKey({
    name: "wedding_gifts_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const subscriptionPlans = pgTable("subscription_plans", {
  id: id(),
  name: text("name").notNull().unique("subscription_plans_name_key"),
  slug: text("slug").notNull().unique("subscription_plans_slug_key"),
  description: text("description"),
  price: integer("price").notNull(),
  currency: text("currency").notNull().default("IDR"),
  interval: text("interval").notNull().default("MONTH"),
  guestLimit: integer("guestLimit").notNull().default(100),
  invitationLimit: integer("invitationLimit"),
  designType: text("designType").$type<InvitationDesignType>().notNull().default("ORIGINAL"),
  discountType: text("discountType"),
  discountValue: integer("discountValue"),
  discountStartsAt: nullableTimestamp("discountStartsAt"),
  discountEndsAt: nullableTimestamp("discountEndsAt"),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const subscriptions = pgTable("subscriptions", {
  id: id(),
  userId: text("userId").notNull(),
  planId: text("planId").notNull(),
  invitationId: text("invitationId"),
  invitationTitle: text("invitationTitle"),
  invitationThemeId: text("invitationThemeId"),
  startsAt: timestamp("startsAt", { precision: 3 }).notNull(),
  endsAt: timestamp("endsAt", { precision: 3 }).notNull(),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("subscriptions_userId_isActive_idx").on(table.userId, table.isActive),
  uniqueIndex("subscriptions_invitationId_key").on(table.invitationId),
  foreignKey({
    name: "subscriptions_userId_fkey",
    columns: [table.userId],
    foreignColumns: [users.id],
  }).onDelete("cascade").onUpdate("cascade"),
  foreignKey({
    name: "subscriptions_planId_fkey",
    columns: [table.planId],
    foreignColumns: [subscriptionPlans.id],
  }).onDelete("restrict").onUpdate("cascade"),
  foreignKey({
    name: "subscriptions_invitationId_fkey",
    columns: [table.invitationId],
    foreignColumns: [invitations.id],
  }).onDelete("set null").onUpdate("cascade"),
  foreignKey({
    name: "subscriptions_invitationThemeId_fkey",
    columns: [table.invitationThemeId],
    foreignColumns: [invitationThemes.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const payments = pgTable("payments", {
  id: id(),
  subscriptionId: text("subscriptionId").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("IDR"),
  status: paymentStatus("status").notNull().default("PENDING"),
  provider: text("provider"),
  providerRef: text("providerRef"),
  providerRequestId: text("providerRequestId"),
  checkoutUrl: text("checkoutUrl"),
  paidAt: nullableTimestamp("paidAt"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  index("payments_subscriptionId_status_idx").on(table.subscriptionId, table.status),
  uniqueIndex("payments_provider_providerRef_key").on(table.provider, table.providerRef),
  foreignKey({
    name: "payments_subscriptionId_fkey",
    columns: [table.subscriptionId],
    foreignColumns: [subscriptions.id],
  }).onDelete("cascade").onUpdate("cascade"),
]);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: text("actorId"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entityId"),
  metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  createdAt: createdAt(),
}, (table) => [
  index("audit_logs_actorId_createdAt_idx").on(table.actorId, table.createdAt),
  index("audit_logs_entity_entityId_idx").on(table.entity, table.entityId),
  foreignKey({
    name: "audit_logs_actorId_fkey",
    columns: [table.actorId],
    foreignColumns: [users.id],
  }).onDelete("set null").onUpdate("cascade"),
]);

export const contactMessages = pgTable("contact_messages", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  createdAt: createdAt(),
}, (table) => [
  index("contact_messages_createdAt_idx").on(table.createdAt),
]);

export const integrationSettings = pgTable("integration_settings", {
  id: text("id").primaryKey().default("global"),
  smtpManaged: boolean("smtpManaged").notNull().default(false),
  smtpHost: text("smtpHost"),
  smtpPort: integer("smtpPort"),
  smtpSecure: boolean("smtpSecure"),
  smtpUser: text("smtpUser"),
  smtpPasswordEncrypted: text("smtpPasswordEncrypted"),
  authEmailFrom: text("authEmailFrom"),
  authEmailProvider: text("authEmailProvider").notNull().default("smtp"),
  brevoApiKeyEncrypted: text("brevoApiKeyEncrypted"),
  brevoSenderEmail: text("brevoSenderEmail"),
  brevoSenderName: text("brevoSenderName"),
  dokuEnabled: boolean("dokuEnabled").notNull().default(true),
  dokuManaged: boolean("dokuManaged").notNull().default(false),
  dokuClientIdEncrypted: text("dokuClientIdEncrypted"),
  dokuSecretKeyEncrypted: text("dokuSecretKeyEncrypted"),
  dokuIsProduction: boolean("dokuIsProduction"),
  midtransEnabled: boolean("midtransEnabled").notNull().default(true),
  midtransManaged: boolean("midtransManaged").notNull().default(false),
  midtransServerKeyEncrypted: text("midtransServerKeyEncrypted"),
  midtransClientKeyEncrypted: text("midtransClientKeyEncrypted"),
  midtransIsProduction: boolean("midtransIsProduction"),
  mediaStorageProvider: text("mediaStorageProvider").notNull().default("local"),
  vercelBlobTokenEncrypted: text("vercelBlobTokenEncrypted"),
  s3Endpoint: text("s3Endpoint"),
  s3Bucket: text("s3Bucket"),
  s3Region: text("s3Region"),
  s3PublicBaseUrl: text("s3PublicBaseUrl"),
  s3AccessKeyIdEncrypted: text("s3AccessKeyIdEncrypted"),
  s3SecretAccessKeyEncrypted: text("s3SecretAccessKeyEncrypted"),
  s3ForcePathStyle: boolean("s3ForcePathStyle").notNull().default(true),
  cloudinaryManaged: boolean("cloudinaryManaged").notNull().default(false),
  cloudinaryCloudName: text("cloudinaryCloudName"),
  cloudinaryApiKeyEncrypted: text("cloudinaryApiKeyEncrypted"),
  cloudinaryApiSecretEncrypted: text("cloudinaryApiSecretEncrypted"),
  geminiManaged: boolean("geminiManaged").notNull().default(false),
  geminiApiKeyEncrypted: text("geminiApiKeyEncrypted"),
  geminiModel: text("geminiModel"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
  invitations: many(invitations),
  subscriptions: many(subscriptions),
  auditLogs: many(auditLogs),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const invitationsRelations = relations(invitations, ({ one, many }) => ({
  owner: one(users, { fields: [invitations.ownerId], references: [users.id] }),
  theme: one(invitationThemes, { fields: [invitations.themeId], references: [invitationThemes.id] }),
  events: many(invitationEvents),
  photos: many(invitationPhotos),
  stories: many(invitationStories),
  music: many(invitationMusic),
  guests: many(guests),
  rsvps: many(rsvps),
  wishes: many(wishes),
  guestbookEntries: many(invitationGuestbookEntries),
  gifts: many(weddingGifts),
}));

export const invitationGuestbookEntriesRelations = relations(invitationGuestbookEntries, ({ one }) => ({
  invitation: one(invitations, {
    fields: [invitationGuestbookEntries.invitationId],
    references: [invitations.id],
  }),
}));

export const invitationEventsRelations = relations(invitationEvents, ({ one }) => ({
  invitation: one(invitations, { fields: [invitationEvents.invitationId], references: [invitations.id] }),
}));

export const invitationPhotosRelations = relations(invitationPhotos, ({ one }) => ({
  invitation: one(invitations, { fields: [invitationPhotos.invitationId], references: [invitations.id] }),
}));

export const invitationStoriesRelations = relations(invitationStories, ({ one }) => ({
  invitation: one(invitations, { fields: [invitationStories.invitationId], references: [invitations.id] }),
}));

export const themeCategoriesRelations = relations(themeCategories, ({ many }) => ({
  themes: many(invitationThemes),
}));

export const invitationThemesRelations = relations(invitationThemes, ({ one, many }) => ({
  category: one(themeCategories, {
    fields: [invitationThemes.categoryId],
    references: [themeCategories.id],
  }),
  invitations: many(invitations),
}));

export const musicLibraryRelations = relations(musicLibrary, ({ many }) => ({
  invitations: many(invitationMusic),
}));

export const invitationMusicRelations = relations(invitationMusic, ({ one }) => ({
  invitation: one(invitations, {
    fields: [invitationMusic.invitationId],
    references: [invitations.id],
  }),
  music: one(musicLibrary, { fields: [invitationMusic.musicId], references: [musicLibrary.id] }),
}));

export const guestsRelations = relations(guests, ({ one, many }) => ({
  invitation: one(invitations, { fields: [guests.invitationId], references: [invitations.id] }),
  visits: many(guestVisits),
  rsvp: one(rsvps),
  checkIn: one(guestCheckIns),
}));

export const guestCheckInsRelations = relations(guestCheckIns, ({ one }) => ({
  guest: one(guests, { fields: [guestCheckIns.guestId], references: [guests.id] }),
}));

export const guestVisitsRelations = relations(guestVisits, ({ one }) => ({
  guest: one(guests, { fields: [guestVisits.guestId], references: [guests.id] }),
}));

export const rsvpsRelations = relations(rsvps, ({ one }) => ({
  guest: one(guests, { fields: [rsvps.guestId], references: [guests.id] }),
  invitation: one(invitations, { fields: [rsvps.invitationId], references: [invitations.id] }),
}));

export const wishesRelations = relations(wishes, ({ one }) => ({
  invitation: one(invitations, { fields: [wishes.invitationId], references: [invitations.id] }),
}));

export const weddingGiftsRelations = relations(weddingGifts, ({ one }) => ({
  invitation: one(invitations, { fields: [weddingGifts.invitationId], references: [invitations.id] }),
}));

export const subscriptionPlansRelations = relations(subscriptionPlans, ({ many }) => ({
  subscriptions: many(subscriptions),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one, many }) => ({
  user: one(users, { fields: [subscriptions.userId], references: [users.id] }),
  plan: one(subscriptionPlans, { fields: [subscriptions.planId], references: [subscriptionPlans.id] }),
  invitation: one(invitations, { fields: [subscriptions.invitationId], references: [invitations.id] }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  subscription: one(subscriptions, { fields: [payments.subscriptionId], references: [subscriptions.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, { fields: [auditLogs.actorId], references: [users.id] }),
}));
