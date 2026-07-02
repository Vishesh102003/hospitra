// Static catalogs + tax rates that don't belong in any single feature file.
// Subscription plans + ad placements are read-only — admin can't mutate them
// at runtime today (would require a CMS endpoint).

export const GST_RATE = 0.18;

// Fixed platform commission taken on every settleable booking (MVP: flat 10%).
// Provider payout = booking value − (value × PLATFORM_COMMISSION_RATE).
export const PLATFORM_COMMISSION_RATE = 0.10;

export const SUBSCRIPTION_PLANS = [
  { id: 'plan-provider-basic',      role: 'provider',  name: 'Basic Storefront',     priceMonthly: 999,  features: ['Storefront listing', 'Up to 50 bookings/mo', 'Email support'], commissionPercent: 12 },
  { id: 'plan-provider-pro',        role: 'provider',  name: 'Pro Storefront',       priceMonthly: 2499, features: ['Featured listing', 'Unlimited bookings', 'Photo + video uploads', 'Priority support'], commissionPercent: 8 },
  { id: 'plan-provider-enterprise', role: 'provider',  name: 'Enterprise',           priceMonthly: 7999, features: ['Top placement', 'Banner ads included', 'Dedicated CSM', 'Custom branding'], commissionPercent: 5 },
  { id: 'plan-corporate-starter',   role: 'corporate', name: 'Corporate Starter',    priceMonthly: 4999, features: ['Up to 50 employees', 'Annual checkups', 'Wellness reports'], commissionPercent: 0 },
  { id: 'plan-corporate-growth',    role: 'corporate', name: 'Corporate Growth',     priceMonthly: 14999, features: ['Up to 500 employees', 'Health camps', 'Family coverage'], commissionPercent: 0 },
  { id: 'plan-corporate-scale',     role: 'corporate', name: 'Corporate Scale',      priceMonthly: 39999, features: ['Unlimited employees', 'On-site clinics', 'Custom analytics'], commissionPercent: 0 },
];

export const AD_PLACEMENTS = [
  { id: 'home-banner',      name: 'Home banner',         description: 'Top-of-page banner on Hospitra Home',           pricePerDay: 1500, dimensions: '1280x320',       surface: 'banner' },
  { id: 'search-banner',    name: 'Search results banner', description: 'Sticky banner above search results',          pricePerDay: 900,  dimensions: '960x180',        surface: 'banner' },
  { id: 'category-tile',    name: 'Category spotlight',  description: 'Featured tile inside a service category',      pricePerDay: 600,  dimensions: '600x320',        surface: 'tile' },
  { id: 'video-tour',       name: 'Storefront video tour', description: 'Embedded video on the storefront page',      pricePerDay: 400,  dimensions: '1280x720 (mp4)', surface: 'video' },
];

// KYC required documents per provider type. Hospital + lab add an
// accreditation / NABL cert on top of the universal trio.
export const REQUIRED_KYC = {
  hospital:   ['registration_cert', 'gst_cert', 'pan_card', 'accreditation'],
  clinic:     ['registration_cert', 'gst_cert', 'pan_card'],
  diagnostic: ['registration_cert', 'gst_cert', 'pan_card', 'nabl_cert'],
};

export const KYC_DOC_TYPES = [
  'registration_cert', 'gst_cert', 'pan_card', 'accreditation',
  'nabl_cert', 'practitioner_licence', 'insurance', 'other',
];

export const B2B_STATUSES = [
  'requested', 'analysing', 'quoted', 'accepted', 'rejected',
  'agreement_sent', 'signed', 'scheduling', 'live', 'completed',
];

export const B2B_SERVICE_TYPES = [
  'annual_checkup', 'pre_employment', 'wellness_program', 'mental_health',
  'on_site_clinic', 'vaccination_drive', 'health_camp', 'insurance_partnership',
];

export const VALID_RELATIONS = ['Spouse', 'Child', 'Parent', 'Sibling', 'Guardian', 'Other'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

// Slot strings the provider availability validator + booking flow accept.
export const SLOT_REGEX = /^(?:Now|(?:0?[1-9]|1[0-2]):[0-5][0-9] (?:AM|PM))$/;
