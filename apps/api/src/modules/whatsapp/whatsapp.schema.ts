import { z } from 'zod';

export const REMINDER_KINDS = ['payment_reminder', 'renewal_reminder'] as const;
/** Offers, review requests and follow-ups. The POS sends them only to customers who agreed. */
export const OUTREACH_KINDS = ['offer', 'review', 'winback', 'enquiry'] as const;
export const TEMPLATE_KINDS = ['bill', ...REMINDER_KINDS, ...OUTREACH_KINDS] as const;
export type TemplateKind = typeof TEMPLATE_KINDS[number];

/** The words each template may use, as {{word}}. */
export const TEMPLATE_VARIABLES: Record<TemplateKind, readonly string[]> = {
  bill: ['customer', 'shop', 'bill_no', 'date', 'total', 'paid', 'balance'],
  payment_reminder: ['customer', 'shop', 'bill_no', 'amount', 'due_date', 'upi'],
  renewal_reminder: ['customer', 'shop', 'plan', 'amount', 'due_date', 'upi'],
  offer: ['customer', 'shop', 'message', 'offer', 'details', 'valid_until'],
  review: ['customer', 'shop', 'message', 'review_link'],
  winback: ['customer', 'shop', 'message', 'offer'],
  enquiry: ['customer', 'shop', 'message', 'interest', 'offer'],
};

export const DEFAULT_TEMPLATES: Record<TemplateKind, string> = {
  bill: '*Your bill from {{shop}}*\n\nHi {{customer}}, thank you for choosing us.\n\nBill no: *{{bill_no}}*\nDate: {{date}}\nTotal: *{{total}}*\nPaid: {{paid}}\nBalance: *{{balance}}*\n\n_Reply STOP to stop these messages._',
  payment_reminder: '*Payment reminder*\n\nHi {{customer}}, a gentle reminder from {{shop}}.\n\nBill no: *{{bill_no}}*\nAmount: *{{amount}}*\nDue date: {{due_date}}\nUPI: {{upi}}\n\nAlready paid? Please ignore this message.\n\n_Reply STOP to stop these messages._',
  renewal_reminder: '*Renewal reminder*\n\nHi {{customer}}, your plan with {{shop}} renews soon.\n\nPlan: *{{plan}}*\nRenews on: {{due_date}}\nAmount: *{{amount}}*\nUPI: {{upi}}\n\n_Reply STOP to stop these messages._',
  offer: '*{{offer}}*\n\nHi {{customer}},\n{{message}}\n\n{{details}}\nValid until: {{valid_until}}\n\nReply here to order or ask anything.\n– {{shop}}\n\n_Reply STOP to stop these messages._',
  review: '*How did we do?*\n\nHi {{customer}},\n{{message}}\n\nPlease share your honest review:\n{{review_link}}\n\nThank you,\n{{shop}}\n\n_Reply STOP to stop these messages._',
  winback: '*Hello from {{shop}}*\n\nHi {{customer}},\n{{message}}\n\nOffer for you: *{{offer}}*\n\nReply here any time.\n\n_Reply STOP to stop these messages._',
  enquiry: '*Thank you for your interest*\n\nHi {{customer}},\n{{message}}\n\nYou asked about: *{{interest}}*\nOffer for you: *{{offer}}*\n\nReply here any time.\n– {{shop}}\n\n_Reply STOP to stop these messages._',
};

const Vars = z.record(z.string().max(40), z.string().max(400));
const Send = {
  /** What this message is about: a bill or agreement id. */
  ref: z.string().trim().min(1).max(120),
  /** 0 for the first send, then 1, 2... when staff deliberately send it again. */
  attempt: z.number().int().min(0).max(99),
  phone: z.string().trim().min(8).max(24),
  vars: Vars,
  /** The shop's card as PNG, shown above the text. */
  image: z.string().min(1).max(2_000_000).regex(/^iVBOR[A-Za-z0-9+/]+=*$/, 'must be a PNG in base64').optional(),
};

export const SendBillSchema = z.object({
  ...Send,
  pdf: z.object({
    filename: z.string().trim().min(1).max(120),
    base64: z.string().min(1).max(6_000_000).regex(/^[A-Za-z0-9+/]+=*$/, 'must be base64'),
  }).strict().optional(),
}).strict();

export const SendReminderSchema = z.object({ ...Send, kind: z.enum([...REMINDER_KINDS, ...OUTREACH_KINDS]) }).strict();

/** `differentNumber`: start a fresh record, so the new number gets its own message count and chats. */
export const ConnectSchema = z.object({ differentNumber: z.boolean().optional() }).strict();

export const SaveTemplateSchema = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

export const MessageStatusSchema = z.object({
  ids: z.array(z.string().min(1).max(200)).min(1).max(200),
  /** Oldest send we ask about, epoch milliseconds. */
  since: z.number().int().min(0),
}).strict();

export type SendBillInput = z.infer<typeof SendBillSchema>;
export type SendReminderInput = z.infer<typeof SendReminderSchema>;
