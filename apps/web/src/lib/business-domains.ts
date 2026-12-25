/**
 * The five business domains. Every business type (bakery, salon…) belongs to exactly one,
 * and the type decides the bill details and starter checklists the shop sees.
 */
import type { BusinessCategoryPreset } from './tenant-config';

export type BusinessDomainId = 'food' | 'retail' | 'fashion' | 'health' | 'services';

export interface BusinessDomain {
  id: BusinessDomainId;
  title: string;
  hint: string;
  categories: BusinessCategoryPreset[];
}

export const BUSINESS_DOMAINS: ReadonlyArray<BusinessDomain> = [
  { id: 'food', title: 'Food & Bakery', hint: 'Cake orders, tables, KOT, recipes and kitchen checklists', categories: ['bakery', 'restaurant'] },
  { id: 'retail', title: 'Retail & Electronics', hint: 'Counter billing, expiry dates, IMEI and warranty details', categories: ['grocery', 'electronics', 'general'] },
  { id: 'fashion', title: 'Fashion & Salon', hint: 'Measurements, trial dates, appointments and stylists', categories: ['boutique', 'salon'] },
  { id: 'health', title: 'Healthcare & Pharmacy', hint: 'Batch and expiry, doctor and prescription details', categories: ['pharmacy'] },
  { id: 'services', title: 'Software & Services', hint: 'Client invoices, subscriptions, AMC and project details', categories: ['software'] },
];

export const domainOf = (category: BusinessCategoryPreset): BusinessDomain =>
  BUSINESS_DOMAINS.find(domain => domain.categories.includes(category)) || BUSINESS_DOMAINS[1];

export interface DetailField {
  label: string;
  placeholder?: string;
  options?: string[];
  type?: 'text' | 'time';
}

interface CategoryDetails {
  /** Asked with the delivery date of a pre-order, stitching job or appointment. */
  booking: DetailField[];
  /** Asked on a normal bill. */
  counter: DetailField[];
  /** Offer the values from the same customer's last order (measurements). */
  reuseLast?: boolean;
}

const none: CategoryDetails = { booking: [], counter: [] };

export const CATEGORY_DETAILS: Record<BusinessCategoryPreset, CategoryDetails> = {
  bakery: {
    booking: [
      { label: 'Message on cake', placeholder: 'Happy Birthday Anu' },
      { label: 'Flavour', placeholder: 'Black Forest' },
      { label: 'Weight', placeholder: '1.5 kg' },
      { label: 'Egg', options: ['Eggless', 'With egg'] },
      { label: 'Shape', options: ['Round', 'Square', 'Heart', 'Rectangle', 'Number / letter', 'Photo cake', 'Custom'] },
      { label: 'Tiers', options: ['1', '2', '3', '4'] },
      { label: 'Colour / theme', placeholder: 'Pink, unicorn' },
      { label: 'Cream', options: ['Fresh cream', 'Butter cream', 'Fondant', 'Chocolate ganache'] },
      { label: 'Ready by', type: 'time' },
      { label: 'Allergy', placeholder: 'No nuts' },
    ],
    counter: [],
  },
  restaurant: {
    booking: [{ label: 'Guests', placeholder: '12' }, { label: 'Ready by', type: 'time' }, { label: 'Occasion', placeholder: 'Birthday' }, { label: 'Allergy', placeholder: 'No nuts' }],
    counter: [],
  },
  boutique: {
    booking: [
      { label: 'Bust', placeholder: '36 in' }, { label: 'Waist', placeholder: '30 in' }, { label: 'Hip', placeholder: '38 in' },
      { label: 'Shoulder', placeholder: '14 in' }, { label: 'Sleeve', placeholder: '10 in' }, { label: 'Length', placeholder: '42 in' },
      { label: 'Neck', placeholder: 'Front 7, back 9' }, { label: 'Fabric / lining', placeholder: 'Customer fabric, cotton lining' },
      { label: 'Trial date', placeholder: '12 Jan' },
    ],
    counter: [],
    reuseLast: true,
  },
  salon: {
    booking: [{ label: 'Time', type: 'time' }, { label: 'Stylist', placeholder: 'Priya' }, { label: 'Duration', placeholder: '45 min' }, { label: 'Allergy', placeholder: 'None' }],
    counter: [{ label: 'Stylist', placeholder: 'Priya' }],
  },
  grocery: none,
  electronics: {
    booking: [{ label: 'IMEI / serial', placeholder: '15-digit IMEI' }, { label: 'Problem', placeholder: 'Screen broken' }, { label: 'Received with', placeholder: 'Charger, box' }, { label: 'Warranty', placeholder: '3 months' }],
    counter: [{ label: 'IMEI / serial', placeholder: '15-digit IMEI' }, { label: 'Warranty', placeholder: '1 year' }, { label: 'Problem', placeholder: 'For repairs' }],
  },
  pharmacy: {
    booking: [{ label: 'Doctor', placeholder: 'Dr. Kumar' }, { label: 'Prescription no.', placeholder: 'RX-102' }],
    counter: [{ label: 'Doctor', placeholder: 'Dr. Kumar' }, { label: 'Prescription no.', placeholder: 'RX-102' }, { label: 'Batch no.', placeholder: 'B1203' }, { label: 'Expiry', placeholder: '08/2027' }],
  },
  software: { booking: [], counter: [{ label: 'Project', placeholder: 'CRM website' }, { label: 'PO number', placeholder: 'PO-45' }] },
  general: none,
};

const SEP = ' · ';

/**
 * Bill details are kept inside the normal note as "Flavour: Vanilla · Weight: 1 kg · free text",
 * so they print on every bill, KOT and WhatsApp message and older app versions can read them.
 */
export function readDetails(text: string, fields: DetailField[]): { values: Record<string, string>; rest: string } {
  const values: Record<string, string> = {};
  let rest = text || '';
  while (rest) {
    const cut = rest.indexOf(SEP);
    const part = cut < 0 ? rest : rest.slice(0, cut);
    const field = fields.find(item => part.startsWith(`${item.label}: `) && values[item.label] === undefined);
    if (!field) break;
    values[field.label] = part.slice(field.label.length + 2);
    rest = cut < 0 ? '' : rest.slice(cut + SEP.length);
  }
  return { values, rest };
}

export function writeDetails(values: Record<string, string>, rest: string, fields: DetailField[]): string {
  const parts = fields
    .filter(field => values[field.label])
    .map(field => `${field.label}: ${values[field.label].replace(/[·\r\n]+/g, ' ')}`);
  return [...parts, ...(rest ? [rest] : [])].join(SEP);
}

export type SopFrequency = 'daily' | 'weekly' | 'monthly';
export interface SopTemplate { title: string; area: string; frequency: SopFrequency; steps: string[] }

const OPENING: SopTemplate = { title: 'Open the shop', area: 'Counter', frequency: 'daily', steps: ['Clean the counter and entrance', 'Count the opening cash', 'Check printer paper and internet', 'Check today’s pending orders'] };
const CLOSING: SopTemplate = { title: 'Close the shop', area: 'Counter', frequency: 'daily', steps: ['Print the day-end report', 'Match cash and UPI with the report', 'Lock the cash and the shop', 'Take a backup'] };
const STOCK_COUNT: SopTemplate = { title: 'Count the stock', area: 'Stock', frequency: 'weekly', steps: ['Count the fast-moving items', 'Correct any difference in Stock', 'Order the low-stock items'] };
const MONTH_END: SopTemplate = { title: 'Month-end accounts', area: 'Accounts', frequency: 'monthly', steps: ['Enter every supplier bill', 'Enter rent, power and other expenses', 'Check salary balances', 'Review Profit & Audit', 'Download the GST report'] };

const DOMAIN_SOPS: Record<BusinessDomainId, SopTemplate[]> = {
  food: [
    { title: 'Kitchen hygiene', area: 'Kitchen', frequency: 'daily', steps: ['Wash hands and wear cap and gloves', 'Clean work tables and tools', 'Check fridge and freezer temperature', 'Throw away expired items and record wastage', 'Label and date prepared food'] },
    { title: 'Deep clean the kitchen', area: 'Kitchen', frequency: 'weekly', steps: ['Clean oven, chimney and drains', 'Empty and clean the fridge', 'Check for pests'] },
  ],
  retail: [{ title: 'Shelf check', area: 'Shop floor', frequency: 'daily', steps: ['Refill empty shelves', 'Move near-expiry items to the front', 'Check price labels'] }],
  fashion: [{ title: 'Orders and appointments', area: 'Service', frequency: 'daily', steps: ['Call customers due today', 'Check trial and delivery dates', 'Clean and sanitise tools and trial rooms', 'Update finished orders'] }],
  health: [
    { title: 'Medicine storage check', area: 'Store', frequency: 'daily', steps: ['Record fridge temperature (2–8 °C)', 'Check the prescription for restricted medicines', 'Keep the licence and pharmacist details visible'] },
    { title: 'Expiry check', area: 'Store', frequency: 'weekly', steps: ['Open Stock → Expiry', 'Separate expired medicines', 'Return near-expiry stock to the supplier'] },
  ],
  services: [
    { title: 'Client follow-up', area: 'Accounts', frequency: 'weekly', steps: ['Check overdue invoices', 'Send payment reminders', 'Bill subscriptions and AMC due this week'] },
    { title: 'Project handover', area: 'Projects', frequency: 'monthly', steps: ['Test the delivered work', 'Take a project backup', 'Send the handover note', 'Record support dates'] },
  ],
};

export function sopTemplates(category: BusinessCategoryPreset): SopTemplate[] {
  const domain = domainOf(category).id;
  if (domain === 'services') return [...DOMAIN_SOPS.services, MONTH_END];
  return [OPENING, ...DOMAIN_SOPS[domain], CLOSING, STOCK_COUNT, MONTH_END];
}

export const EXPENSE_CATEGORIES = ['Rent', 'Electricity', 'Gas & fuel', 'Transport', 'Packaging', 'Repairs', 'Marketing', 'Phone & software', 'Food & tea', 'Other'] as const;
