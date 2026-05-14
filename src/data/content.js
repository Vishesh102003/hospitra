// Central content file — every page pulls from here so copy edits
// stay in one place. All strings are from the Hospitra brief.

export const brand = {
  name: 'Hospitra',
  tagline: 'Find The Right Care',
  description:
    'Hospitra is a healthcare marketplace platform connecting patients, hospitals, and diagnostic centers into a single digital ecosystem.',
};

export const contact = {
  email: 'support@hospitra.com',
  phone: '+91-7676082181',
  phoneHref: '+917676082181',
  location: 'Bangalore',
};

export const hero = {
  headline: 'One Platform for All Your Healthcare Needs',
  subheading:
    'Book doctors, diagnostics, and emergency services instantly with Hospitra.',
  primaryCta: { label: 'Book Now', href: '/services' },
  secondaryCta: { label: 'Partner with Hospitra', href: '/hospitals' },
  searchPlaceholder: 'Search doctors, hospitals, diagnostics…',
  filters: ['Location', 'Specialty', 'Service Type'],
};

export const services = [
  {
    id: 'doctors',
    name: 'Doctor Appointments',
    short: 'Find and book doctors by specialty and availability',
    features: ['Specialty-based search', 'Slot booking', 'Clinic/hospital consultation'],
    icon: 'stethoscope',
    accent: 'teal',
  },
  {
    id: 'diagnostics',
    name: 'Diagnostics',
    short: 'Book lab tests with home collection and digital reports',
    features: ['Lab test booking', 'Home sample collection', 'Digital reports'],
    icon: 'beaker',
    accent: 'blue',
  },
  {
    id: 'hospital',
    name: 'Hospital Services',
    short: 'Check bed availability and plan treatments',
    features: ['Bed booking', 'Treatment coordination', 'Emergency services'],
    icon: 'building',
    accent: 'rose',
  },
  {
    id: 'ambulance',
    name: 'Ambulance',
    short: 'Instant emergency booking services',
    features: ['Quick emergency access', 'Location-based dispatch'],
    icon: 'ambulance',
    accent: 'rose',
  },
  {
    id: 'corporate',
    name: 'Corporate Health',
    short: 'End-to-end employee health solutions',
    features: ['Annual health checkups', 'Health camps', 'Employee wellness tracking'],
    icon: 'briefcase',
    accent: 'gold',
  },
];

export const howItWorks = [
  { step: 1, title: 'Search', desc: 'Search your healthcare service' },
  { step: 2, title: 'Choose', desc: 'Choose provider & slot' },
  { step: 3, title: 'Book & Pay', desc: 'Book & pay online' },
  { step: 4, title: 'Get Care', desc: 'Get service & reports' },
];

export const whyChoose = [
  { title: 'Verified providers', desc: 'Every hospital, clinic, and lab is verified before it joins the platform.' },
  { title: 'Transparent pricing', desc: 'See prices upfront — no surprise bills at the counter.' },
  { title: 'Fast booking', desc: 'From search to confirmed appointment in under a minute.' },
  { title: 'Secure data', desc: 'Compliant with the Digital Personal Data Protection Act, 2023.' },
];

export const aboutContent = {
  intro:
    'Hospitra is a healthcare marketplace platform connecting patients, hospitals, and diagnostic centers into a single digital ecosystem. The platform simplifies access to healthcare services through seamless booking and efficient provider management.',
  vision: 'To become India’s most trusted healthcare access platform.',
  mission: 'To improve healthcare accessibility and efficiency using technology.',
};

export const providerContent = {
  heading: 'Grow Your Healthcare Business with Hospitra',
  body:
    'Join Hospitra to increase patient reach, streamline operations, and manage bookings digitally.',
  features: [
    { title: 'Provider dashboard', desc: 'One-view control of appointments, bookings, and availability.' },
    { title: 'Appointment management', desc: 'Automated scheduling with reschedules and reminders.' },
    { title: 'Revenue tracking', desc: 'Daily, weekly, and monthly earnings in real time.' },
    { title: 'Marketing visibility', desc: 'Feature your practice in front of patients actively searching.' },
  ],
  cta: { label: 'Become a Partner', href: '/contact' },
};

export const corporateContent = {
  heading: 'Healthcare Solutions for Your Workforce',
  body:
    'Hospitra provides end-to-end corporate healthcare services including annual checkups, wellness programs, and employee health tracking.',
  benefits: [
    { title: 'Improve productivity', desc: 'Healthier employees take fewer sick days and stay focused.' },
    { title: 'Reduce health risks', desc: 'Early screening catches issues before they escalate.' },
    { title: 'Centralized reporting', desc: 'HR gets aggregate wellness trends without breaking privacy.' },
  ],
  cta: { label: 'Request Corporate Plan', href: '/contact' },
};

export const userDashboard = [
  'My Bookings',
  'Reminders',
  'My Reports',
  'Invoices',
  'Family',
  'Disputes',
  'My Profile',
  'Notifications',
  'Payment History',
  'Privacy & data',
];

export const providerDashboard = [
  'Appointment Management',
  'Diagnostics Orders',
  'Bed Availability',
  'Reports Upload',
  'Earnings Dashboard',
];

export const legal = {
  privacy:
    'We follow the Digital Personal Data Protection Act, 2023 to protect your data.',
  disclaimer:
    'Hospitra is a technology platform connecting users with healthcare providers and does not provide medical advice.',
};

export const heroStats = [
  { value: '8,400+', label: 'Verified providers' },
  { value: '1.2M+', label: 'Patients served' },
  { value: '₹0', label: 'Booking fees' },
  { value: '24×7', label: 'Emergency dispatch' },
];

export const trustStrip = [
  'Verified hospitals',
  'Diagnostic centers',
  'Doctors',
  'Clinics',
  'Ambulance services',
  'Corporate health teams',
];

export const faqs = [
  {
    q: 'How do I book a doctor appointment?',
    a: 'Search by specialty or name, pick a verified provider, choose a time slot, and confirm in under a minute. You\'ll get a booking confirmation with the clinic address and preparation notes.',
  },
  {
    q: 'Are the providers verified?',
    a: 'Yes. Every doctor, hospital, and diagnostic partner on Hospitra is onboarded only after we verify credentials, registrations, and compliance with Indian healthcare regulations.',
  },
  {
    q: 'Can I book ambulance services instantly?',
    a: 'Absolutely. Tap the Ambulance service, share your location, and the nearest available unit is dispatched with live tracking — available around the clock across major cities.',
  },
  {
    q: 'How does corporate health work?',
    a: 'Companies can enroll their workforce for annual checkups, wellness tracking, and on-site health camps. HR gets aggregate trends while employee data stays private under the DPDP Act, 2023.',
  },
  {
    q: 'Is my health data safe?',
    a: 'Hospitra is built to comply with the Digital Personal Data Protection Act, 2023. Records are encrypted at rest and in transit, and you control who sees your reports.',
  },
  {
    q: 'What if I need to reschedule?',
    a: 'Reschedule or cancel up to 2 hours before the slot from the My Bookings dashboard — no questions asked, full refund when applicable.',
  },
];
