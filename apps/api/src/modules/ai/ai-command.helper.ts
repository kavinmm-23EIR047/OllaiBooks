export type AiDetectedIntent =
  | 'CREATE_INVOICE_WITH_TAX'
  | 'GST_INVOICE'
  | 'ADD_CUSTOMER'
  | 'RECORD_PAYMENT'
  | 'CREATE_PRODUCT'
  | 'CREATE_ORDER'
  | 'RUN_AUTOMATION'
  | 'SEND_WHATSAPP'
  | 'GENERATE_REPORT';

export interface AiCommandMatch {
  intent: AiDetectedIntent;
  params: {
    amount?: number;
    baseAmount?: number;
    taxRate?: number;
    cgstAmount?: number;
    sgstAmount?: number;
    taxAmount?: number;
    grandTotal?: number;
    customerName?: string;
    itemName?: string;
    paymentMethod?: string;
    phone?: string;
    workflowPrompt?: string;
    hsnCode?: string;
  };
  route: string;
  summaryText: string;
}

const NOISE_WORDS = new Set([
  'can', 'you', 'could', 'would', 'please', 'kindly', 'hey', 'hi', 'hello',
  'oolaibooks', 'olaibooks', 'billpilot', 'make', 'create', 'generate', 'prepare', 'build',
  'draft', 'issue', 'new', 'add', 'raise', 'cut', 'write', 'do', 'give', 'me',
  'a', 'an', 'the', 'in', 'on', 'at', 'of', 'for', 'to', 'from', 'with', 'plus',
  'and', 'or', 'by', 'via', 'only', 'worth', 'amount', 'price', 'rate', 'cost',
  'rupees', 'rupee', 'rs', 'inr', 'invoice', 'bill', 'billing', 'gst', 'tax',
  'percent', 'percentage', 'product', 'item', 'service', 'save', 'download', 'pdf',
]);

function formatTitleWord(token: string): string {
  if (!token) return '';
  if (/^[a-z]\d+[a-z0-9]*$/i.test(token)) {
    return token.toUpperCase();
  }
  if (/^[A-Z0-9]{2,}$/.test(token)) return token;
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

export function extractTaxRate(text: string): { taxRate: number | undefined; cleaned: string } {
  let cleaned = text;
  let taxRate: number | undefined;

  const pctMatch = cleaned.match(/(\d{1,2}(?:\.\d+)?)\s*(?:%|percent|pct)\s*(?:gst|igst|cgst|tax)?/i);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) {
      taxRate = val;
      cleaned = cleaned.replace(pctMatch[0], ' ');
    }
  } else {
    const gstNumMatch = cleaned.match(/\b(?:gst|tax)\s*(?:at|of|@|:)?\s*(\d{1,2}(?:\.\d+)?)\b/i);
    if (gstNumMatch) {
      const val = Number(gstNumMatch[1]);
      if (Number.isFinite(val) && val >= 0 && val <= 40) {
        taxRate = val;
        cleaned = cleaned.replace(gstNumMatch[0], ' ');
      }
    }
  }

  return { taxRate, cleaned };
}

export function extractAmount(text: string): { amount: number | undefined; cleaned: string } {
  let cleaned = text;
  let amount: number | undefined;

  const currencyFirst = cleaned.match(
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(k|thousand|lakh|lac)?\b/i,
  );
  const currencySuffix = cleaned.match(
    /\b([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees?|inr|₹)(?=\s|$|[^a-z0-9])/i,
  );
  const kSuffix = cleaned.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(k)\b/i);
  const plainNumber = cleaned.match(/(?<![a-zA-Z])([\d,]{2,}(?:\.\d{1,2})?)(?![a-zA-Z%])/);

  const chosen = currencyFirst || currencySuffix || kSuffix || plainNumber;
  if (chosen) {
    const rawNum = Number(chosen[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      const unit = (chosen[2] || '').toLowerCase();
      if (unit === 'k' || unit === 'thousand') amount = rawNum * 1000;
      else if (unit === 'lakh' || unit === 'lac') amount = rawNum * 100000;
      else amount = rawNum;
      cleaned = cleaned.replace(chosen[0], ' ');
    }
  }

  return { amount, cleaned };
}

export function extractPhone(text: string): { phone: string | undefined; cleaned: string } {
  const match = text.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
  if (!match) return { phone: undefined, cleaned: text };
  return {
    phone: `+91 ${match[1].slice(0, 5)} ${match[1].slice(5)}`,
    cleaned: text.replace(match[0], ' '),
  };
}

function cleanResidualName(raw: string): string {
  const tokens = raw
    .replace(/[₹+%=,;:|/\\]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok && !NOISE_WORDS.has(tok.toLowerCase()));
  if (!tokens.length) return '';
  return tokens.map(formatTitleWord).join(' ');
}

/**
 * Parses actionable voice/chat commands such as creating GST invoices,
 * customers, products, payments, orders, or visual workflows.
 */
export function detectAiActionIntent(rawText: string): AiCommandMatch | null {
  const input = (rawText || '').trim();
  if (!input) return null;
  const lower = input.toLowerCase();

  // Read-only / analytical queries should stay with AI Q&A / NVIDIA NIM
  const isReadQuery =
    /\b(how much|how many|what is|what are|total revenue|summary|metrics|balance due|who owes|overdue list|show invoices|view invoices|show customers|view customers|show payments|view payments)\b/i.test(
      lower,
    ) && !/\b(make|create|generate|prepare|build|add|record|simulate|draft|issue)\b/i.test(lower);
  if (isReadQuery) return null;

  // 1. Show GST invoice viewer template
  if (
    /\b(show|open|view|preview|print)\b/i.test(lower) &&
    /\b(gst|tax invoice|template|rule 46)\b/i.test(lower) &&
    !/\b(make|create|generate|prepare|new|add|bill)\b/i.test(lower)
  ) {
    return {
      intent: 'GST_INVOICE',
      params: {},
      route: '/invoices?viewGst=true',
      summaryText: 'Opening official Indian Rule 46 GST Tax Invoice template viewer.',
    };
  }

  // 2. Automation / Workflow Builder intent
  if (
    (/\b(workflow|automation rule|automations|auto-?follow|trigger)\b/i.test(lower) &&
      /\b(make|create|build|setup|set up|run|automate|synthesize|when)\b/i.test(lower)) ||
    /\bwhen (an? )?(order|invoice|payment|call)\b/i.test(lower)
  ) {
    return {
      intent: 'RUN_AUTOMATION',
      params: { workflowPrompt: input },
      route: `/automations?synthesize=true&prompt=${encodeURIComponent(input)}`,
      summaryText: `Prepared automation workflow draft from: "${input}".`,
    };
  }

  // 3. Invoice creation ("can you make a invoice 25,000rs samsung s12 pro and 18% gst")
  const hasInvoiceNoun = /\b(invoice|bill|tax invoice|gst bill|gst invoice|challan|quotation)\b/i.test(lower);
  const hasCreateVerb = /\b(make|create|generate|prepare|build|draft|issue|raise|add|new|bill|billing|banao|bana)\b/i.test(
    lower,
  );
  if ((hasInvoiceNoun && (hasCreateVerb || extractAmount(lower).amount !== undefined)) || /\b\d+\s*%\s*gst\b/i.test(lower) && hasCreateVerb && !/\bproduct\b/i.test(lower)) {
    const { taxRate: parsedTax, cleaned: afterTax } = extractTaxRate(input);
    const { amount: parsedAmount, cleaned: afterAmount } = extractAmount(afterTax);

    // Extract explicit customer if provided ("for Acme Traders Ltd", "to customer Rahul")
    let customerName: string | undefined;
    let remainingForItem = afterAmount;
    const customerClause =
      remainingForItem.match(/\b(?:customer|client)\s+(?:named\s+)?([a-z0-9][a-z0-9\s&.]{1,45}?)(?=\s+(?:for|of|worth|with|and|$))/i) ||
      remainingForItem.match(/\b(?:for|to)\s+([a-z0-9][a-z0-9\s&.]{1,40}?\b(?:ltd|llp|pvt|corp|enterprises|solutions|traders|industries|motors|store|mart|shop|company|tech))\b/i);

    if (customerClause) {
      const candidate = cleanResidualName(customerClause[1]);
      if (candidate) {
        customerName = candidate;
        remainingForItem = remainingForItem.replace(customerClause[0], ' ');
      }
    }

    const baseAmount = parsedAmount && parsedAmount > 0 ? parsedAmount : 25000;
    const taxRate = parsedTax !== undefined ? parsedTax : 18;
    const taxAmount = Math.round((baseAmount * taxRate) / 100);
    const cgstAmount = Math.round(taxAmount / 2);
    const sgstAmount = taxAmount - cgstAmount;
    const grandTotal = baseAmount + taxAmount;
    const itemName = cleanResidualName(remainingForItem) || 'Enterprise Cloud & Billing Implementation';
    const resolvedCustomer = customerName || 'TechNova Solutions';

    const routeParams = new URLSearchParams({
      autoFill: 'true',
      base: String(baseAmount),
      tax: String(taxRate),
      total: String(grandTotal),
      customer: resolvedCustomer,
      item: itemName,
    });

    return {
      intent: 'CREATE_INVOICE_WITH_TAX',
      params: {
        baseAmount,
        taxRate,
        cgstAmount,
        sgstAmount,
        taxAmount,
        grandTotal,
        customerName: resolvedCustomer,
        itemName,
      },
      route: `/invoices?${routeParams.toString()}`,
      summaryText: `Prepared GST invoice draft for ${itemName}: Base INR ${baseAmount.toLocaleString('en-IN')} + ${taxRate}% GST (INR ${taxAmount.toLocaleString('en-IN')}) = Total INR ${grandTotal.toLocaleString('en-IN')}.`,
    };
  }

  // 4. Record Payment
  if (/\b(payment|paid|collect|received|settle|upi|neft|rtgs)\b/i.test(lower) && /\b(record|add|log|mark|settle|received|receive|collect)\b/i.test(lower)) {
    const { amount: parsedAmt, cleaned: afterAmt } = extractAmount(input);
    let paymentMethod = 'UPI';
    if (/\bcash\b/i.test(lower)) paymentMethod = 'CASH';
    else if (/\b(bank|neft|rtgs|imps|transfer)\b/i.test(lower)) paymentMethod = 'BANK_TRANSFER';
    else if (/\bcard|credit|debit\b/i.test(lower)) paymentMethod = 'CARD';
    else if (/\bcheque|check\b/i.test(lower)) paymentMethod = 'CHEQUE';

    const cleanedCust = afterAmt
      .replace(/\b(record|payment|paid|via|by|using|upi|cash|card|bank|transfer|neft|rtgs|cheque|received|from|for|settle|mark)\b/gi, ' ')
      .trim();
    const customerName = cleanResidualName(cleanedCust) || 'Acme Traders Ltd';
    const amount = parsedAmt && parsedAmt > 0 ? parsedAmt : 25000;

    return {
      intent: 'RECORD_PAYMENT',
      params: { amount, paymentMethod, customerName },
      route: `/payments?autoRecord=true&amount=${amount}&method=${encodeURIComponent(paymentMethod)}&customer=${encodeURIComponent(customerName)}`,
      summaryText: `Prepared payment entry of INR ${amount.toLocaleString('en-IN')} via ${paymentMethod} for ${customerName}.`,
    };
  }

  // 5. Add Customer
  if (/\b(customer|client|party|buyer)\b/i.test(lower) && /\b(add|create|new|register|save|make)\b/i.test(lower)) {
    const { phone, cleaned: afterPhone } = extractPhone(input);
    const cleaned = afterPhone.replace(/\b(add|create|new|register|save|make|customer|client|party|named|with|phone|mobile|number)\b/gi, ' ');
    const customerName = cleanResidualName(cleaned) || 'Tata Motors Ltd';
    return {
      intent: 'ADD_CUSTOMER',
      params: { customerName, phone: phone || '+91 98765 43210' },
      route: `/customers?autoCreate=true&name=${encodeURIComponent(customerName)}&phone=${encodeURIComponent(phone || '+91 98765 43210')}`,
      summaryText: `Prepared CRM customer registration for ${customerName}.`,
    };
  }

  // 6. Add Product
  if (/\b(product|catalog|inventory|sku|item|service)\b/i.test(lower) && /\b(add|create|new|register|save|make)\b/i.test(lower)) {
    const { taxRate, cleaned: afterTax } = extractTaxRate(input);
    const { amount: parsedPrice, cleaned: afterPrice } = extractAmount(afterTax);
    const name = cleanResidualName(afterPrice) || 'Enterprise Cloud Consulting Suite';
    const unitPrice = parsedPrice && parsedPrice > 0 ? parsedPrice : 25000;
    const tax = taxRate ?? 18;
    return {
      intent: 'CREATE_PRODUCT',
      params: { itemName: name, baseAmount: unitPrice, taxRate: tax, hsnCode: '998314' },
      route: `/products?autoCreate=true&name=${encodeURIComponent(name)}&price=${unitPrice}&tax=${tax}`,
      summaryText: `Prepared catalog item "${name}" at INR ${unitPrice.toLocaleString('en-IN')} + ${tax}% GST.`,
    };
  }

  // 7. Create / Simulate Order
  if (/\b(order)\b/i.test(lower) && /\b(create|simulate|new|make|place|ingest)\b/i.test(lower)) {
    return {
      intent: 'CREATE_ORDER',
      params: {},
      route: '/orders?autoSimulate=true',
      summaryText: 'Triggering inbound order ingestion in /orders.',
    };
  }

  // 8. WhatsApp reminder
  if (/\b(whatsapp|reminder)\b/i.test(lower) && /\b(send|open|trigger|dispatch|remind)\b/i.test(lower)) {
    return {
      intent: 'SEND_WHATSAPP',
      params: {},
      route: '/whatsapp?send=true',
      summaryText: 'Opening WhatsApp payment reminder sender.',
    };
  }

  // 9. Generate Report
  if (/\b(gstr|report|tax return|gst report)\b/i.test(lower) && /\b(generate|export|open|create|download)\b/i.test(lower)) {
    return {
      intent: 'GENERATE_REPORT',
      params: {},
      route: '/reports?autoGenerate=true',
      summaryText: 'Opening Reports & GSTR compliance generator.',
    };
  }

  return null;
}
