import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,12}$/, 'Enter a valid mobile number (10 to 13 digits).');

export const requestOtpSchema = z.object({
  phone: phoneSchema,
  role: z.enum(['customer', 'provider']).default('customer'),
  appCheckToken: z.string().optional(),
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().regex(/^\d{4,8}$/, 'Enter the numeric OTP code.'),
  role: z.enum(['customer', 'provider']).default('customer'),
});

export const approveQrSessionSchema = z.object({
  sessionId: z.string().min(6).max(128),
  token: z.string().min(16).max(256),
  deviceName: z.string().min(1).max(120),
  action: z.enum(['approve', 'revoke']).default('approve'),
});

export const claimQrSessionSchema = z.object({
  sessionId: z.string().min(6).max(128),
  token: z.string().min(16).max(256),
});

export const geoPointSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export const saveAddressSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  label: z.string().trim().min(1).max(40),
  text: z.string().trim().min(5).max(240),
  landmark: z.string().trim().max(120).default(''),
  placeId: z.string().trim().max(200).default('manual'),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  zoneId: z.string().min(1).max(64),
});

export const familyProfileSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(80),
  relation: z.string().trim().min(1).max(40),
});

export const quoteBookingSchema = z.object({
  serviceId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(100),
  addonIds: z.array(z.string().min(1).max(64)).max(20).default([]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  slot: z.string().min(1).max(60),
  zoneId: z.string().min(1).max(64),
  couponCode: z.string().trim().max(40).optional(),
});

export const createBookingSchema = quoteBookingSchema.extend({
  addressId: z.string().min(1).max(64),
  forProfileId: z.string().min(1).max(64).optional(),
  notes: z.string().trim().max(300).optional(),
  agreedToTerms: z.literal(true),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  serviceId: z.string().min(1).max(64),
  subtotalPaise: z.number().int().min(0),
});

export const createPaymentOrderSchema = z.object({
  bookingId: z.string().min(1).max(64),
  idempotencyKey: z.string().min(8).max(128),
});

export const verifyPaymentSchema = z.object({
  bookingId: z.string().min(1).max(64),
  razorpayOrderId: z.string().min(1).max(128),
  razorpayPaymentId: z.string().min(1).max(128),
  razorpaySignature: z.string().min(1).max(256),
});

export const requestCancellationSchema = z.object({
  bookingId: z.string().min(1).max(64),
  reason: z.string().trim().min(3).max(300),
  preferredRefundRoute: z.enum(['razorpay', 'coupon']).optional(),
});

export const rescheduleBookingSchema = z.object({
  bookingId: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: z.string().min(1).max(60),
});

export const submitRatingSchema = z.object({
  bookingId: z.string().min(1).max(64),
  stars: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export const sendChatMessageSchema = z.object({
  bookingId: z.string().min(1).max(64),
  text: z.string().trim().min(1).max(500),
});

export const createTicketSchema = z.object({
  bookingId: z.string().min(1).max(64).optional(),
  type: z.string().trim().min(2).max(60),
  subject: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
});

export const replyTicketSchema = z.object({
  ticketId: z.string().min(1).max(64),
  text: z.string().trim().min(1).max(1000),
});

export const checkAvailabilitySchema = z.object({
  serviceId: z.string().min(1).max(64),
  zoneId: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const adminServiceSchema = z.object({
  id: z.string().trim().min(2).max(64).regex(/^[a-z0-9-]+$/),
  category: z.string().min(1).max(64),
  name: z.string().trim().min(2).max(100),
  desc: z.string().trim().min(2).max(200),
  details: z.string().trim().min(5).max(1200),
  unit: z.enum(['visit', 'job', 'person', 'seat', 'piece', 'saree', 'booking']),
  basePricePaise: z.number().int().min(0),
  minQty: z.number().int().min(1),
  maxQty: z.number().int().min(1),
  durationMinutes: z.number().int().min(15).max(1440),
  requiredSkills: z.array(z.string().min(1).max(40)).default([]),
  zones: z.array(z.string().min(1).max(64)).default([]),
  isAddon: z.boolean().default(false),
  popular: z.boolean().default(false),
  published: z.boolean().default(false),
  archived: z.boolean().default(false),
  image: z.string().min(1).max(400),
});

export const adminPriceRuleSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  serviceId: z.string().min(1).max(64),
  name: z.string().trim().min(2).max(100),
  overrideBasePricePaise: z.number().int().min(0).optional(),
  flatSurchargePaise: z.number().int().min(0).optional(),
  seasonMultiplier: z.number().finite().min(0.1).max(10).optional(),
  effectiveFrom: z.string().min(10).max(40),
  effectiveTo: z.string().min(10).max(40),
});

export const adminCouponSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  description: z.string().trim().min(2).max(200),
  type: z.enum(['flat', 'percent']),
  value: z.number().finite().positive(),
  capPaise: z.number().int().min(0).optional(),
  minOrderPaise: z.number().int().min(0),
  serviceScope: z.array(z.string()).default([]),
  validFrom: z.string().min(10).max(40),
  validTo: z.string().min(10).max(40),
  totalUsesLimit: z.number().int().min(1),
  perUserLimit: z.number().int().min(1),
  fundingSource: z.enum(['platform', 'provider', 'split']),
  platformSplitPercent: z.number().min(0).max(100).optional(),
  monthlyBudgetPaise: z.number().int().min(0),
  active: z.boolean(),
});

export const adminAssignBookingSchema = z.object({
  bookingId: z.string().min(1).max(64),
  providerId: z.string().min(1).max(64),
  reason: z.string().trim().max(240).optional(),
});

export const adminIssueRefundSchema = z.object({
  bookingId: z.string().min(1).max(64),
  amountPaise: z.number().int().positive(),
  route: z.enum(['razorpay', 'coupon']),
  reason: z.string().trim().min(3).max(300),
  idempotencyKey: z.string().min(8).max(128),
});

export const adminApproveRefundSchema = z.object({
  refundId: z.string().min(1).max(64),
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(300).optional(),
});

export const adminSaveContentSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  type: z.enum(['banner', 'announcement']),
  title: z.string().trim().min(2).max(100),
  body: z.string().trim().min(2).max(500),
  imageUrl: z.string().max(400).optional(),
  ctaLabel: z.string().max(40).optional(),
  ctaHref: z.string().max(240).optional(),
  audience: z.enum(['customers', 'providers', 'all']),
  startAt: z.string().min(10).max(40),
  endAt: z.string().min(10).max(40),
  priority: z.number().int().min(0).max(1000),
  status: z.enum(['draft', 'published', 'archived']),
});

// ---- Phase B: Provider Schemas ----
export const providerSaveProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  categories: z.array(z.string().min(1).max(64)).min(1).max(10),
  zones: z.array(z.string().min(1).max(64)).min(1).max(20),
  customRadiusM: z.number().int().min(1000).max(50000).optional(),
  center: geoPointSchema.optional(),
  agreementVersion: z.string().min(1).max(32),
});

export const uploadProviderDocumentSchema = z.object({
  type: z.enum(['id_proof', 'selfie', 'certificate']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
});

export const providerAvailabilitySchema = z.object({
  days: z.array(
    z.object({
      weekday: z.number().int().min(0).max(6),
      enabled: z.boolean(),
      slots: z.array(z.string().min(1).max(60)).max(10),
    })
  ).length(7),
});

export const providerRespondToOfferSchema = z.object({
  offerId: z.string().min(1).max(128),
  decision: z.enum(['accept', 'decline']),
});

export const providerUpdateStatusSchema = z.object({
  bookingId: z.string().min(1).max(64),
  nextStatus: z.enum(['en_route', 'arrived', 'in_progress', 'completed']),
  beforePhotoPaths: z.array(z.string().max(400)).max(5).optional(),
  afterPhotoPaths: z.array(z.string().max(400)).max(5).optional(),
});

