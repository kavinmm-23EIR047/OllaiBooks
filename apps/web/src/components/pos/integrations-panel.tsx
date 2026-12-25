'use client';

import * as React from 'react';
import {
  AlertCircle, CheckCircle2, Copy, Globe, KeyRound, Plug, Plus, RefreshCw, RotateCcw, WifiOff,
} from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { PageTabs } from './page-tabs';

type ConnectionState = 'CONNECTED' | 'AWAITING_SIGNAL' | 'DEGRADED' | 'ERROR' | 'PAUSED';

type Website = {
  id: string;
  name: string;
  domain: string;
  platform: string;
  status: string;
  webhookUrl?: string;
  pingUrl?: string;
  connectionState?: ConnectionState;
  lastSyncAt?: string | null;
  lastWebhookAt?: string | null;
  lastVerifiedAt?: string | null;
  lastError?: string | null;
  lastErrorAt?: string | null;
  failedEventsCount?: number;
  totalOrdersSynced?: number;
  createdAt: string;
  _count?: { orders?: number; webhookEvents?: number };
};

type Credentials = { apiKey?: string; apiSecret?: string; webhookSecret?: string; webhookUrl?: string; pingUrl?: string };

function getConnectionMeta(site: Website): { label: string; tone: 'ok' | 'warn' | 'error' | '' } {
  const verified = Boolean(site.lastVerifiedAt || site.lastSyncAt || site.lastWebhookAt || (site.totalOrdersSynced ?? 0) > 0);
  const state = site.connectionState || (
    site.status === 'PAUSED' || site.status === 'DISCONNECTED'
      ? 'PAUSED'
      : site.status === 'ERROR' || ((site.failedEventsCount ?? 0) > 0 && !verified)
        ? 'ERROR'
        : verified
          ? 'CONNECTED'
          : 'AWAITING_SIGNAL'
  );
  if (state === 'CONNECTED') return { label: 'Connected & Verified', tone: 'ok' };
  if (state === 'DEGRADED') return { label: 'Connected (Last event failed)', tone: 'warn' };
  if (state === 'ERROR') return { label: 'Not Connected (Error)', tone: 'error' };
  if (state === 'PAUSED') return { label: site.status === 'DISCONNECTED' ? 'Disconnected' : 'Paused', tone: '' };
  return { label: 'Waiting for website', tone: 'warn' };
}

const PLATFORMS = [
  { id: 'CUSTOM', label: 'Custom website (own code)' },
  { id: 'SHOPIFY', label: 'Shopify' },
  { id: 'WOOCOMMERCE', label: 'WooCommerce' },
  { id: 'WORDPRESS', label: 'WordPress' },
  { id: 'MAGENTO', label: 'Magento' },
  { id: 'API', label: 'Other (API)' },
];

const SAMPLE_PAYLOAD = `{
  "eventId": "order-1042-paid",
  "externalOrderId": "1042",
  "orderNumber": "TCM-2026-1042",
  "currency": "INR",
  "paymentStatus": "PAID",
  "paymentMethod": "ONLINE",
  "taxInclusive": true,
  "deliverySlot": "10:00 AM - 12:00 PM",
  "customer": {
    "name": "Priya",
    "phone": "9876543210",
    "address": "12, Anna Nagar",
    "city": "Coimbatore",
    "state": "Tamil Nadu",
    "pincode": "641001"
  },
  "items": [
    {
      "sku": "CM-CAKE-VANCHO-500G",
      "name": "Vancho Cake (500g)",
      "quantity": 1,
      "unitPrice": 830,
      "taxRate": 5,
      "taxInclusive": true
    }
  ],
  "shipping": 57,
  "convenienceFee": 21
}`;

const NODE_SNIPPET = `// Website backend (Node.js) — send new order & sync status updates to OlaiBooks
const crypto = require('crypto');

async function postToOlaiBooks(url, payload) {
  const body = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', process.env.OLAIBOOKS_WEBHOOK_SECRET).update(body).digest('hex');
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-billpilot-signature': \`sha256=\${signature}\` },
    body,
  });
}

// 1) Call when a customer places or pays for an order:
async function sendOrderToOlaiBooks(order) {
  await postToOlaiBooks(process.env.OLAIBOOKS_WEBHOOK_URL, {
    eventId: \`order-\${order.id}-created\`,
    externalOrderId: String(order.id),
    orderNumber: order.orderNumber || String(order.id),
    currency: 'INR',
    paymentStatus: order.paymentStatus || 'PAID', // PAID | PENDING | FAILED
    paymentMethod: order.paymentMethod || 'ONLINE',
    taxInclusive: true,
    deliverySlot: order.deliverySlot || '',
    customer: {
      name: order.name, phone: order.phone, address: order.address,
      city: order.city, state: order.state, pincode: order.pincode,
    },
    items: order.items.map(i => ({
      sku: i.sku,
      name: i.name,
      quantity: i.qty,
      unitPrice: i.unitPrice, // exact selling price per unit
      taxRate: i.taxRate ?? 5,
      taxInclusive: true,
    })),
    shipping: order.deliveryCharge || 0,
    convenienceFee: order.convenienceFee || 0,
  });
}

// 2) Call whenever order/payment status changes on your website (auto-syncs to OlaiBooks):
async function syncOrderStatusToOlaiBooks(order) {
  await postToOlaiBooks(\`\${process.env.OLAIBOOKS_WEBHOOK_URL}/status\`, {
    eventId: \`order-\${order.id}-\${order.orderStatus}-\${Date.now()}\`,
    eventType: 'order.status_updated',
    externalOrderId: String(order.id),
    orderStatus: order.orderStatus,     // PENDING | CONFIRMED | PACKED | OUT_FOR_DELIVERY | DELIVERED | CANCELLED
    paymentStatus: order.paymentStatus, // PENDING | PAID | REFUNDED | FAILED (kept as a lead, never counted as a sale)
    paymentMethod: order.paymentMethod,
  });
}`;

function CopyField({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="pos-int-field">
      <span>{label}</span>
      <div>
        <code className={secret ? 'secret' : ''}>{value}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

export function IntegrationsPanel({
  online,
  shopName,
  websiteOrderCount,
  websiteOrdersSavedAt,
  onRefreshOrders,
  onNotify,
}: {
  online: boolean;
  shopName: string;
  websiteOrderCount: number;
  websiteOrdersSavedAt: string | null;
  onRefreshOrders: () => Promise<void> | void;
  onNotify: (kind: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}) {
  const [view, setView] = React.useState<'websites' | 'guide'>('websites');
  const [websites, setWebsites] = React.useState<Website[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [formOpen, setFormOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: shopName, domain: '', platform: 'CUSTOM' });
  const [saving, setSaving] = React.useState(false);
  const [checkingId, setCheckingId] = React.useState<string | null>(null);
  const [resettingId, setResettingId] = React.useState<string | null>(null);
  const [credentials, setCredentials] = React.useState<Credentials | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!online) return;
    setLoading(true);
    setError('');
    try {
      const data = await ApiClient.get<any>('/integrations/websites');
      setWebsites(Array.isArray(data) ? data : data?.items || []);
    } catch (reason: any) {
      setError(reason?.message || 'Could not load connected websites.');
    } finally {
      setLoading(false);
    }
  }, [online]);

  React.useEffect(() => { void load(); }, [load]);

  const connect = async (event: React.FormEvent) => {
    event.preventDefault();
    const domain = form.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
      setError('Enter the website address like thechocolatemine.in (without https://).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await ApiClient.post<any>('/integrations/websites', { ...form, name: form.name.trim() || shopName, domain });
      setCredentials(result?.credentials || null);
      setFormOpen(false);
      setForm({ name: shopName, domain: '', platform: 'CUSTOM' });
      onNotify('success', 'Website connected', 'Copy the webhook URL and secret now — the secret is shown only once.');
      await load();
    } catch (reason: any) {
      setError(reason?.message || 'Could not connect the website.');
    } finally {
      setSaving(false);
    }
  };

  const rotate = async (website: Website) => {
    if (!window.confirm(`Create a new secret for ${website.domain}? The old secret stops working immediately, so update your website right after.`)) return;
    setError('');
    try {
      const result = await ApiClient.post<any>(`/integrations/websites/${website.id}/rotate-secret`);
      setCredentials({ webhookSecret: result?.webhookSecret, webhookUrl: website.webhookUrl });
      onNotify('info', 'New secret created', 'Update it in your website settings now.');
    } catch (reason: any) {
      setError(reason?.message || 'Could not create a new secret.');
    }
  };

  const refreshOrders = async () => {
    setRefreshing(true);
    try {
      await onRefreshOrders();
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const checkWebsiteStatus = async (website: Website) => {
    setCheckingId(website.id);
    setError('');
    try {
      const status = await ApiClient.get<Website>(`/integrations/websites/${website.id}/status`);
      setWebsites((prev) => prev.map((item) => (item.id === website.id ? { ...item, ...status } : item)));
      const meta = getConnectionMeta(status);
      if (meta.tone === 'ok') {
        onNotify('success', 'Website is connected', `${website.name} has verified communication with OlaiBooks.`);
      } else if (meta.tone === 'error') {
        onNotify('error', 'Website connection error', status.lastError || 'Check webhook secret and SKU mapping.');
      } else {
        onNotify('info', 'Waiting for website signal', 'No signed ping or order has arrived from this website yet.');
      }
    } catch (reason: any) {
      setError(reason?.message || 'Could not check connection status.');
    } finally {
      setCheckingId(null);
    }
  };

  const resetWebsiteCounter = async (website: Website) => {
    if (!window.confirm(`Reset "Orders received" counter to 0 for ${website.name}?\n\nExisting saved orders on your device stay untouched.`)) return;
    setResettingId(website.id);
    setError('');
    try {
      await ApiClient.post(`/integrations/websites/${website.id}/reset-counter`);
      setWebsites((prev) => prev.map((item) => (
        item.id === website.id
          ? { ...item, totalOrdersSynced: 0, failedEventsCount: 0, _count: { ...(item._count || {}), orders: 0 } }
          : item
      )));
      onNotify('success', 'Counter reset', `${website.name} orders received counter set to 0.`);
    } catch (reason: any) {
      setError(reason?.message || 'Could not reset counter.');
    } finally {
      setResettingId(null);
    }
  };

  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><Plug size={14} /> WEBSITE ORDERS</div>
          <h1>Integrations<span>.</span></h1>
          <p>Connect your online store so its orders arrive in Orders → Website automatically, with KOT and invoices.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="pos-secondary-action" disabled={!online || refreshing} onClick={() => void refreshOrders()}>
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Fetch website orders
          </button>
          <button type="button" className="pos-primary-action" disabled={!online} onClick={() => { setFormOpen(true); setView('websites'); }}>
            <Plus size={15} /> Connect website
          </button>
        </div>
      </div>

      <PageTabs
        ariaLabel="Integrations sections"
        value={view}
        onChange={setView}
        tabs={[
          { id: 'websites', label: 'Connected websites', icon: Globe, badge: websites.length },
          { id: 'guide', label: 'Setup guide', icon: KeyRound },
        ]}
      />

      {!online && (
        <div className="pos-int-alert warn"><WifiOff size={16} /> You’re offline. Connecting a website needs internet. Website orders already downloaded ({websiteOrderCount}) still work offline.</div>
      )}
      {error && <div className="pos-int-alert error"><AlertCircle size={16} /> {error}</div>}

      {credentials && (
        <div className="pos-data-card pos-int-secret">
          <div className="pos-data-heading">
            <div><h2>Save these details now</h2><span>The secret is encrypted on our server and will not be shown again.</span></div>
            <KeyRound size={20} />
          </div>
          <div className="space-y-2.5 p-4 pt-0">
            {credentials.webhookUrl && <CopyField label="Webhook URL (paste in your website)" value={credentials.webhookUrl} />}
            {credentials.pingUrl && <CopyField label="Test Ping URL (verify connection)" value={credentials.pingUrl} />}
            {credentials.webhookSecret && <CopyField label="Webhook secret" value={credentials.webhookSecret} secret />}
            {credentials.apiKey && <CopyField label="API key" value={credentials.apiKey} secret />}
            {credentials.apiSecret && <CopyField label="API secret" value={credentials.apiSecret} secret />}
            <button type="button" className="pos-secondary-action" onClick={() => setCredentials(null)}>I’ve saved them</button>
          </div>
        </div>
      )}

      {view === 'websites' && (
        <div className="pos-int-grid">
          {formOpen && (
            <form className="pos-data-card pos-int-form" onSubmit={connect}>
              <div className="pos-data-heading"><div><h2>Connect a website</h2><span>Creates a private webhook URL and secret for this store</span></div><Globe size={20} /></div>
              <div className="space-y-3 p-4 pt-0">
                <label className="pos-field-label"><span>Store name</span>
                  <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="The Chocolate Mine" />
                </label>
                <label className="pos-field-label"><span>Website address</span>
                  <input required value={form.domain} onChange={e => setForm({ ...form, domain: e.target.value })} placeholder="thechocolatemine.in" />
                </label>
                <label className="pos-field-label"><span>Website platform</span>
                  <select value={form.platform} onChange={e => setForm({ ...form, platform: e.target.value })}>
                    {PLATFORMS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" className="pos-secondary-action" onClick={() => setFormOpen(false)}>Cancel</button>
                  <button type="submit" className="pos-primary-action" disabled={saving || !online}>{saving ? 'Connecting…' : 'Create webhook'}</button>
                </div>
              </div>
            </form>
          )}

          {websites.map(site => {
            const conn = getConnectionMeta(site);
            const verifiedAt = site.lastVerifiedAt || site.lastSyncAt || site.lastWebhookAt;
            const pingUrl = site.pingUrl || (site.webhookUrl ? `${site.webhookUrl}/ping` : '');
            const unresolvedFailedCount = conn.tone === 'ok' ? 0 : (site.failedEventsCount ?? 0);
            return (
            <div key={site.id} className="pos-data-card pos-int-site">
              <div className="pos-data-heading">
                <div>
                  <h2>{site.name}</h2>
                  <span>{site.domain} · {PLATFORMS.find(p => p.id === site.platform)?.label || site.platform}</span>
                </div>
                <span className={`pos-int-status ${conn.tone}`}>{conn.label}</span>
              </div>
              <div className="space-y-3 p-4 pt-0">
                <div className="pos-int-stats">
                  <div><span>Orders received</span><b>{Math.max(site.totalOrdersSynced ?? 0, site._count?.orders ?? 0)}</b></div>
                  <div><span>Last verified</span><b>{verifiedAt ? new Date(verifiedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not verified'}</b></div>
                  <div><span>Last order</span><b>{site.lastWebhookAt ? new Date(site.lastWebhookAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not yet'}</b></div>
                  <div><span>Failed</span><b className={unresolvedFailedCount ? 'text-rose-600' : ''}>{unresolvedFailedCount}</b></div>
                </div>
                {conn.tone === 'warn' && !site.lastError && (
                  <p className="pos-int-alert warn"><AlertCircle size={14} /> Not verified yet — no signed ping or order has reached OlaiBooks from this website. Send a signed POST to the Ping URL (or place a test order), then click Check status.</p>
                )}
                {site.lastError && (conn.tone === 'error' || conn.tone === 'warn') && (
                  <p className="pos-int-alert error"><AlertCircle size={14} /> Last error: {site.lastError}</p>
                )}
                {site.webhookUrl && <CopyField label="Webhook URL" value={site.webhookUrl} />}
                {pingUrl && <CopyField label="Test Ping URL" value={pingUrl} />}
                {site.webhookUrl && /localhost|127\.0\.0\.1/.test(site.webhookUrl) && (
                  <p className="pos-int-alert warn"><AlertCircle size={14} /> This URL points to localhost, so your website can’t reach it. Set APP_BASE_URL on the server to the public API address.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="pos-secondary-action" onClick={() => void checkWebsiteStatus(site)} disabled={!online || checkingId === site.id}>
                    <RefreshCw size={14} className={checkingId === site.id ? 'animate-spin' : ''} /> {checkingId === site.id ? 'Checking…' : 'Check status'}
                  </button>
                  <button type="button" className="pos-secondary-action" onClick={() => void rotate(site)} disabled={!online}><KeyRound size={14} /> New secret</button>
                  <button type="button" className="pos-secondary-action" onClick={() => void resetWebsiteCounter(site)} disabled={!online || resettingId === site.id}>
                    <RotateCcw size={14} className={resettingId === site.id ? 'animate-spin' : ''} /> Reset count
                  </button>
                  <button type="button" className="pos-secondary-action" onClick={() => setView('guide')}>How to connect</button>
                </div>
              </div>
            </div>
            );
          })}

          {!formOpen && !websites.length && (
            <div className="pos-data-card pos-int-empty">
              <Globe size={28} />
              <b>{loading ? 'Loading…' : 'No website connected yet'}</b>
              <span>Connect your online store to receive its orders here, with KOT and GST invoices.</span>
              <button type="button" className="pos-primary-action" disabled={!online} onClick={() => setFormOpen(true)}><Plus size={15} /> Connect website</button>
            </div>
          )}

          <div className="pos-data-card pos-int-site">
            <div className="pos-data-heading"><div><h2>Orders on this device &amp; Setting Cloud</h2><span>Stored locally on device and synced to your own DB</span></div><RefreshCw size={20} /></div>
            <div className="space-y-2 p-4 pt-0 text-xs text-slate-600">
              <div className="pos-int-stats">
                <div><span>Website orders</span><b>{websiteOrderCount}</b></div>
                <div><span>Last fetched</span><b>{websiteOrdersSavedAt ? new Date(websiteOrdersSavedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'}</b></div>
              </div>
              <p>Incoming website orders are downloaded from the webhook inbox, stored encrypted on this device, synced to your Setting Cloud (<code>olaibooks.website_orders</code>) if connected, and cleared from the Main Cloud.</p>
            </div>
          </div>
        </div>
      )}

      {view === 'guide' && (
        <div className="pos-int-grid">
          <div className="pos-data-card pos-int-site">
            <div className="pos-data-heading"><div><h2>3 steps to connect</h2><span>Takes about 10 minutes for your web developer</span></div><Plug size={20} /></div>
            <ol className="pos-int-steps">
              <li><b>Connect website here</b><span>Click “Connect website”, enter your website address and platform. Copy the Webhook URL and secret.</span></li>
              <li><b>Verify the connection (Ping)</b><span>From your website backend, send a signed POST (empty JSON <code>{'{}'}</code>) to the <b>Test Ping URL</b> with header <code>x-billpilot-signature</code>. Once accepted, the status turns green (<b>Connected &amp; Verified</b>).</span></li>
              <li><b>Match product codes &amp; send full order details</b><span>Include item <code>name</code>, <code>unitPrice</code>, <code>paymentStatus</code>, <code>shipping</code>, and <code>convenienceFee</code> (or keep SKUs matching OlaiBooks Products so prices fill automatically). Post with <code>x-billpilot-signature: sha256=&lt;HMAC-SHA256&gt;</code>.</span></li>
              <li><b>Auto-sync website status changes</b><span>Whenever your website updates an order&apos;s delivery or payment status, POST <code>orderStatus</code> / <code>paymentStatus</code> to <code>&lt;Webhook URL&gt;/status</code> (or the main Webhook URL with <code>eventType: &quot;order.status_updated&quot;</code>) and OlaiBooks updates automatically.</span></li>
              <li><b>Send failed orders too</b><span>When a payment fails, send the full order (items, customer name and phone) with <code>paymentStatus: &quot;FAILED&quot;</code>. It is saved under Orders → Failed for WhatsApp follow-up and is never counted as a sale. If the customer pays later, send the same <code>externalOrderId</code> with <code>PAID</code>.</span></li>
            </ol>
            <p className="px-4 pb-4 text-xs text-slate-500">Keep the secret only on the website server (environment variable), never in the website’s browser code.</p>
          </div>
          <div className="pos-data-card pos-int-site">
            <div className="pos-data-heading"><div><h2>Order format</h2><span>JSON body the website sends</span></div></div>
            <div className="p-4 pt-0"><pre className="pos-int-code">{SAMPLE_PAYLOAD}</pre></div>
          </div>
          <div className="pos-data-card pos-int-site pos-int-wide">
            <div className="pos-data-heading"><div><h2>Example code (Node.js backend)</h2><span>For custom websites like a React + Node site</span></div>
              <button type="button" className="pos-secondary-action" onClick={() => { void navigator.clipboard?.writeText(NODE_SNIPPET); onNotify('success', 'Code copied'); }}><Copy size={14} /> Copy</button>
            </div>
            <div className="p-4 pt-0"><pre className="pos-int-code">{NODE_SNIPPET}</pre></div>
          </div>
        </div>
      )}
    </section>
  );
}
