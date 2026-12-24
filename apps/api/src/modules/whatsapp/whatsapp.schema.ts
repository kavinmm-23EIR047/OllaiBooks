import { z } from 'zod';

export const REMINDER_KINDS = ['payment_reminder', 'renewal_reminder'] as const;
export const TEMPLATE_KINDS = ['bill', ...REMINDER_KINDS] as const;
export type TemplateKind = typeof TEMPLATE_KINDS[number];

/** The words each template may use, as {{word}}. */
export const TEMPLATE_VARIABLES: Record<TemplateKind, readonly string[]> = {
  bill: ['customer', 'shop', 'bill_no', 'date', 'total', 'paid', 'balance'],
  payment_reminder: ['customer', 'shop', 'bill_no', 'amount', 'due_date', 'upi'],
  renewal_reminder: ['customer', 'shop', 'plan', 'amount', 'due_date', 'upi'],
};

export const DEFAULT_TEMPLATES: Record<TemplateKind, string> = {
  bill: 'Hi {{customer}}, thank you for choosing {{shop}}.\n\nBill: *{{bill_no}}*\nDate: {{date}}\nTotal: *{{total}}*\nPaid: {{paid}}\nBalance: {{balance}}\n\nReply STOP to stop these messages.',
  payment_reminder: 'Hi {{customer}}, a gentle reminder from {{shop}}.\n\n*{{amount}}* for bill *{{bill_no}}* is due on {{due_date}}.\nUPI: {{upi}}\n\nPlease ignore this if you have already paid. Reply STOP to stop these messages.',
  renewal_reminder: 'Hi {{customer}}, your *{{plan}}* with {{shop}} renews on {{due_date}}.\nAmount: *{{amount}}*\nUPI: {{upi}}\n\nReply STOP to stop these messages.',
};

const Vars = z.record(z.string().max(40), z.string().max(400));
const Send = {
  /** What this message is about: a bill or agreement id. */
  ref: z.string().trim().min(1).max(120),
  /** 0 for the first send, then 1, 2... when staff deliberately send it again. */
  attempt: z.number().int().min(0).max(99),
  phone: z.string().trim().min(8).max(24),
  vars: Vars,
};

export const SendBillSchema = z.object({
  ...Send,
  pdf: z.object({
    filename: z.string().trim().min(1).max(120),
    base64: z.string().min(1).max(6_000_000).regex(/^[A-Za-z0-9+/]+=*$/, 'must be base64'),
  }).strict().optional(),
}).strict();

export const SendReminderSchema = z.object({ ...Send, kind: z.enum(REMINDER_KINDS) }).strict();

export const SaveTemplateSchema = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

export const MessageStatusSchema = z.object({
  ids: z.array(z.string().min(1).max(200)).min(1).max(200),
  /** Oldest send we ask about, epoch milliseconds. */
  since: z.number().int().min(0),
}).strict();

export type SendBillInput = z.infer<typeof SendBillSchema>;
export type SendReminderInput = z.infer<typeof SendReminderSchema>;
