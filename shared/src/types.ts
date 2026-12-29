export type UserRole = 'customer' | 'provider' | AdminRole;

export type AdminRole =
  | 'super_admin'
  | 'ops'
  | 'support'
  | 'finance'
  | 'content';

export const ADMIN_ROLES: readonly AdminRole[] = [
  'super_admin',
  'ops',
  'support',
  'finance',
  'content',
] as const;

export type ServiceUnit =
  | 'visit'
  | 'job'
  | 'person'
  | 'seat'
  | 'piece'
  | 'saree'
  | 'booking';

export const MULTIPLIABLE_UNITS: readonly ServiceUnit[] = [
  'person',
  'seat',
  'piece',
  'saree',
] as const;

export type BookingStatus =
  | 'draft'
  | 'pending_payment'
  | 'matching'
  | 'confirmed'
  | 'en_route'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'rated'
  | 'settled'
  | 'cancelled'
  | 'expired'
  | 'disputed'
  | 'refunded';

export type PaymentStatus =
  | 'created'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'refund_pending'
  | 'partially_refunded'
  | 'refunded';

export type RefundStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'processing'
  | 'processed'
  | 'failed';

export type RefundRoute = 'razorpay' | 'coupon';

export type RuleStatus = 'draft' | 'published' | 'archived';

export type ProviderStatus = 'onboarding' | 'pending_kyc' | 'approved' | 'rejected' | 'suspended';

export type ProviderTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export type TicketStatus = 'open' | 'in_progress' | 'escalated' | 'resolved' | 'closed';

export type ContentAudience = 'customers' | 'providers' | 'all';

export type ContentType = 'banner' | 'announcement';

export type CommissionRuleType =
  | 'flat_booking'
  | 'per_person'
  | 'per_saree'
  | 'per_piece'
  | 'percent_with_min'
  | 'banded_percent';

export type CouponType = 'flat' | 'percent';

export type CouponFundingSource = 'platform' | 'provider' | 'split';

export interface GeoPointLike {
  lat: number;
  lng: number;
}

export interface CancellationWindowRule {
  /** Minimum hours before slot start for this rule to apply */
  minHoursBefore: number;
  /** Percentage of total refunded (0–100) */
  refundPercent: number;
  label: string;
}

export interface AppConfig {
  version: number;
  cityLabel: string;
  businessHours: { start: string; end: string };
  supportHours: { start: string; end: string; label: string };
  slots: string[];
  bookingLeadMinutes: number;
  maxNotesLength: number;
  freeReschedules: number;
  defaultZoneRadiusM: number;
  otp: {
    length: number;
    expirySeconds: number;
    maxRequestsPerPhonePerHour: number;
    maxRequestsPerIpPerHour: number;
    maxFailedAttempts: number;
    lockMinutes: number;
    fast2smsDltTemplateId: string;
  };
  qr: {
    expirySeconds: number;
  };
  chat: {
    maxMessagesPerWindow: number;
    windowMinutes: number;
    retentionDays: number;
  };
  cancellation: {
    windows: CancellationWindowRule[];
    allowCouponRefundOption: boolean;
    standardRefundWorkingDays: number;
  };
  rating: {
    editWindowHours: number;
  };
  matching: {
    offerTimeoutSeconds: number;
    unfilledSlaMinutes: number;
    unpaidExpiryMinutes: number;
    ringDurationSeconds: number;
    maxSearchRadiusM: number;
    locationThrottleSeconds: number;
    locationMinMoveM: number;
  };
  support: {
    defaultSlaHours: number;
    escalationHours: number;
  };
  refunds: {
    dualApprovalThresholdPaise: number;
    supportMaxRefundPaise: number;
  };
  retention: {
    locationDays: number;
    chatDays: number;
    kycDaysAfterOffboard: number;
  };
  session: {
    adminIdleTimeoutMinutes: number;
  };
  alerts: {
    mapsMonthlyQuotaThreshold: number;
    smsMonthlyQuotaThreshold: number;
    blazeBudgetAlertInr: number[];
  };
  featureFlags: {
    bookingEnabled: boolean;
    paymentsEnabled: boolean;
    providerOnboardingEnabled: boolean;
    mapsEnabled: boolean;
    maintenanceMode: boolean;
    routePayoutsEnabled: boolean;
    videoDeliverablesEnabled: boolean;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface CategoryDoc {
  id: string;
  name: string;
  hint: string;
  icon: string;
  order: number;
  active: boolean;
  responseLabel: string;
  updatedAt: string;
}

export interface ServiceDoc {
  id: string;
  category: string;
  name: string;
  desc: string;
  details: string;
  unit: ServiceUnit;
  basePricePaise: number;
  minQty: number;
  maxQty: number;
  durationMinutes: number;
  requiredSkills: string[];
  zones: string[];
  isAddon: boolean;
  popular: boolean;
  published: boolean;
  archived: boolean;
  image: string;
  version: number;
  updatedAt: string;
}

export interface ServiceVersionDoc {
  id: string;
  serviceId: string;
  version: number;
  snapshot: ServiceDoc;
  by: string;
  at: string;
}

export interface PriceRuleDoc {
  id: string;
  serviceId: string;
  name: string;
  overrideBasePricePaise?: number;
  flatSurchargePaise?: number;
  seasonMultiplier?: number;
  effectiveFrom: string;
  effectiveTo: string;
  status: RuleStatus;
  version: number;
  createdBy: string;
  publishedBy?: string;
  publishedAt?: string;
  updatedAt: string;
}

export interface CommissionRuleParams {
  flatAmountPaise?: number;
  perUnitPaise?: number;
  percent?: number;
  minCommissionPaise?: number;
  baseUpToPaise?: number;
  baseCommissionPaise?: number;
  abovePercent?: number;
}

export interface CommissionRuleDoc {
  id: string;
  name: string;
  serviceId?: string;
  categoryId?: string;
  ruleType: CommissionRuleType;
  params: CommissionRuleParams;
  effectiveFrom: string;
  effectiveTo?: string;
  status: RuleStatus;
  version: number;
  createdBy: string;
  updatedAt: string;
}

export interface ContentDoc {
  id: string;
  type: ContentType;
  title: string;
  body: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
  audience: ContentAudience;
  startAt: string;
  endAt: string;
  priority: number;
  status: 'draft' | 'published' | 'archived';
  updatedAt: string;
  updatedBy: string;
}

export interface ZoneDoc {
  id: string;
  name: string;
  center: GeoPointLike;
  radiusM?: number;
  polygon?: GeoPointLike[];
  activeCategories: string[];
  active: boolean;
  updatedAt: string;
}

export interface ConsentRecord {
  bookingMessages: boolean;
  offers: boolean;
  location?: boolean;
  dataExport?: boolean;
  version: string;
  updatedAt: string;
}

export interface CustomerDoc {
  uid: string;
  name: string;
  phoneMasked: string;
  email?: string;
  consent: ConsentRecord;
  blocked: boolean;
  blockedReason?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AddressDoc {
  id: string;
  label: string;
  text: string;
  landmark: string;
  placeId: string;
  lat: number;
  lng: number;
  zoneId: string;
  createdAt: string;
}

export interface FamilyProfileDoc {
  id: string;
  name: string;
  relation: string;
  createdAt: string;
}

export interface ProviderReliability {
  onTimePercent: number;
  noShowCount: number;
  completedCount: number;
  cancelledByProviderCount: number;
}

export interface ProviderDoc {
  uid: string;
  name: string;
  firstName: string;
  phoneMasked: string;
  photoUrl?: string;
  categories: string[];
  zones: string[];
  customRadiusM?: number;
  center?: GeoPointLike;
  tier: ProviderTier;
  tierOverrideReason?: string;
  status: ProviderStatus;
  rejectionReason?: string;
  rating: number;
  ratingCount: number;
  reliability: ProviderReliability;
  onlineFlag: boolean;
  payoutHold: boolean;
  agreementVersion?: string;
  agreementAcceptedAt?: string;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderDocumentDoc {
  id: string;
  type: 'id_proof' | 'selfie' | 'certificate';
  storagePath: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewReason?: string;
  uploadedAt: string;
  reviewedAt?: string;
}

export interface AvailabilityDoc {
  weekday: number; // 0 (Sun) - 6 (Sat)
  slots: string[];
  enabled: boolean;
}

export interface QuoteLineItem {
  serviceId: string;
  name: string;
  qty: number;
  unit: ServiceUnit;
  unitPricePaise: number;
  amountPaise: number;
  isAddon: boolean;
  priceRuleVersion?: number;
}

export interface QuoteResult {
  lines: QuoteLineItem[];
  subtotalPaise: number;
  surchargesPaise: number;
  discountPaise: number;
  totalPaise: number;
  appliedCouponCode?: string;
  priceRuleVersions: Record<string, number>;
  quotedAt: string;
}

export interface AddressSnapshot {
  id: string;
  label: string;
  text: string;
  landmark: string;
  placeId: string;
  lat: number;
  lng: number;
  zoneId: string;
}

export interface BookingDoc {
  id: string;
  customerId: string;
  providerId?: string;
  providerSummary?: {
    uid: string;
    firstName: string;
    rating: number;
    photoUrl?: string;
  };
  serviceId: string;
  serviceName: string;
  category: string;
  zoneId: string;
  versionRef: number;
  qty: number;
  addonIds: string[];
  forProfile?: { id: string; name: string; relation: string };
  notes?: string;
  lines: QuoteLineItem[];
  quote: QuoteResult;
  totalPaise: number;
  discountPaise: number;
  couponCode?: string;
  status: BookingStatus;
  date: string;
  slot: string;
  slotStartIso: string;
  addressSnapshot: AddressSnapshot;
  paymentId?: string;
  razorpayOrderId?: string;
  commissionRuleVersion?: number;
  commissionPaise?: number;
  providerPayoutPaise?: number;
  rescheduleCount: number;
  matchingStartedAt?: string;
  rating?: {
    stars: number;
    comment?: string;
    submittedAt: string;
    updatedAt: string;
  };
  cancellation?: {
    reason: string;
    by: 'customer' | 'admin' | 'system';
    refundPaise: number;
    refundRoute?: RefundRoute;
    at: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BookingEventDoc {
  id: string;
  from: BookingStatus | null;
  to: BookingStatus;
  actor: string;
  actorRole: UserRole | 'system' | 'webhook';
  reason?: string;
  at: string;
}

export interface ChatMessageDoc {
  id: string;
  senderId: string;
  senderRole: 'customer' | 'provider' | 'admin';
  text: string;
  flagged?: boolean;
  at: string;
}

export interface OfferDoc {
  id: string;
  bookingId: string;
  providerId: string;
  sentAt: string;
  expiresAt: string;
  result: 'pending' | 'accepted' | 'declined' | 'expired';
  respondedAt?: string;
}

export interface PaymentDoc {
  id: string;
  bookingId: string;
  customerId: string;
  idempotencyKey: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amountPaise: number;
  currency: 'INR';
  status: PaymentStatus;
  webhookIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RefundApproval {
  adminUid: string;
  adminRole: AdminRole;
  decision: 'approved' | 'rejected';
  reason?: string;
  at: string;
}

export interface RefundDoc {
  id: string;
  bookingId: string;
  paymentId?: string;
  customerId: string;
  amountPaise: number;
  route: RefundRoute;
  status: RefundStatus;
  reason: string;
  approvals: RefundApproval[];
  requiresSecondApproval: boolean;
  razorpayRefundId?: string;
  expectedCompletionDate: string;
  requestedBy: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface CouponDoc {
  id: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  capPaise?: number;
  minOrderPaise: number;
  serviceScope: string[]; // empty = all services
  validFrom: string;
  validTo: string;
  usesLeft: number;
  totalUsesLimit: number;
  perUserLimit: number;
  fundingSource: CouponFundingSource;
  platformSplitPercent?: number;
  monthlyBudgetPaise: number;
  monthlySpentPaise: number;
  active: boolean;
  updatedAt: string;
}

export interface CouponRedemptionDoc {
  id: string;
  couponId: string;
  code: string;
  customerId: string;
  bookingId: string;
  amountPaise: number;
  at: string;
}

export interface TicketDoc {
  id: string;
  bookingId?: string;
  createdBy: string;
  creatorRole: 'customer' | 'provider';
  type: string;
  subject: string;
  status: TicketStatus;
  assignedTo?: string;
  slaDueAt: string;
  escalatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessageDoc {
  id: string;
  senderId: string;
  senderRole: UserRole;
  text: string;
  at: string;
}

export interface NotificationItemDoc {
  id: string;
  title: string;
  body: string;
  type: 'booking' | 'payment' | 'support' | 'offer' | 'system';
  link?: string;
  read: boolean;
  at: string;
}

export interface LocationDoc {
  providerId: string;
  bookingId?: string;
  lat: number;
  lng: number;
  at: string;
}

export interface QrSessionDoc {
  id: string;
  tokenHash: string;
  status: 'pending' | 'approved' | 'used' | 'revoked' | 'expired';
  approvedByUid?: string;
  deviceName?: string;
  browserInfo?: string;
  approxLocation?: string;
  expiresAt: string;
  createdAt: string;
  claimedAt?: string;
}

export interface AuditLogDoc {
  id: string;
  actor: string;
  actorRole: UserRole | 'system' | 'webhook';
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
  at: string;
}

export interface StatsDailyDoc {
  date: string; // YYYY-MM-DD
  bookingsCreated: number;
  bookingsCompleted: number;
  bookingsCancelled: number;
  gmvPaise: number;
  commissionPaise: number;
  refundsPaise: number;
  fillRateWithinTarget: number;
  openTickets: number;
  unfilledQueueCount: number;
  updatedAt: string;
}

export interface GeocacheDoc {
  hash: string;
  address: string;
  placeId: string;
  lat: number;
  lng: number;
  cachedAt: string;
}

export interface AdminTeamMemberDoc {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  disabled: boolean;
  totpEnrolled: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationTemplateDoc {
  id: string;
  channel: 'sms' | 'email' | 'push' | 'in_app';
  name: string;
  subject?: string;
  body: string;
  variables: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface CataloguePayload {
  version: number;
  categories: CategoryDoc[];
  services: ServiceDoc[];
  zones: ZoneDoc[];
  fetchedAt: string;
}
