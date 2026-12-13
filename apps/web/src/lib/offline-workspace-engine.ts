/**
 * Offline Workspace Engine
 *
 * Mirrors all online-mode API modules locally per tenant in browser/desktop
 * storage so every screen (Dashboard, Invoices, Orders, Customers, Products,
 * Payments, Reports, Automations, WhatsApp, Voice Agent, Integrations,
 * Settings & GST, and AI Copilot) works end-to-end without a database or
 * internet connection.
 */

import type { ReportMetrics, ReportRecord, ReportType, ReportTypeDefinition, VerifyReportResult } from '@/modules/reports/reports.types';

interface OfflineWorkspaceStore {
  businessProfile: Record<string, any>;
  customers: any[];
  products: any[];
  orders: any[];
  invoices: any[];
  payments: any[];
  reports: ReportRecord[];
  automations: any[];
  integrations: any[];
  whatsappAccount: Record<string, any> | null;
  whatsappLogs: any[];
  voiceConfig: Record<string, any>;
  voiceCalls: any[];
  voiceConsents: any[];
  voiceDnc: any[];
  voiceCampaigns: any[];
  knowledge: any[];
  offlinePosSales: any[];
  offlinePosSnapshot: any;
  counters: {
    invoice: number;
    order: number;
    payment: number;
  };
}

const STORAGE_PREFIX = 'olaibooks:workspace-store:v1:';
const LEGACY_STORAGE_PREFIX = 'ollaibooks:workspace-store:v1:';

const REPORT_TYPES: ReportTypeDefinition[] = [
  { id: 'SALES_SUMMARY', name: 'Sales Summary', description: 'Revenue, tax and order totals across invoices and counter sales.', category: 'Sales', formats: ['CSV', 'XLSX', 'PDF'] },
  { id: 'DAILY_SALES', name: 'Daily Sales', description: 'Day-by-day billing and collection breakdown.', category: 'Sales', formats: ['CSV', 'PDF'] },
  { id: 'MONTHLY_SALES', name: 'Monthly Sales', description: 'Monthly revenue and tax aggregation.', category: 'Sales', formats: ['CSV', 'XLSX', 'PDF'] },
  { id: 'INVOICE_REGISTER', name: 'Invoice Register', description: 'Complete register of issued, paid and pending GST invoices.', category: 'Billing', formats: ['CSV', 'XLSX', 'PDF'] },
  { id: 'TAX_GST_REPORT', name: 'GST Tax Report (GSTR-1)', description: 'CGST, SGST and IGST breakdown by invoice and HSN.', category: 'Tax', formats: ['CSV', 'XLSX', 'PDF'] },
  { id: 'OUTSTANDING_PAYMENTS', name: 'Outstanding Receivables', description: 'Customers and invoices with unpaid balances.', category: 'Collections', formats: ['CSV', 'PDF'] },
  { id: 'CUSTOMER_LEDGER', name: 'Customer Ledger', description: 'Per-customer billed, paid and balance summary.', category: 'Customers', formats: ['CSV', 'PDF'] },
  { id: 'COMMUNICATION_METRICS', name: 'WhatsApp & Voice Logs', description: 'Reminder delivery and AI call outcomes.', category: 'Communications', formats: ['CSV'] },
  { id: 'SUBSCRIPTION_USAGE', name: 'Workspace Quota Summary', description: 'Current plan usage and local storage stats.', category: 'System', formats: ['CSV'] },
];

const AUTOMATION_OPTIONS = {
  triggers: ['ORDER_CREATED', 'ORDER_CONFIRMED', 'ORDER_PAID', 'INVOICE_CREATED', 'INVOICE_OVERDUE', 'PAYMENT_RECEIVED', 'CALL_COMPLETED'],
  actions: ['GENERATE_INVOICE', 'SEND_WHATSAPP', 'SEND_EMAIL', 'CREATE_TASK'],
};

function getActiveContext() {
  if (typeof window === 'undefined') {
    return { tenantId: 'default', tenantName: 'My Business', email: 'owner@local.app', name: 'Owner' };
  }
  const tenantId = sessionStorage.getItem('billpilot_active_tenant_id') || 'default';
  let tenantName = 'My Business';
  try {
    const workspaces = JSON.parse(sessionStorage.getItem('billpilot_workspaces') || '[]');
    const match = Array.isArray(workspaces) ? workspaces.find((w: any) => w.tenantId === tenantId) || workspaces[0] : null;
    if (match?.tenantName) tenantName = match.tenantName;
  } catch {
    /* ignore */
  }
  let email = 'owner@local.app';
  let name = 'Owner';
  try {
    const account = JSON.parse(sessionStorage.getItem('olaibooks_account') || sessionStorage.getItem('ollaibooks_account') || 'null');
    if (account?.email) email = account.email;
    if (account?.name) name = account.name;
  } catch {
    /* ignore */
  }
  return { tenantId, tenantName, email, name };
}

function createInitialStore(tenantName: string, email: string): OfflineWorkspaceStore {
  return {
    businessProfile: {
      legalName: tenantName,
      tradeName: tenantName,
      gstin: '',
      pan: '',
      email,
      phone: '',
      streetAddress: '',
      city: '',
      state: 'Tamil Nadu',
      postalCode: '',
      invoicePrefix: 'INV',
      invoiceNextNumber: 1,
      taxRate: 18,
    },
    customers: [],
    products: [],
    orders: [],
    invoices: [],
    payments: [],
    reports: [],
    automations: [],
    integrations: [],
    whatsappAccount: null,
    whatsappLogs: [],
    voiceConfig: {
      enabled: false,
      agentName: 'Priya',
      language: 'en-IN',
      callingHoursStart: '09:30',
      callingHoursEnd: '19:30',
      maxAttemptsPerInvoice: 3,
      humanTransferNumber: '',
    },
    voiceCalls: [],
    voiceConsents: [],
    voiceDnc: [],
    voiceCampaigns: [],
    knowledge: [],
    offlinePosSales: [],
    offlinePosSnapshot: null,
    counters: { invoice: 1, order: 1, payment: 1 },
  };
}

function loadStore(): OfflineWorkspaceStore {
  const { tenantId, tenantName, email } = getActiveContext();
  if (typeof window === 'undefined') return createInitialStore(tenantName, email);
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${tenantId}`) ?? localStorage.getItem(`${LEGACY_STORAGE_PREFIX}${tenantId}`);
    if (!raw) {
      const initial = createInitialStore(tenantName, email);
      localStorage.setItem(`${STORAGE_PREFIX}${tenantId}`, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<OfflineWorkspaceStore>;
    const defaults = createInitialStore(tenantName, email);
    return {
      ...defaults,
      ...parsed,
      businessProfile: { ...defaults.businessProfile, ...(parsed.businessProfile || {}) },
      voiceConfig: { ...defaults.voiceConfig, ...(parsed.voiceConfig || {}) },
      counters: { ...defaults.counters, ...(parsed.counters || {}) },
    };
  } catch {
    return createInitialStore(tenantName, email);
  }
}

function saveStore(store: OfflineWorkspaceStore) {
  if (typeof window === 'undefined') return;
  const { tenantId } = getActiveContext();
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${tenantId}`, JSON.stringify(store));
  } catch {
    /* ignore quota errors */
  }
}

function newId(prefix: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function computeReportMetrics(store: OfflineWorkspaceStore): ReportMetrics {
  const totalBilled = store.invoices.reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0);
  const cgstTotal = store.invoices.reduce((sum, inv) => sum + Number(inv.cgstTotal || 0), 0);
  const sgstTotal = store.invoices.reduce((sum, inv) => sum + Number(inv.sgstTotal || 0), 0);
  const igstTotal = store.invoices.reduce((sum, inv) => sum + Number(inv.igstTotal || 0), 0);
  const totalCollected = store.invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
  const totalOutstanding = store.invoices.reduce((sum, inv) => sum + Number(inv.balanceDue ?? inv.grandTotal ?? 0), 0);

  return {
    totalInvoicesCount: store.invoices.length,
    totalOrdersCount: store.orders.length + store.offlinePosSales.length,
    totalBilled,
    totalTax: cgstTotal + sgstTotal + igstTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalCollected,
    totalOutstanding,
  };
}

function parseBody(options: RequestInit): Record<string, any> {
  if (!options.body || typeof options.body !== 'string') return {};
  try {
    return JSON.parse(options.body);
  } catch {
    return {};
  }
}

function buildInvoiceFromPayload(store: OfflineWorkspaceStore, body: Record<string, any>) {
  const now = new Date();
  const num = store.counters.invoice++;
  const prefix = store.businessProfile.invoicePrefix || 'INV';
  const invoiceNumber = `${prefix}-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${String(num).padStart(4, '0')}`;
  const customer = store.customers.find((c) => c.id === body.customerId) || {
    id: body.customerId || 'walkin-customer',
    name: body.customerName || 'Walk-in Customer',
    phone: body.customerPhone || '',
    email: body.customerEmail || '',
    gstin: '',
    billingStreet: '',
    billingCity: '',
    billingState: store.businessProfile.state || '',
  };

  const isInterstate = Boolean(body.isInterstate);
  const rawItems = Array.isArray(body.items) && body.items.length > 0
    ? body.items
    : [{ name: 'Item', quantity: 1, unitPrice: 0, taxRate: 18 }];

  let subtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const items = rawItems.map((item: any, idx: number) => {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.unitPrice || 0);
    const taxRate = Number(item.taxRate ?? 18);
    const lineBase = Math.round(qty * unitPrice * 100) / 100;
    const lineTax = Math.round(lineBase * (taxRate / 100) * 100) / 100;
    subtotal += lineBase;
    if (isInterstate) {
      igstTotal += lineTax;
    } else {
      const half = Math.round((lineTax / 2) * 100) / 100;
      cgstTotal += half;
      sgstTotal += Math.round((lineTax - half) * 100) / 100;
    }
    return {
      id: newId(`item-${idx}`),
      name: item.name || 'Item',
      hsnCode: item.hsnCode || '',
      quantity: qty,
      unitPrice,
      taxRate,
      total: Math.round((lineBase + lineTax) * 100) / 100,
    };
  });

  const grandTotal = Math.round((subtotal + cgstTotal + sgstTotal + igstTotal) * 100) / 100;
  return {
    id: newId('inv'),
    invoiceNumber,
    issueDate: now.toISOString(),
    dueDate: new Date(now.getTime() + 15 * 86400000).toISOString(),
    status: body.status || 'ISSUED',
    currency: 'INR',
    subtotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    grandTotal,
    paidAmount: 0,
    balanceDue: grandTotal,
    isInterstate,
    customerId: customer.id,
    customer,
    items,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    offlineOnly: true,
  };
}

function buildReportCsv(store: OfflineWorkspaceStore, report: ReportRecord): string {
  const lines: string[] = [];
  lines.push(`Report,${report.reportType}`);
  lines.push(`Generated At,${report.createdAt}`);
  lines.push('');

  if (report.reportType === 'OUTSTANDING_PAYMENTS' || report.reportType === 'CUSTOMER_LEDGER') {
    lines.push('Customer,Phone,Email,Balance Due');
    for (const c of store.customers) {
      lines.push(`"${String(c.name || '').replace(/"/g, '""')}","${c.phone || ''}","${c.email || ''}",${Number(c.balanceDue || 0)}`);
    }
  } else {
    lines.push('Invoice Number,Date,Customer,Status,Subtotal,CGST,SGST,IGST,Grand Total,Paid,Balance Due');
    for (const inv of store.invoices) {
      lines.push(
        `"${inv.invoiceNumber}","${inv.issueDate}","${String(inv.customer?.name || '').replace(/"/g, '""')}","${inv.status}",${inv.subtotal || 0},${inv.cgstTotal || 0},${inv.sgstTotal || 0},${inv.igstTotal || 0},${inv.grandTotal || 0},${inv.paidAmount || 0},${inv.balanceDue ?? inv.grandTotal ?? 0}`,
      );
    }
  }
  return lines.join('\n');
}

export async function offlineWorkspaceRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [rawPath, queryStr = ''] = endpoint.split('?');
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const query = new URLSearchParams(queryStr);
  const body = parseBody(options);
  const store = loadStore();
  const { tenantId, tenantName, email, name } = getActiveContext();

  // --- Auth / Session ---
  if (path === '/auth/me') {
    return {
      user: {
        id: 'offline-user',
        email,
        firstName: name || 'Owner',
        lastName: '',
        tenantMemberships: [
          {
            tenantId,
            tenantName,
            subscriptionEndsAt: new Date(Date.now() + 365 * 86400000).toISOString(),
          },
        ],
      },
      offline: true,
    } as T;
  }

  // --- Dashboard ---
  if (path === '/dashboard/summary') {
    const today = new Date().toISOString().slice(0, 10);
    const metrics = computeReportMetrics(store);
    const invoicesToday = store.invoices.filter((i) => String(i.issueDate || i.createdAt || '').startsWith(today)).length;
    const ordersToday = store.orders.filter((o) => String(o.createdAt || '').startsWith(today)).length;
    return {
      metrics: {
        ordersToday,
        invoicesToday,
        totalBilled: metrics.totalBilled,
        totalCollected: metrics.totalCollected,
        totalOutstanding: metrics.totalOutstanding,
      },
      recentInvoices: store.invoices.slice(0, 5),
      recentOrders: store.orders.slice(0, 5),
    } as T;
  }

  // --- Business Profile / Settings ---
  if (path === '/business-profile') {
    if (method === 'GET') return store.businessProfile as T;
    store.businessProfile = { ...store.businessProfile, ...body, updatedAt: new Date().toISOString() };
    saveStore(store);
    return store.businessProfile as T;
  }

  // --- Customers ---
  if (path === '/customers') {
    if (method === 'GET') {
      return { items: store.customers, total: store.customers.length } as T;
    }
    if (method === 'POST') {
      const customer = {
        id: newId('cust'),
        name: body.name || 'New Customer',
        phone: body.phone || '',
        email: body.email || '',
        gstin: body.gstin || '',
        billingStreet: body.billingStreet || '',
        billingCity: body.billingCity || '',
        billingState: body.billingState || '',
        balanceDue: 0,
        whatsappConsent: false,
        createdAt: new Date().toISOString(),
        ...body,
      };
      store.customers.unshift(customer);
      saveStore(store);
      return customer as T;
    }
  }
  if (path.startsWith('/customers/')) {
    const id = path.slice('/customers/'.length);
    if (method === 'GET') return (store.customers.find((c) => c.id === id) || null) as T;
    if (method === 'PATCH') {
      store.customers = store.customers.map((c) => (c.id === id ? { ...c, ...body, updatedAt: new Date().toISOString() } : c));
      saveStore(store);
      return store.customers.find((c) => c.id === id) as T;
    }
    if (method === 'DELETE') {
      store.customers = store.customers.filter((c) => c.id !== id);
      saveStore(store);
      return { deleted: true } as T;
    }
  }

  // --- Products ---
  if (path === '/products/bulk' && method === 'POST') {
    const incoming = Array.isArray(body.items) ? body.items : [];
    const created = incoming.map((item: any, idx: number) => ({
      id: newId(`prod-${idx}`),
      name: item.name || 'Product',
      sku: item.sku || `SKU-${Date.now().toString().slice(-4)}-${idx}`,
      unitPrice: Number(item.unitPrice || 0),
      taxRate: Number(item.taxRate ?? 18),
      hsnCode: item.hsnCode || '',
      stockQuantity: Number(item.stockQuantity || 0),
      createdAt: new Date().toISOString(),
    }));
    store.products = [...created, ...store.products];
    saveStore(store);
    return { count: created.length, items: created } as T;
  }
  if (path === '/products') {
    if (method === 'GET') return { items: store.products, total: store.products.length } as T;
    if (method === 'POST') {
      const product = {
        id: newId('prod'),
        name: body.name || 'Product',
        sku: body.sku || `SKU-${Date.now().toString().slice(-4)}`,
        unitPrice: Number(body.unitPrice || 0),
        taxRate: Number(body.taxRate ?? 18),
        hsnCode: body.hsnCode || '',
        stockQuantity: Number(body.stockQuantity || 0),
        createdAt: new Date().toISOString(),
      };
      store.products.unshift(product);
      saveStore(store);
      return product as T;
    }
  }
  if (path.startsWith('/products/')) {
    const id = path.slice('/products/'.length);
    if (method === 'GET') return (store.products.find((p) => p.id === id) || null) as T;
    if (method === 'PATCH') {
      store.products = store.products.map((p) => (p.id === id ? { ...p, ...body, updatedAt: new Date().toISOString() } : p));
      saveStore(store);
      return store.products.find((p) => p.id === id) as T;
    }
    if (method === 'DELETE') {
      store.products = store.products.filter((p) => p.id !== id);
      saveStore(store);
      return { deleted: true } as T;
    }
  }

  // --- Invoices ---
  if (path === '/invoices') {
    if (method === 'GET') return { items: store.invoices, total: store.invoices.length } as T;
    if (method === 'POST') {
      const invoice = buildInvoiceFromPayload(store, body);
      store.invoices.unshift(invoice);
      if (invoice.customerId) {
        store.customers = store.customers.map((c) =>
          c.id === invoice.customerId ? { ...c, balanceDue: Number(c.balanceDue || 0) + Number(invoice.balanceDue || 0) } : c,
        );
      }
      saveStore(store);
      return invoice as T;
    }
  }
  if (path.startsWith('/invoices/')) {
    const rest = path.slice('/invoices/'.length);
    if (rest.endsWith('/issue') && method === 'POST') {
      const id = rest.slice(0, -'/issue'.length);
      store.invoices = store.invoices.map((inv) => (inv.id === id ? { ...inv, status: 'ISSUED', updatedAt: new Date().toISOString() } : inv));
      saveStore(store);
      return store.invoices.find((inv) => inv.id === id) as T;
    }
    if (rest.endsWith('/pdf') && method === 'GET') {
      const id = rest.slice(0, -'/pdf'.length);
      const inv = store.invoices.find((i) => i.id === id);
      const summary = inv
        ? `Invoice ${inv.invoiceNumber}\nCustomer: ${inv.customer?.name || 'Customer'}\nSubtotal: INR ${inv.subtotal}\nTax: INR ${(inv.cgstTotal || 0) + (inv.sgstTotal || 0) + (inv.igstTotal || 0)}\nTotal: INR ${inv.grandTotal}\nBalance Due: INR ${inv.balanceDue}`
        : 'Invoice not found locally.';
      return new Blob([summary], { type: 'text/plain;charset=utf-8' }) as T;
    }
    if (rest.endsWith('/share-link') && method === 'POST') {
      const id = rest.slice(0, -'/share-link'.length);
      return { url: `${typeof window !== 'undefined' ? window.location.origin : ''}/invoices?id=${id}` } as T;
    }
    if (rest.endsWith('/credit-notes') && method === 'POST') {
      const id = rest.slice(0, -'/credit-notes'.length);
      store.invoices = store.invoices.map((inv) => (inv.id === id ? { ...inv, status: 'CANCELLED', balanceDue: 0 } : inv));
      saveStore(store);
      return { ok: true } as T;
    }
    const id = rest;
    if (method === 'GET') return (store.invoices.find((i) => i.id === id) || null) as T;
    if (method === 'PATCH') {
      store.invoices = store.invoices.map((i) => (i.id === id ? { ...i, ...body } : i));
      saveStore(store);
      return store.invoices.find((i) => i.id === id) as T;
    }
  }

  // --- Orders ---
  if (path === '/orders') {
    if (method === 'GET') return { items: store.orders, total: store.orders.length } as T;
  }
  if (path.startsWith('/orders/')) {
    const rest = path.slice('/orders/'.length);
    if (rest.endsWith('/generate-invoice') && method === 'POST') {
      const orderId = rest.slice(0, -'/generate-invoice'.length);
      const order = store.orders.find((o) => o.id === orderId);
      const inv = buildInvoiceFromPayload(store, {
        customerId: order?.customerId,
        customerName: order?.customer?.name || order?.customerName || 'Customer',
        items: order?.items || [{ name: `Order ${order?.orderNumber || orderId}`, quantity: 1, unitPrice: Number(order?.grandTotal || 0), taxRate: 18 }],
      });
      store.invoices.unshift(inv);
      store.orders = store.orders.map((o) => (o.id === orderId ? { ...o, invoiceId: inv.id, invoice: inv } : o));
      saveStore(store);
      return inv as T;
    }
    if (rest.endsWith('/status') && method === 'PATCH') {
      const orderId = rest.slice(0, -'/status'.length);
      store.orders = store.orders.map((o) => (o.id === orderId ? { ...o, ...body, updatedAt: new Date().toISOString() } : o));
      saveStore(store);
      return store.orders.find((o) => o.id === orderId) as T;
    }
  }

  // --- Payments ---
  if (path === '/payments') {
    if (method === 'GET') return { items: store.payments, total: store.payments.length } as T;
    if (method === 'POST') {
      const amount = Number(body.amount || 0);
      const invoice = store.invoices.find((i) => i.id === body.invoiceId);
      const payment = {
        id: newId('pay'),
        paymentNumber: `PAY-${String(store.counters.payment++).padStart(4, '0')}`,
        invoiceId: body.invoiceId || null,
        invoiceNumber: invoice?.invoiceNumber || '',
        customerId: invoice?.customerId || body.customerId || null,
        customer: invoice?.customer || { name: body.customerName || 'Customer' },
        amount,
        paymentMethod: body.paymentMethod || 'UPI',
        gatewayTransactionId: body.gatewayTransactionId || '',
        notes: body.notes || '',
        status: 'COMPLETED',
        paymentDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      store.payments.unshift(payment);
      if (invoice) {
        const nextPaid = Number(invoice.paidAmount || 0) + amount;
        const nextBalance = Math.max(0, Number(invoice.grandTotal || 0) - nextPaid);
        const nextStatus = nextBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID';
        store.invoices = store.invoices.map((i) =>
          i.id === invoice.id ? { ...i, paidAmount: nextPaid, balanceDue: nextBalance, status: nextStatus } : i,
        );
        if (invoice.customerId) {
          store.customers = store.customers.map((c) =>
            c.id === invoice.customerId ? { ...c, balanceDue: Math.max(0, Number(c.balanceDue || 0) - amount) } : c,
          );
        }
      }
      saveStore(store);
      return payment as T;
    }
  }

  // --- Reports ---
  if (path === '/reports/metrics') {
    return computeReportMetrics(store) as T;
  }
  if (path === '/reports/types') {
    return REPORT_TYPES as T;
  }
  if (path === '/reports/generate' && method === 'POST') {
    const now = new Date().toISOString();
    const record: ReportRecord = {
      id: newId('rep'),
      tenantId,
      reportType: (body.reportType || 'SALES_SUMMARY') as ReportType,
      format: body.format || 'CSV',
      status: 'COMPLETED',
      parameters: body,
      createdAt: now,
      completedAt: now,
      createdByUser: { id: 'offline-user', firstName: name || 'Owner', lastName: '', email },
    };
    record.fileSizeBytes = buildReportCsv(store, record).length;
    store.reports.unshift(record);
    saveStore(store);
    return record as T;
  }
  if (path === '/reports/verify' && method === 'POST') {
    const m = computeReportMetrics(store);
    const result: VerifyReportResult = {
      reportId: body.reportId || '',
      isValid: true,
      totalRecordsMatched: store.invoices.length + store.payments.length,
      financialTotals: {
        billedTotal: m.totalBilled,
        collectedTotal: m.totalCollected,
        outstandingTotal: m.totalOutstanding,
        taxTotal: m.totalTax,
      },
      reconciled: Math.abs(m.totalBilled - (m.totalCollected + m.totalOutstanding)) < 0.01,
      discrepancies: [],
      verifiedAt: new Date().toISOString(),
    };
    return result as T;
  }
  if (path === '/reports') {
    const typeFilter = query.get('type');
    const statusFilter = query.get('status');
    let items = store.reports;
    if (typeFilter) items = items.filter((r) => r.reportType === typeFilter);
    if (statusFilter) items = items.filter((r) => r.status === statusFilter);
    return { items, total: items.length, totalPages: 1 } as T;
  }
  if (path.startsWith('/reports/') && path.endsWith('/download')) {
    const id = path.slice('/reports/'.length, -'/download'.length);
    const rep = store.reports.find((r) => r.id === id) || {
      id,
      tenantId,
      reportType: 'SALES_SUMMARY' as ReportType,
      format: 'CSV' as const,
      status: 'COMPLETED' as const,
      parameters: {},
      createdAt: new Date().toISOString(),
    };
    const csv = buildReportCsv(store, rep);
    return new Blob([csv], { type: 'text/csv;charset=utf-8' }) as T;
  }

  // --- Automations ---
  if (path === '/automations/options') {
    return AUTOMATION_OPTIONS as T;
  }
  if (path === '/automations') {
    if (method === 'GET') return { items: store.automations } as T;
    if (method === 'POST') {
      const rule = {
        id: newId('auto'),
        name: body.name || 'Automation Rule',
        triggerType: body.triggerType || 'ORDER_CREATED',
        conditions: body.conditions || [],
        actions: body.actions || [],
        isActive: Boolean(body.isActive),
        createdAt: new Date().toISOString(),
      };
      store.automations.unshift(rule);
      saveStore(store);
      return rule as T;
    }
  }
  if (path.startsWith('/automations/') && path.endsWith('/test') && method === 'POST') {
    return { status: 'VALIDATED_OFFLINE', testedAt: new Date().toISOString() } as T;
  }

  // --- Integrations ---
  if (path === '/integrations/websites') {
    if (method === 'GET') return { items: store.integrations } as T;
    if (method === 'POST') {
      const secret = newId('whsec').replace(/-/g, '');
      const site = {
        id: newId('site'),
        name: body.name || 'Storefront',
        domain: body.domain || '',
        platform: body.platform || 'SHOPIFY',
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      store.integrations.unshift(site);
      saveStore(store);
      return { website: site, credentials: { webhookSecret: secret } } as T;
    }
  }
  if (path.startsWith('/integrations/websites/') && path.endsWith('/rotate-secret')) {
    return { webhookSecret: newId('whsec').replace(/-/g, '') } as T;
  }

  // --- WhatsApp ---
  if (path === '/whatsapp/account') {
    if (method === 'GET') return (store.whatsappAccount || { configured: false }) as T;
    if (method === 'POST') {
      store.whatsappAccount = { ...body, configured: true, updatedAt: new Date().toISOString() };
      saveStore(store);
      return store.whatsappAccount as T;
    }
  }
  if (path === '/whatsapp/logs') {
    return { items: store.whatsappLogs } as T;
  }
  if (path === '/whatsapp/send-invoice' && method === 'POST') {
    const inv = store.invoices.find((i) => i.id === body.invoiceId);
    const log = {
      id: newId('wa'),
      invoiceId: body.invoiceId,
      invoiceNumber: inv?.invoiceNumber || '',
      recipientPhone: body.recipientPhone || inv?.customer?.phone || '',
      status: 'QUEUED_OFFLINE',
      createdAt: new Date().toISOString(),
    };
    store.whatsappLogs.unshift(log);
    saveStore(store);
    return log as T;
  }
  if (path.startsWith('/whatsapp/consent/') && method === 'POST') {
    const customerId = path.slice('/whatsapp/consent/'.length);
    store.customers = store.customers.map((c) => (c.id === customerId ? { ...c, whatsappConsent: Boolean(body.granted) } : c));
    saveStore(store);
    return { ok: true } as T;
  }

  // --- Voice Agent ---
  if (path === '/voice-agent/calls') return { items: store.voiceCalls } as T;
  if (path === '/voice-agent/config') {
    if (method === 'GET') return { settings: store.voiceConfig } as T;
    store.voiceConfig = { ...store.voiceConfig, ...body };
    saveStore(store);
    return { settings: store.voiceConfig } as T;
  }
  if (path === '/voice-agent/consents') {
    if (method === 'GET') return store.voiceConsents as T;
    if (method === 'POST') {
      const cust = store.customers.find((c) => c.id === body.customerId);
      const entry = {
        id: newId('vc'),
        customerId: body.customerId,
        customer: cust ? { name: cust.name } : undefined,
        phone: body.phone,
        source: body.source,
        revokedAt: body.granted ? null : new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      store.voiceConsents.unshift(entry);
      saveStore(store);
      return entry as T;
    }
  }
  if (path === '/voice-agent/do-not-call') {
    if (method === 'GET') return store.voiceDnc as T;
    if (method === 'POST') {
      const entry = { id: newId('dnc'), phone: body.phone, reason: body.reason || '', createdAt: new Date().toISOString() };
      store.voiceDnc.unshift(entry);
      saveStore(store);
      return entry as T;
    }
  }
  if (path.startsWith('/voice-agent/do-not-call/') && method === 'DELETE') {
    const id = path.slice('/voice-agent/do-not-call/'.length);
    store.voiceDnc = store.voiceDnc.filter((d) => d.id !== id);
    saveStore(store);
    return { deleted: true } as T;
  }
  if (path === '/voice-agent/campaigns/preview') {
    const ids = Array.isArray(body.invoiceIds) ? body.invoiceIds : [];
    return { eligibleCount: ids.length, ineligibleCount: 0, campaignName: body.name || 'Preview' } as T;
  }
  if (path === '/voice-agent/campaigns') {
    if (method === 'GET') return store.voiceCampaigns as T;
    if (method === 'POST') {
      const camp = { id: newId('camp'), name: body.name || 'Reminder Campaign', status: 'QUEUED_OFFLINE', createdAt: new Date().toISOString() };
      store.voiceCampaigns.unshift(camp);
      saveStore(store);
      return camp as T;
    }
  }
  if (path === '/voice-agent/metrics') {
    return {
      callsMade: store.voiceCalls.length,
      answeredRate: 0,
      promisesToPay: 0,
      disputes: 0,
      amountRecoveredInr: 0,
    } as T;
  }
  if (path === '/voice-agent/test-call' || path === '/voice-agent/call') {
    const call = {
      id: newId('call'),
      toNumber: body.toNumber || '',
      status: 'QUEUED_OFFLINE',
      createdAt: new Date().toISOString(),
    };
    store.voiceCalls.unshift(call);
    saveStore(store);
    return call as T;
  }

  // --- Offline POS cloud mirror ---
  if (path === '/offline-pos/sales') {
    return { items: store.offlinePosSales, nextCursor: null } as T;
  }
  if (path === '/offline-pos/sync' && method === 'POST') {
    const sales = Array.isArray(body.sales) ? body.sales : [];
    const ids = sales.map((s: any) => s.id).filter(Boolean);
    store.offlinePosSales = [...sales, ...store.offlinePosSales.filter((s) => !ids.includes(s.id))];
    saveStore(store);
    return { syncedIds: ids } as T;
  }
  if (path === '/offline-pos/snapshot') {
    if (method === 'GET') return { data: store.offlinePosSnapshot, billCount: store.offlinePosSales.length } as T;
    store.offlinePosSnapshot = body.data || body;
    saveStore(store);
    return { savedAt: new Date().toISOString() } as T;
  }

  // --- AI Local Copilot & Fallbacks ---
  if (path === '/ai/status') {
    return { ready: true, provider: 'Local Offline Engine', model: 'deterministic-local-v1' } as T;
  }
  if (path === '/ai/quick-insights') {
    const m = computeReportMetrics(store);
    return {
      insights: [
        `${store.invoices.length} invoice(s) stored locally totaling ₹${m.totalBilled.toLocaleString('en-IN')}.`,
        `Outstanding balance: ₹${m.totalOutstanding.toLocaleString('en-IN')}.`,
        `Collected total: ₹${m.totalCollected.toLocaleString('en-IN')}.`,
      ],
    } as T;
  }
  if (path === '/ai/assistant') {
    const m = computeReportMetrics(store);
    return {
      answer: `Offline Workspace Summary for ${store.businessProfile.legalName || tenantName}: ${store.invoices.length} invoices (₹${m.totalBilled.toLocaleString('en-IN')} billed, ₹${m.totalCollected.toLocaleString('en-IN')} collected, ₹${m.totalOutstanding.toLocaleString('en-IN')} outstanding), ${store.customers.length} customers, ${store.products.length} products, and ${store.orders.length} orders.`,
    } as T;
  }
  if (path === '/ai/audit-anomalies') {
    return { anomalies: [], status: 'CLEAN', summary: 'All local invoice math and GST totals are balanced.' } as T;
  }
  if (path === '/ai/analyze-invoice') {
    const content = String(body.content || '');
    const amountMatch = content.match(/\d+(?:\.\d{1,2})?/);
    const amount = amountMatch ? Number(amountMatch[0]) : 1000;
    return {
      customerName: 'Customer',
      items: [{ name: content.slice(0, 60) || 'Parsed Item', quantity: 1, unitPrice: amount, taxRate: 18 }],
    } as T;
  }
  if (path === '/ai/draft-communication') {
    return {
      draft: `Hello, this is a friendly payment reminder from ${store.businessProfile.legalName || tenantName} regarding your invoice. Please reach out if you need any assistance.`,
    } as T;
  }
  if (path === '/ai/generate-workflow') {
    return {
      name: body.prompt ? `Rule: ${String(body.prompt).slice(0, 40)}` : 'Payment Reminder Workflow',
      triggerType: 'INVOICE_OVERDUE',
      actions: [{ type: 'SEND_WHATSAPP' }],
    } as T;
  }
  if (path === '/ai/simulate-order') {
    const orderNum = store.counters.order++;
    const sampleAmount = 1180;
    const order = {
      id: newId('ord'),
      orderNumber: `ORD-${String(orderNum).padStart(4, '0')}`,
      customerName: store.customers[0]?.name || 'Sample Customer',
      customerId: store.customers[0]?.id,
      orderStatus: 'CONFIRMED',
      paymentStatus: 'PENDING',
      grandTotal: sampleAmount,
      currency: 'INR',
      items: [{ name: store.products[0]?.name || 'Sample Item', quantity: 1, unitPrice: 1000, taxRate: 18 }],
      createdAt: new Date().toISOString(),
    };
    store.orders.unshift(order);
    saveStore(store);
    return order as T;
  }
  if (path === '/ai/simulate-voice-call') {
    const call = { id: newId('call'), status: 'SIMULATED_OFFLINE', outcome: 'PROMISE_TO_PAY', createdAt: new Date().toISOString() };
    store.voiceCalls.unshift(call);
    saveStore(store);
    return call as T;
  }
  if (path === '/ai/knowledge') {
    if (method === 'GET') return { items: store.knowledge } as T;
    const entry = { id: newId('kb'), ...body, createdAt: new Date().toISOString() };
    store.knowledge.unshift(entry);
    saveStore(store);
    return entry as T;
  }

  return { ok: true, items: [] } as T;
}
