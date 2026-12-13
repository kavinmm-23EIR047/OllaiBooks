export type ParsedVoiceIntent =
  | 'CREATE_INVOICE_WITH_TAX'
  | 'GST_INVOICE'
  | 'ADD_CUSTOMER'
  | 'RECORD_PAYMENT'
  | 'CREATE_PRODUCT'
  | 'CREATE_ORDER'
  | 'RUN_AUTOMATION'
  | 'WHATSAPP'
  | 'PHONE_CALL'
  | 'GENERATE_REPORT'
  | 'UPDATE_SETTINGS'
  | 'VIEW_CUSTOMERS'
  | 'VIEW_INVOICES'
  | 'VIEW_PAYMENTS'
  | 'GENERAL';

export interface ParsedConfirmationPayload {
  type: 'INVOICE' | 'CUSTOMER' | 'PAYMENT' | 'PRODUCT';
  baseAmount?: number;
  unitPrice?: number;
  taxRate?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  taxAmount?: number;
  grandTotal?: number;
  customerName?: string;
  itemName?: string;
  name?: string;
  hsnCode?: string;
  phone?: string;
  email?: string;
  billingCity?: string;
  billingState?: string;
  amount?: number;
  paymentMethod?: string;
  notes?: string;
  missingFields?: string[];
}

export interface ParsedVoiceCommand {
  intent: ParsedVoiceIntent;
  route?: string;
  customEventName?: string;
  customEventDetail?: Record<string, any>;
  confirmation?: ParsedConfirmationPayload;
  replyParams: {
    customerName?: string;
    name?: string;
    amount?: string;
    taxRate?: string;
    grandTotal?: string;
    cmd?: string;
    hsnCode?: string;
    gstin?: string;
  };
}

const INVOICE_NOISE_WORDS = new Set([
  'can', 'you', 'could', 'would', 'please', 'kindly', 'hey', 'hi', 'hello',
  'oolaibooks', 'olaibooks', 'billpilot', 'make', 'create', 'generate', 'prepare', 'build',
  'draft', 'issue', 'raise', 'cut', 'write', 'do', 'give', 'me', 'a', 'an', 'the',
  'in', 'on', 'at', 'of', 'for', 'to', 'from', 'with', 'plus', 'and', 'or', 'by',
  'via', 'only', 'worth', 'amount', 'price', 'rate', 'cost', 'rupees', 'rupee',
  'rs', 'inr', 'invoice', 'bill', 'billing', 'gst', 'tax', 'percent', 'percentage',
  'product', 'item', 'service', 'save', 'download', 'pdf',
  // Multilingual command fillers
  'banao', 'bana', 'kardo', 'karo', 'banaye',
]);

function formatItemWord(token: string): string {
  if (!token) return '';
  if (/^[a-z]\d+[a-z0-9]*$/i.test(token)) return token.toUpperCase();
  if (/^[A-Z0-9]{2,}$/.test(token)) return token;
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

export function isAffirmativeVoiceReply(text: string): boolean {
  const lower = text.toLowerCase().trim();
  if (!lower) return false;
  return (
    /\b(yes|yeah|yep|proceed|download|confirm|sure|ok|okay|save|create it|do it)\b/.test(lower) ||
    lower.includes('ஆம்') ||
    lower.includes('சரி') ||
    lower.includes('பதிவிறக்கு') ||
    lower.includes('உறுதி') ||
    lower.includes('हाँ') ||
    lower.includes('हा') ||
    lower.includes('अवुनु') ||
    lower.includes('అవును') ||
    lower.includes('సరే') ||
    lower.includes('അതെ') ||
    lower.includes('ശരി') ||
    lower.includes('ಹೌದು') ||
    lower.includes('ಸರಿ')
  );
}

export function isNegativeVoiceReply(text: string): boolean {
  const lower = text.toLowerCase().trim();
  if (!lower) return false;
  return (
    /\b(no|nope|cancel|stop|abort|discard|don't|dont)\b/.test(lower) ||
    lower.includes('வேண்டாம்') ||
    lower.includes('இல்லை') ||
    lower.includes('नहीं') ||
    lower.includes('मत करो') ||
    lower.includes('వద్దు') ||
    lower.includes('కాదు') ||
    lower.includes('വേണ്ട') ||
    lower.includes('അല്ല') ||
    lower.includes('ಬೇಡ') ||
    lower.includes('ಇಲ್ಲ')
  );
}

function extractTaxRate(text: string): { taxRate?: number; cleaned: string } {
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
    const gstMatch = cleaned.match(/\b(?:gst|tax)\s*(?:at|of|@|:)?\s*(\d{1,2}(?:\.\d+)?)\b/i);
    if (gstMatch) {
      const val = Number(gstMatch[1]);
      if (Number.isFinite(val) && val >= 0 && val <= 40) {
        taxRate = val;
        cleaned = cleaned.replace(gstMatch[0], ' ');
      }
    }
  }
  return { taxRate, cleaned };
}

function extractAmount(text: string): { amount?: number; cleaned: string } {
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
    const num = Number(chosen[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) {
      const unit = (chosen[2] || '').toLowerCase();
      if (unit === 'k' || unit === 'thousand') amount = num * 1000;
      else if (unit === 'lakh' || unit === 'lac') amount = num * 100000;
      else amount = num;
      cleaned = cleaned.replace(chosen[0], ' ');
    }
  }
  return { amount, cleaned };
}

function cleanResidualName(raw: string): string {
  const tokens = raw
    .replace(/[₹+%=,;:|/\\]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok && !INVOICE_NOISE_WORDS.has(tok.toLowerCase()));
  if (!tokens.length) return '';
  return tokens.map(formatItemWord).join(' ');
}

function extractPhone(text: string): { phone?: string; cleaned: string } {
  const match = text.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
  if (!match) return { cleaned: text };
  return {
    phone: `+91 ${match[1].slice(0, 5)} ${match[1].slice(5)}`,
    cleaned: text.replace(match[0], ' '),
  };
}

export function parseVoiceActionCommand(rawCommand: string): ParsedVoiceCommand {
  const cmd = rawCommand.trim();
  const lower = cmd.toLowerCase();

  const hasMultilingualInvoice =
    /\b(invoice|bill|quotation)\b/i.test(lower) ||
    /இன்வாய்ஸ்|பில்|விலைப்பட்டியல்|इनवॉइस|बिल|ఇన్వాయిస్|బిల్లు|ഇൻവോയ്സ്|ബിൽ|ಇನ್‌ವಾಯ್ಸ್|ಬಿಲ್/.test(cmd);

  const hasViewVerb =
    /\b(show|open|view|preview|display|list|print)\b/i.test(lower) ||
    /காட்டு|திற|பார்க்க|दिखाओ|दिखाएं|खोलो|सूची|చూపించు|తెరువు|കാണിക്കുക|തുറക്കുക|ತೋರಿಸಿ|ತೆರೆಯಿರಿ/.test(cmd);

  const hasCreateVerb =
    /\b(make|create|generate|prepare|build|draft|issue|raise|add|new|give|record|save)\b/i.test(lower) ||
    /உருவாக்கு|தயாரி|சேர்|போடு|बनाओ|बनाएं|जोड़|तैयार|సృష్టించు|చేర్చు|తయారు|ഉണ്ടാക്കുക|ചേർക്കുക|തയ്യാറാക്കുക|ರಚಿಸಿ|ಸೇರಿಸಿ|ತಯಾರಿಸಿ/.test(cmd);

  // Analytical questions should reach /ai/assistant (real DB + NVIDIA NIM Q&A)
  const isAnalyticalQuestion =
    /\b(what is|what are|how much|how many|revenue|sales summary|overdue balance|who owes)\b/i.test(lower) &&
    !hasCreateVerb;
  if (isAnalyticalQuestion) {
    return { intent: 'GENERAL', replyParams: { cmd } };
  }

  // 1. Show GST Invoice Template
  if (hasViewVerb && (/gst|tax invoice|rule 46|template|ஜிஎஸ்டி|जीएसटी|జెఎస్‌టి|ജിഎസ്ടി|ಜಿಎಸ್‌ಟಿ/.test(lower)) && !hasCreateVerb) {
    return {
      intent: 'GST_INVOICE',
      route: '/invoices?viewGst=true',
      customEventName: 'billpilot:view-gst-invoice',
      replyParams: { cmd },
    };
  }

  // 2. Visual Automation / Workflow Rules
  if (
    (/\b(workflow|automation|automations|automate|auto-?follow|synthesize)\b/i.test(lower) &&
      (hasCreateVerb || hasViewVerb || /\bwhen\b/i.test(lower))) ||
    /\bwhen (an? )?(order|invoice|payment|call)\b/i.test(lower)
  ) {
    return {
      intent: 'RUN_AUTOMATION',
      route: `/automations?synthesize=true&prompt=${encodeURIComponent(cmd)}`,
      customEventName: 'billpilot:create-workflow',
      customEventDetail: { prompt: cmd },
      replyParams: { cmd },
    };
  }

  // 3. Create GST Invoice (including "can you make a invoice 25,000rs samsung s12 pro and 18% gst")
  const hasExplicitAmount = extractAmount(extractTaxRate(cmd).cleaned).amount !== undefined;
  if (
    (hasMultilingualInvoice && (hasCreateVerb || hasExplicitAmount)) ||
    (/\b\d{1,2}\s*%\s*gst\b/i.test(lower) && hasCreateVerb && !/\bproduct\b/i.test(lower))
  ) {
    const { taxRate: parsedTax, cleaned: afterTax } = extractTaxRate(cmd);
    const { amount: parsedAmount, cleaned: afterAmount } = extractAmount(afterTax);

    let explicitCustomer: string | undefined;
    let remainingForItem = afterAmount;

    const customerClause =
      remainingForItem.match(
        /\b(?:customer|client|party)\s+(?:named\s+)?([a-z0-9][a-z0-9\s&.]{1,45}?)(?=\s+(?:for|of|worth|with|and|$))/i,
      ) ||
      remainingForItem.match(
        /\b(?:for|to)\s+([a-z0-9][a-z0-9\s&.]{1,40}?\b(?:ltd|llp|pvt|corp|enterprises|solutions|traders|industries|motors|logistics|store|mart|shop|company|tech))\b/i,
      ) ||
      remainingForItem.match(/^([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:க்காக|के लिए|కోసం|യ്ക്കായി|ಗಾಗಿ)\b/);

    if (customerClause) {
      const cleanedCust = cleanResidualName(customerClause[1]);
      if (cleanedCust) {
        explicitCustomer = cleanedCust;
        remainingForItem = remainingForItem.replace(customerClause[0], ' ');
      }
    }

    const baseAmount = parsedAmount && parsedAmount > 0 ? parsedAmount : 25000;
    const taxRate = parsedTax !== undefined ? parsedTax : 18;
    const taxAmount = Math.round((baseAmount * taxRate) / 100);
    const cgstAmount = Math.round(taxAmount / 2);
    const sgstAmount = taxAmount - cgstAmount;
    const grandTotal = baseAmount + taxAmount;
    const extractedItem = cleanResidualName(remainingForItem);
    const itemName = extractedItem || 'Enterprise Cloud & Billing Implementation';
    const customerName = explicitCustomer || 'TechNova Solutions';

    const missingFields: string[] = [];
    if (!explicitCustomer) missingFields.push(`Customer (${customerName})`);
    if (!parsedAmount) missingFields.push(`Base Amount (₹${baseAmount.toLocaleString('en-IN')})`);
    if (parsedTax === undefined) missingFields.push(`GST (${taxRate}%)`);
    if (!extractedItem) missingFields.push('Line Item Description');

    const params = new URLSearchParams({
      autoFill: 'true',
      base: String(baseAmount),
      tax: String(taxRate),
      total: String(grandTotal),
      customer: customerName,
      item: itemName,
    });

    const confirmation: ParsedConfirmationPayload = {
      type: 'INVOICE',
      baseAmount,
      unitPrice: baseAmount,
      taxRate,
      cgstAmount,
      sgstAmount,
      taxAmount,
      grandTotal,
      customerName,
      itemName,
      missingFields,
    };

    return {
      intent: 'CREATE_INVOICE_WITH_TAX',
      route: `/invoices?${params.toString()}`,
      customEventName: 'billpilot:auto-fill-invoice',
      customEventDetail: confirmation,
      confirmation,
      replyParams: {
        amount: String(baseAmount),
        taxRate: String(taxRate),
        grandTotal: String(grandTotal),
        customerName,
        name: itemName,
        cmd,
      },
    };
  }

  // 4. Record Payment
  if (
    (/\b(payment|paid|collect|received|settle|upi|neft|rtgs)\b/i.test(lower) || /கட்டணம்|भुगतान|చెల్లింపు|പേയ്‌മെന്റ്|ಪಾವತಿ/.test(cmd)) &&
    hasCreateVerb
  ) {
    const { amount: parsedAmt, cleaned: afterAmt } = extractAmount(cmd);
    let paymentMethod = 'UPI';
    if (/\bcash\b/i.test(lower)) paymentMethod = 'CASH';
    else if (/\b(bank|neft|rtgs|imps|transfer)\b/i.test(lower)) paymentMethod = 'BANK_TRANSFER';
    else if (/\bcard|credit|debit\b/i.test(lower)) paymentMethod = 'CARD';
    else if (/\bcheque|check\b/i.test(lower)) paymentMethod = 'CHEQUE';

    const cust =
      cleanResidualName(
        afterAmt.replace(/\b(record|payment|paid|via|by|using|upi|cash|card|bank|transfer|neft|rtgs|cheque|received|from|for|settle|mark)\b/gi, ' '),
      ) || 'Acme Traders Ltd';
    const amount = parsedAmt && parsedAmt > 0 ? parsedAmt : 25000;

    const confirmation: ParsedConfirmationPayload = {
      type: 'PAYMENT',
      amount,
      baseAmount: amount,
      paymentMethod,
      customerName: cust,
      notes: 'Recorded via OolaiBooks AI Voice Agent',
      missingFields: parsedAmt ? [] : ['Payment Amount (₹25,000)'],
    };

    return {
      intent: 'RECORD_PAYMENT',
      route: `/payments?autoRecord=true&amount=${amount}&method=${encodeURIComponent(paymentMethod)}&customer=${encodeURIComponent(cust)}`,
      customEventName: 'billpilot:record-payment',
      customEventDetail: confirmation,
      confirmation,
      replyParams: { amount: String(amount), customerName: cust, cmd },
    };
  }

  // 5. Add Customer
  if (
    (/\b(customer|client|party|buyer)\b/i.test(lower) || /வாடிக்கையாளர்|ग्राहक|కస్టమర్|ഉപഭോക്താവ്|ಗ್ರಾಹಕ/.test(cmd)) &&
    hasCreateVerb
  ) {
    const { phone, cleaned: afterPhone } = extractPhone(cmd);
    const cleaned = afterPhone.replace(/\b(add|create|new|register|save|make|customer|client|party|named|with|phone|mobile|number)\b/gi, ' ');
    const customerName = cleanResidualName(cleaned) || 'Tata Motors Ltd';
    const resolvedPhone = phone || '+91 98765 43210';

    const confirmation: ParsedConfirmationPayload = {
      type: 'CUSTOMER',
      customerName,
      phone: resolvedPhone,
      email: `billing@${customerName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'client'}.com`,
      billingCity: 'Bengaluru',
      billingState: 'Karnataka',
      missingFields: phone ? [] : [`Phone (${resolvedPhone})`],
    };

    return {
      intent: 'ADD_CUSTOMER',
      route: `/customers?autoCreate=true&name=${encodeURIComponent(customerName)}&phone=${encodeURIComponent(resolvedPhone)}`,
      customEventName: 'billpilot:create-customer',
      customEventDetail: confirmation,
      confirmation,
      replyParams: { customerName, name: customerName, cmd },
    };
  }

  // 6. Create Product / Service
  if (
    (/\b(product|catalog|inventory|sku|item|service)\b/i.test(lower) || /தயாரிப்பு|उत्पाद|ఉత్పత్తి|ഉൽപ്പന്നം|ಉತ್ಪನ್ನ/.test(cmd)) &&
    hasCreateVerb
  ) {
    const { taxRate: parsedTax, cleaned: afterTax } = extractTaxRate(cmd);
    const { amount: parsedPrice, cleaned: afterPrice } = extractAmount(afterTax);
    const name = cleanResidualName(afterPrice) || 'Enterprise Cloud Consulting Suite';
    const unitPrice = parsedPrice && parsedPrice > 0 ? parsedPrice : 25000;
    const taxRate = parsedTax ?? 18;
    const hsnCode = '998314';

    const confirmation: ParsedConfirmationPayload = {
      type: 'PRODUCT',
      name,
      itemName: name,
      unitPrice,
      baseAmount: unitPrice,
      taxRate,
      hsnCode,
      missingFields: parsedPrice ? [] : [`Unit Price (₹${unitPrice.toLocaleString('en-IN')})`],
    };

    return {
      intent: 'CREATE_PRODUCT',
      route: `/products?autoCreate=true&name=${encodeURIComponent(name)}&price=${unitPrice}&tax=${taxRate}&hsn=${hsnCode}`,
      customEventName: 'billpilot:create-product',
      customEventDetail: confirmation,
      confirmation,
      replyParams: { name, amount: String(unitPrice), taxRate: String(taxRate), hsnCode, cmd },
    };
  }

  // 7. Create / Simulate Order
  if (/\b(order|ஆர்டர்|ऑर्डर|ఆర్డర్|ഓർഡർ|ಆದೇಶ)\b/i.test(lower) && (hasCreateVerb || /\bsimulate\b/i.test(lower))) {
    return {
      intent: 'CREATE_ORDER',
      route: '/orders?autoSimulate=true',
      customEventName: 'billpilot:simulate-order',
      replyParams: { cmd },
    };
  }

  // 8. Phone Call / Voice Agent
  if (
    (/\b(call|phone|ring|remind customer|voice call)\b/i.test(lower) || /அழை|कॉल|కాల్|കോൾ|ಕರೆ/.test(cmd)) &&
    !/\b(view|show)\b/i.test(lower)
  ) {
    return {
      intent: 'PHONE_CALL',
      route: '/voice-agent',
      replyParams: { cmd },
    };
  }

  // 9. WhatsApp Reminder
  if (/\b(whatsapp|வாட்ஸ்அப்|व्हाट्सएप|వాట్సాప్|വാട്ട്‌സ്ആപ്പ്|ವಾಟ್ಸಾಪ್)\b/i.test(lower)) {
    return {
      intent: 'WHATSAPP',
      route: '/whatsapp?send=true',
      customEventName: 'billpilot:send-whatsapp',
      replyParams: { cmd },
    };
  }

  // 10. Generate Report
  if (/\b(gstr|report|tax return|gst report|அறிக்கை|रिपोर्ट|నివేదిక|റിപ്പോർട്ട്|ವರದಿ)\b/i.test(lower)) {
    return {
      intent: 'GENERATE_REPORT',
      route: '/reports',
      customEventName: 'billpilot:generate-report',
      replyParams: { cmd },
    };
  }

  // 11. Settings / GSTIN update
  if (/\b(gstin|settings|business profile)\b/i.test(lower)) {
    const gstinMatch = cmd.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/i);
    return {
      intent: 'UPDATE_SETTINGS',
      route: '/settings',
      customEventName: 'billpilot:update-settings',
      customEventDetail: gstinMatch ? { gstin: gstinMatch[0].toUpperCase() } : {},
      replyParams: { gstin: gstinMatch?.[0]?.toUpperCase(), cmd },
    };
  }

  // 12. View Customers / Invoices / Payments directories
  if (/\b(customer|customers|clients|வாடிக்கையாளர்|ग्राहक|కస్టమర్|ഉപഭോക്താവ്|ಗ್ರಾಹಕ)\b/i.test(lower) && hasViewVerb) {
    return {
      intent: 'VIEW_CUSTOMERS',
      route: '/customers?view=true',
      customEventName: 'billpilot:view-customers',
      replyParams: { cmd },
    };
  }
  if (hasMultilingualInvoice && hasViewVerb) {
    return {
      intent: 'VIEW_INVOICES',
      route: '/invoices?view=true',
      customEventName: 'billpilot:view-invoices',
      replyParams: { cmd },
    };
  }
  if (/\b(payment|payments|ledger|collections|கட்டணம்|भुगतान|చెల్లింపు|പേയ്‌മെന്റ്|ಪಾವತಿ)\b/i.test(lower) && hasViewVerb) {
    return {
      intent: 'VIEW_PAYMENTS',
      route: '/payments?view=true',
      customEventName: 'billpilot:view-payments',
      replyParams: { cmd },
    };
  }

  return { intent: 'GENERAL', replyParams: { cmd } };
}
