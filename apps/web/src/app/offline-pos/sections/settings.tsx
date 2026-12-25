import {
  ArrowDownToLine, ArrowUpFromLine, BadgeIndianRupee, Check, Cloud, CloudOff, Download,
  FileSpreadsheet, Printer, Trash2, Wifi, WifiOff, Building2, Upload, FileText,
  CheckCircle2, RefreshCw, Receipt, ShieldCheck, Calculator, Lock, KeyRound, Eye, MonitorSmartphone,
  Palette, PenLine,
} from 'lucide-react';
import { requestPersistentStorage, setOfflineCounterPin } from '@/lib/offline-pos-storage';
import { PageTabs } from '@/components/pos/page-tabs';
import { PermissionsCenter } from '@/components/pos/permissions-center';
import {
  DEFAULT_BILL_SERIES, financialYearLabel, financialYearStart, nextBillNumber, type BillSeries,
} from '@/lib/bill-series';
import {
  printKitchenOrderTicket, printInvoiceDocument, type InvoiceTemplateId, type ThermalPaperWidth,
  buildInvoiceHtml, buildSampleSale, type GstRegistrationType,
} from '@/lib/print-documents';
import { INDIAN_GST_STATES, detectGstState } from '@/lib/gst-utils';
import { verifyAuditChain, auditSeverity, AUDIT_LABELS } from '@/lib/audit-trail';
import {
  AuditShieldIllustration, LogoUploadIllustration,
} from '@/components/illustrations/pos-illustrations';
import {
  BRAND_ACCENT, BRAND_SIDEBAR, APP_THEME_PRESETS, GSTIN_PATTERN, resizeLogo, resizeSignature, money,
  csvCell,
} from '../pos-shared';
import { localDate } from '@/lib/software-business';
import type { Pos } from '../use-offline-pos';

/** Settings screen: store, tax and bill settings. */
export function SettingsSection({ pos }: { pos: Pos }) {
  const {
    activeTenantId, shop, setShop, industry, sales, tab, oldLastBill, setOldLastBill,
    billFormatInput, setBillFormatInput, billStartNextInput, setBillStartNextInput,
    importingOldBills, taxEnabled, setTaxEnabled, taxRate, setTaxRate, online, notify, setToast,
    auditLog, auditFilter, setAuditFilter, showTemplatePreview, setShowTemplatePreview,
    setStoragePersistence, lastSyncedAt, invoiceTemplate, setInvoiceTemplate, paperWidth,
    setPaperWidth, autoPrintOnComplete, setAutoPrintOnComplete, vaultEncrypted, hasCounterPin,
    setHasCounterPin, setCounterLocked, setPinInput, setPinError, newPinInput, setNewPinInput,
    recordAudit, resolvedShopState, settingsTab, setSettingsTab, pendingCount, requestSync,
    download, exportSales, downloadSampleTemplate, exportBackup, savingProfileCloud,
    syncBusinessProfileToCloud, renderOwnCloudDbCard, oldBillPreview, applyOldLastBill,
    applyCustomBillSeries, importOldBills, importBackup,
  } = pos;
  if (tab !== 'settings') return null;
  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <h1>Settings</h1>
          <p>Customize your legal business profile, receipt header, and default GST rates.</p>
        </div>
      </div>

      <PageTabs
        ariaLabel="Settings sections"
        value={settingsTab}
        onChange={setSettingsTab}
        tabs={[
          { id: 'business', label: 'Business profile', icon: Building2 },
          { id: 'invoice', label: 'Invoice & printing', icon: Printer },
          { id: 'tax', label: 'Tax & Excel', icon: Calculator },
          { id: 'theme', label: 'App theme', icon: Palette },
          { id: 'permissions', label: 'Permissions', icon: MonitorSmartphone },
          { id: 'security', label: 'Security & PIN', icon: ShieldCheck },
          { id: 'audit', label: 'Audit trail', icon: FileSpreadsheet },
        ]}
      />

      {settingsTab !== 'audit' && (
      <div className={`pos-settings-layout ${settingsTab === 'invoice' ? '' : settingsTab === 'business' ? 'with-preview' : 'single'}`}>
        {/* Store Details Card */}
        {(settingsTab === 'business' || settingsTab === 'invoice') && (
        <div className="pos-data-card pos-settings-card">
          <div className="pos-data-heading">
            <div>
              <h2>{settingsTab === 'invoice' ? 'Invoice & payment details' : 'Business Profile'}</h2>
              <span>{settingsTab === 'invoice' ? 'UPI, bank, signature and terms printed on your invoices' : 'Your customers see this on every receipt, GST invoice and KOT'}</span>
            </div>
            {settingsTab === 'invoice' ? <Receipt size={21} /> : <Building2 size={21} />}
          </div>
          {settingsTab === 'business' && (<>
          <div className="pos-logo-row">
            <div className="pos-logo-preview">
              {shop.logo ? <img src={shop.logo} alt={`${shop.name} logo`} /> : <LogoUploadIllustration className="w-14 h-14" />}
            </div>
            <div className="pos-logo-copy">
              <b>Company logo</b>
              <span>Shows in the app, on A4 invoices and (in black &amp; white) on thermal bills. PNG or JPG with a clear background works best.</span>
              <div className="pos-logo-actions">
                <label className="pos-secondary-action pos-import-button cursor-pointer">
                  <Upload size={14} /> {shop.logo ? 'Change logo' : 'Upload logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const logo = await resizeLogo(file);
                        setShop(prev => ({ ...prev, logo }));
                        recordAudit('logo.updated', `Logo uploaded (${file.name})`);
                        notify('success', 'Logo looks great', 'It’s saved on this device and will appear on all your bills — even offline.');
                      } catch (error) {
                        notify('error', 'Logo not added', error instanceof Error ? error.message : 'Try a different image.');
                      }
                    }}
                  />
                </label>
                {shop.logo && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 flex-none"
                    onClick={() => { setShop(prev => ({ ...prev, logo: undefined })); recordAudit('logo.updated', 'Logo removed'); notify('info', 'Logo removed', 'Bills will show your store initial instead.'); }}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          <label>
            Legal Business / Store Name
            <input
              value={shop.name}
              onChange={e => setShop({ ...shop, name: e.target.value })}
            />
          </label>
          <label>
            Business type &amp; offline template
            <input list="billdesk-industry-types" value={shop.businessType} onChange={e => setShop({ ...shop, businessType: e.target.value })} placeholder="Type your business type" />
            <datalist id="billdesk-industry-types">
              <option value="Bakery & Confectionery" />
              <option value="Boutique & Apparel" />
              <option value="Salon & Spa" />
              <option value="Restaurant" />
              <option value="Café & Restaurant" />
              <option value="Retail & E-Commerce" />
              <option value="Supermarket & Grocery" />
              <option value="Electronics & Tech Store" />
              <option value="Professional Services" />
              <option value="Healthcare & Pharmacy" />
              <option value="Software & IT Services" />
            </datalist>
            <span className="pos-label-muted">
              {industry.hasAdminOverride
                ? `Managed by OlaiBooks Admin · Active preset: ${industry.title}.`
                : `This workspace’s template is saved offline. Current template: ${industry.title}.`}
            </span>
          </label>
          <label>
            Phone Number
            <input
              value={shop.phone}
              onChange={e => setShop({ ...shop, phone: e.target.value })}
            />
          </label>
          <label>
            Store Address
            <input
              value={shop.address}
              onChange={e => setShop({ ...shop, address: e.target.value })}
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label>
              City
              <input
                value={shop.city || ''}
                onChange={e => setShop({ ...shop, city: e.target.value })}
                placeholder="e.g. Coimbatore"
              />
            </label>
            <label>
              PIN / Postal Code
              <input
                value={shop.postalCode || ''}
                onChange={e => setShop({ ...shop, postalCode: e.target.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 12) })}
                placeholder="e.g. 641018"
              />
            </label>
          </div>
          <label>
            <span>GSTIN <span className="pos-label-muted">(15 chars · auto-detects state)</span></span>
            <input
              value={shop.gstin}
              onChange={e => {
                const nextGstin = e.target.value.toUpperCase();
                const detected = detectGstState(nextGstin);
                setShop({
                  ...shop,
                  gstin: nextGstin,
                  ...(detected ? { state: detected.name } : {}),
                } as typeof shop);
              }}
              placeholder="29ABCDE1234F1Z5"
              maxLength={15}
            />
          </label>
          <label>
            <span>Business State <span className="pos-label-muted">(CGST+SGST vs IGST)</span></span>
            <select
              value={(shop as { state?: string }).state || resolvedShopState?.name || ''}
              onChange={e => setShop({ ...shop, state: e.target.value } as typeof shop)}
            >
              <option value="">Auto-detect from GSTIN / Address</option>
              {INDIAN_GST_STATES.map(st => (
                <option key={st.code} value={st.name}>{st.name} ({st.code})</option>
              ))}
            </select>
          </label>
          {shop.gstin && !GSTIN_PATTERN.test(shop.gstin) && (
            <small className="pos-hint-error">This GSTIN doesn’t look complete yet. It should be 15 characters, e.g. 33ABCDE1234F1Z5.</small>
          )}
          <label>
            <span>GST registration <span className="pos-label-muted">(decides the invoice title)</span></span>
            <select
              value={shop.gstRegistration || (shop.gstin ? 'regular' : 'unregistered')}
              onChange={e => setShop({ ...shop, gstRegistration: e.target.value as GstRegistrationType })}
            >
              <option value="regular">Regular taxpayer · prints “TAX INVOICE”</option>
              <option value="composition">Composition scheme · prints “BILL OF SUPPLY”</option>
              <option value="unregistered">Not registered · prints “CASH MEMO”</option>
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label>
              Email
              <input type="email" value={shop.email || ''} onChange={e => setShop({ ...shop, email: e.target.value })} placeholder="billing@yourstore.in" />
            </label>
            <label>
              FSSAI licence <span className="pos-label-muted">(food business)</span>
              <input value={shop.fssai || ''} onChange={e => setShop({ ...shop, fssai: e.target.value.replace(/\D/g, '').slice(0, 14) })} placeholder="14-digit number" inputMode="numeric" />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-500">Syncs your legal name, email, phone, address, city, state and PIN code to the server for website orders &amp; tax invoices.</span>
            <button
              type="button"
              className="pos-primary-action"
              disabled={savingProfileCloud}
              onClick={() => void syncBusinessProfileToCloud(true)}
            >
              {savingProfileCloud ? 'Syncing…' : 'Save & sync business profile'}
            </button>
          </div>

          </>)}
          {settingsTab === 'invoice' && (<>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
            <label>
              UPI ID <span className="pos-label-muted">(printed so customers can pay)</span>
              <input value={shop.upiId || ''} onChange={e => setShop({ ...shop, upiId: e.target.value.trim() })} placeholder="yourstore@okaxis" />
            </label>
            <label>
              Invoice primary colour
              <input type="color" className="pos-color-input" value={shop.brandColor || '#0066ff'} onChange={e => setShop({ ...shop, brandColor: e.target.value })} />
            </label>
            <label>
              Invoice secondary colour
              <input type="color" className="pos-color-input" value={shop.secondaryColor || '#64748b'} onChange={e => setShop({ ...shop, secondaryColor: e.target.value })} />
            </label>
          </div>
          <label>
            Bank details <span className="pos-label-muted">(A4 invoices)</span>
            <textarea rows={2} value={shop.bankDetails || ''} onChange={e => setShop({ ...shop, bankDetails: e.target.value })} placeholder={'Bank: State Bank of India · A/c 1234567890\nIFSC: SBIN0001234 · Branch: Anna Nagar'} />
          </label>
          <label>
            Terms &amp; conditions
            <textarea rows={2} value={shop.terms || ''} onChange={e => setShop({ ...shop, terms: e.target.value })} placeholder={'1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.'} />
          </label>
          <div className="pos-logo-row">
            <div className="pos-logo-preview pos-signature-preview">
              {shop.signatureImage ? <img src={shop.signatureImage} alt="Authorised signature" /> : <PenLine size={26} className="text-slate-400" />}
            </div>
            <div className="pos-logo-copy">
              <b>Authorised signature</b>
              <span>Printed above “Authorised Signatory” on A4 GST invoices. Sign on white paper, take a photo and upload it — PNG with a clear background looks best.</span>
              <div className="pos-logo-actions">
                <label className="pos-secondary-action pos-import-button cursor-pointer">
                  <Upload size={14} /> {shop.signatureImage ? 'Change signature' : 'Upload signature'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const signatureImage = await resizeSignature(file);
                        setShop(prev => ({ ...prev, signatureImage }));
                        recordAudit('settings.updated', `Authorised signature uploaded (${file.name})`);
                        notify('success', 'Signature saved', 'It will print on every A4 invoice.');
                      } catch (error) {
                        notify('error', 'Signature not added', error instanceof Error ? error.message : 'Try a different image.');
                      }
                    }}
                  />
                </label>
                {shop.signatureImage && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 flex-none"
                    onClick={() => { setShop(prev => ({ ...prev, signatureImage: undefined })); recordAudit('settings.updated', 'Authorised signature removed'); notify('info', 'Signature removed', 'Invoices will show a blank signing space.'); }}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          <label>
            Thank-you line on bills
            <input value={shop.footerNote || ''} onChange={e => setShop({ ...shop, footerNote: e.target.value })} placeholder="Thank you! Please visit again." maxLength={90} />
          </label>
          </>)}
        </div>
        )}

        {/* Right Column: Tax & Backup + Machine Printing stacked evenly */}
        <div className="flex flex-col gap-4 min-w-0">
          {settingsTab === 'business' && (
            <div className="pos-data-card pos-settings-card pos-live-preview">
              <div className="pos-data-heading">
                <div>
                  <h2>Live invoice preview</h2>
                  <span>Updates as you type · sample customer and items</span>
                </div>
                <Eye size={20} />
              </div>
              <iframe
                title="Live invoice preview"
                sandbox=""
                srcDoc={buildInvoiceHtml(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate === 'thermal' ? 'classic-gst' : invoiceTemplate, paperWidth, autoPrint: false })}
              />
              <button type="button" className="pos-secondary-action" onClick={() => setSettingsTab('invoice')}>
                <Printer size={14} /> Bill numbering, April 1 reset &amp; printing
              </button>
            </div>
          )}
          {settingsTab === 'theme' && (<>
          {/* App theme: two contrasting colours */}
          <div className="pos-data-card pos-settings-card">
            <div className="pos-data-heading">
              <div>
                <h2>App Theme</h2>
                <span>Pick two contrasting colours to style the whole app</span>
              </div>
              <Palette size={21} />
            </div>
            <div className="pos-theme-presets" role="radiogroup" aria-label="Theme presets">
              {APP_THEME_PRESETS.map(preset => {
                const selected = (shop.appAccentColor || BRAND_ACCENT).toLowerCase() === preset.accent && (shop.appSidebarColor || BRAND_SIDEBAR).toLowerCase() === preset.sidebar;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`pos-theme-swatch ${selected ? 'is-selected' : ''}`}
                    onClick={() => setShop({ ...shop, appAccentColor: preset.accent, appSidebarColor: preset.sidebar })}
                  >
                    <span className="pos-theme-swatch-preview" style={{ background: preset.sidebar }}>
                      <i style={{ background: preset.accent }} />
                    </span>
                    {preset.name}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Main colour <span className="pos-label-muted">(buttons, tabs)</span>
                <input type="color" className="pos-color-input" value={shop.appAccentColor || BRAND_ACCENT} onChange={e => setShop({ ...shop, appAccentColor: e.target.value })} />
              </label>
              <label>
                Contrast colour <span className="pos-label-muted">(sidebar)</span>
                <input type="color" className="pos-color-input" value={shop.appSidebarColor || BRAND_SIDEBAR} onChange={e => setShop({ ...shop, appSidebarColor: e.target.value })} />
              </label>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Scrollbar</span>
              <div className="pos-scroll-options" role="radiogroup" aria-label="Scrollbar style">
                {([
                  { id: 'theme', label: 'Theme colour', hint: 'Matches the main colour' },
                  { id: 'grey', label: 'Grey', hint: 'Quiet, neutral' },
                  { id: 'hidden', label: 'Hidden', hint: 'Scroll with mouse / touch' },
                ] as const).map(opt => {
                  const on = (shop.appScrollbar || 'theme') === opt.id;
                  return (
                    <button key={opt.id} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => setShop({ ...shop, appScrollbar: opt.id })}>
                      <i className={`pos-scroll-swatch ${opt.id}`} />
                      <b>{opt.label}</b>
                      <small>{opt.hint}</small>
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" className="pos-secondary-action" onClick={() => setShop({ ...shop, appAccentColor: undefined, appSidebarColor: undefined, appScrollbar: undefined })}>
              Reset to OlaiBooks blue
            </button>
          </div>
          </>)}

          {settingsTab === 'tax' && (<>
          {/* Tax & Backup Card */}
          <div className="pos-data-card pos-settings-card">
            <div className="pos-data-heading">
              <div>
                <h2>Tax Rates & Excel Sync</h2>
                <span>GST rates applied during billing calculation</span>
              </div>
              <BadgeIndianRupee size={21} />
            </div>
            <div className="pos-setting-toggle">
              <span>
                <b>Enable GST Calculation</b>
                <small>Calculate CGST + SGST (or IGST) automatically on sales.</small>
              </span>
              <button
                className={`pos-switch ${taxEnabled ? 'on' : ''}`}
                onClick={() => setTaxEnabled(!taxEnabled)}
                aria-label="Toggle GST"
              >
                <i />
              </button>
            </div>
            <div className="pos-setting-toggle">
              <span>
                <b>Prices include GST</b>
                <small>{shop.hideGstBreakup ? 'On, because “Inclusive of GST” is shown on the bill: the item price already has GST in it.' : shop.taxInclusive ? 'On: item price already has GST in it (₹105 item = ₹100 + ₹5 GST at 5%).' : 'Off: GST is added on top of the item price (₹100 item + ₹5 GST = ₹105).'}</small>
              </span>
              <button
                className={`pos-switch ${shop.taxInclusive || shop.hideGstBreakup ? 'on' : ''}`}
                disabled={shop.hideGstBreakup}
                onClick={() => setShop({ ...shop, taxInclusive: !shop.taxInclusive })}
                aria-label="Toggle prices include GST"
              >
                <i />
              </button>
            </div>
            <div className="pos-setting-toggle">
              <span>
                <b>Show “Inclusive of GST” only on bill</b>
                <small>{shop.hideGstBreakup ? 'On: Bill hides CGST/SGST breakup and shows “(Inclusive of GST)” under the total amount. Reports and audit still show the GST.' : 'Off: Bill showcases the full CGST/SGST (or IGST) breakup and GST summary.'}</small>
              </span>
              <button
                className={`pos-switch ${shop.hideGstBreakup ? 'on' : ''}`}
                onClick={() => setShop({ ...shop, hideGstBreakup: !shop.hideGstBreakup })}
                aria-label="Toggle Inclusive of GST bill display"
              >
                <i />
              </button>
            </div>
            <label>
              Default GST Rate (%)
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={taxRate}
                onChange={e => setTaxRate(Math.max(0, Math.min(100, Number(e.target.value))))}
              />
            </label>

            <div className="pos-backup-block">
              <FileSpreadsheet size={21} />
              <div>
                <b>Connect Spreadsheets</b>
                <span>Export sales and products directly to Excel or Google Sheets.</span>
              </div>
              <button onClick={downloadSampleTemplate}>
                <Download size={14} /> Sample CSV
              </button>
            </div>

            <button className="pos-secondary-action pos-sheet-export" onClick={exportSales}>
              <FileSpreadsheet size={16} /> Export All Sales to Excel CSV
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className="pos-secondary-action w-full justify-center" onClick={() => void exportBackup()}>
                <ArrowDownToLine size={15} /> Device Backup
              </button>
              <label className="pos-secondary-action pos-import-button w-full justify-center cursor-pointer">
                <ArrowUpFromLine size={15} /> Restore Backup
                <input type="file" accept="application/zip,.zip,application/json,.json" onChange={e => importBackup(e.target.files?.[0])} />
              </label>
            </div>
          </div>
          {renderOwnCloudDbCard()}
          </>)}

          {settingsTab === 'invoice' && (<>
          {/* Bill numbering (financial year) & old bills from another software */}
          {(() => {
            const series = shop.billSeries || DEFAULT_BILL_SERIES;
            const resetOnApril1 = series.resetOnApril1 !== false;
            const fyNow = financialYearStart(new Date());
            const nextNow = nextBillNumber(series, sales, new Date());
            const aprilNext = nextBillNumber(series, resetOnApril1 ? [] : [...sales, { number: nextNow, date: new Date().toISOString() }], new Date(fyNow + 1, 3, 1));
            return (
              <div className="pos-data-card pos-settings-card">
                <div className="pos-data-heading">
                  <div>
                    <h2>Bill numbering &amp; April 1 reset</h2>
                    <span>
                      {resetOnApril1
                        ? `Financial year ${financialYearLabel(fyNow)} · restarts at 1 every 1 April`
                        : `Continuous numbering · keeps continuing across years`}
                    </span>
                  </div>
                  <Receipt size={21} />
                </div>
                <div className="pos-backup-status ok">
                  <CheckCircle2 size={18} />
                  <div>
                    <b>Next bill: {nextNow}</b>
                    <span>
                      Format {series.format.replace('{N}', 'number')} ·{' '}
                      {resetOnApril1
                        ? `1 April ${fyNow + 1} restarts at ${aprilNext}`
                        : `1 April ${fyNow + 1} continues at ${aprilNext}`}
                      {nextNow.length > 16 ? ' · longer than 16 characters (GST limit) — shorten the format' : ''}
                    </span>
                  </div>
                </div>
                <div className="pos-setting-toggle">
                  <span>
                    <b>Reset bill no. to 1 every 1 April</b>
                    <small>
                      {resetOnApril1
                        ? 'On: Bills continue within the financial year and automatically restart at 1 every 1 April (GST Rule 46).'
                        : 'Off: Bill number keeps continuing sequentially every year without resetting on 1 April.'}
                    </small>
                  </span>
                  <button
                    type="button"
                    className={`pos-switch ${resetOnApril1 ? 'on' : ''}`}
                    onClick={() => {
                      const nextReset = !resetOnApril1;
                      const updated: BillSeries = { ...(shop.billSeries || DEFAULT_BILL_SERIES), resetOnApril1: nextReset };
                      setShop(prev => ({ ...prev, billSeries: updated }));
                      recordAudit('settings.updated', `April 1 bill reset turned ${nextReset ? 'on' : 'off'}`);
                      notify('success', nextReset ? 'April 1 reset enabled' : 'Continuous numbering enabled', nextReset ? 'Bill number will restart at 1 every 1 April.' : 'Bill number will continue without resetting on 1 April.');
                    }}
                    aria-label="Toggle April 1 bill number reset"
                  >
                    <i />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label>
                    Bill number format <span className="pos-label-muted">({'{FY}'} = year, {'{N}'} = number)</span>
                    <input
                      value={billFormatInput}
                      onChange={e => setBillFormatInput(e.target.value)}
                      placeholder="INV/{FY}/{N}"
                    />
                  </label>
                  <label>
                    Continue from bill no. <span className="pos-label-muted">(optional start/floor)</span>
                    <input
                      type="number"
                      min={1}
                      value={billStartNextInput}
                      onChange={e => setBillStartNextInput(e.target.value)}
                      placeholder="e.g. 1 or 1533"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="pos-secondary-action" onClick={applyCustomBillSeries}>
                    <Check size={14} /> Save bill format &amp; start no.
                  </button>
                </div>
                <label>
                  Or paste last bill from your old software
                  <input
                    value={oldLastBill}
                    onChange={e => setOldLastBill(e.target.value)}
                    placeholder="Last bill number, e.g. BP/26-27/1532"
                  />
                </label>
                {oldBillPreview && ('error' in oldBillPreview
                  ? <p className="pos-help-note text-rose-700">{oldBillPreview.error}</p>
                  : <p className="pos-help-note">Next bill will be <b>{oldBillPreview.next}</b>{resetOnApril1 ? '; the number goes back to 1 on 1 April.' : '; numbering continues across 1 April.'}</p>)}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="pos-primary-action" disabled={!oldBillPreview || 'error' in oldBillPreview} onClick={applyOldLastBill}>
                    <Check size={14} /> Use this numbering
                  </button>
                  <label className={`pos-secondary-action pos-import-button cursor-pointer ${importingOldBills ? 'opacity-60' : ''}`}>
                    <ArrowUpFromLine size={14} /> {importingOldBills ? 'Importing…' : 'Import old bills (Excel / CSV / JSON)'}
                    <input type="file" accept=".xlsx,.csv,.tsv,.txt,.json" disabled={importingOldBills} onChange={e => { void importOldBills(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                </div>
                <p className="pos-help-note">Export bills from BillPOS (or any software) with Bill No, Date, Customer, Item, Qty, Rate and Total columns. Bills already here are skipped. Old bills show in Orders and reports but are not re-sent to the cloud as new sales.</p>
              </div>
            );
          })()}

          {/* Machine Printing & Invoice Templates Card */}
          <div className="pos-data-card pos-settings-card">
            <div className="pos-data-heading">
              <div>
                <h2>Machine Printing &amp; Invoice Templates</h2>
                <span>Configure thermal machine width, extra GST invoice template, and auto-print</span>
              </div>
              <Printer size={21} />
            </div>
            <label>
              Default Bill / Invoice Template
              <select
                value={invoiceTemplate}
                onChange={e => setInvoiceTemplate(e.target.value as InvoiceTemplateId)}
              >
                <option value="thermal">Thermal POS Receipt (80mm / 58mm Machine)</option>
                <option value="classic-gst">Classic GST Tax Invoice (A4 Bordered)</option>
                <option value="modern-gst">Modern Branded GST Invoice (Extra A4 Template)</option>
              </select>
            </label>
            <label>
              Thermal Machine Paper Width
              <select
                value={paperWidth}
                onChange={e => setPaperWidth(e.target.value as ThermalPaperWidth)}
              >
                <option value="80mm">80mm Standard POS Thermal Roll</option>
                <option value="58mm">58mm Compact / Handheld Machine Roll</option>
              </select>
            </label>
            <label>
              When a bill is saved
              <select
                value={autoPrintOnComplete}
                onChange={e => setAutoPrintOnComplete(e.target.value as 'none' | 'bill' | 'kot-and-bill')}
              >
                <option value="bill">Print the bill at once (fastest)</option>
                <option value="kot-and-bill">Print KOT and bill at once</option>
                <option value="none">Do not print. Show a popup with print and share buttons</option>
              </select>
            </label>
            <label className="pos-check-row">
              <input type="checkbox" checked={Boolean(shop.requireCustomer)} onChange={e => setShop(prev => ({ ...prev, requireCustomer: e.target.checked }))} />
              <span><b>Ask customer name and mobile on every bill</b><small>Off is faster: a counter bill can be saved without them. Pre-orders and client invoices always ask.</small></span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="pos-secondary-action" onClick={() => setShowTemplatePreview(v => !v)}>
                <FileText size={14} /> {showTemplatePreview ? 'Hide preview' : 'Preview this template'}
              </button>
              <button
                type="button"
                className="pos-secondary-action"
                onClick={() => {
                  try {
                    printInvoiceDocument(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate, paperWidth });
                  } catch (error) {
                    notify('error', 'Print window blocked', error instanceof Error ? error.message : 'Allow pop-ups and try again.');
                  }
                }}
              >
                <Printer size={14} /> Test print
              </button>
              <button
                type="button"
                className="pos-secondary-action"
                onClick={() => {
                  try {
                    printKitchenOrderTicket(buildSampleSale(taxRate), { paperWidth, shopName: shop.name });
                  } catch (error) {
                    notify('error', 'Print window blocked', error instanceof Error ? error.message : 'Allow pop-ups and try again.');
                  }
                }}
              >
                <Receipt size={14} /> Test KOT
              </button>
            </div>
            {showTemplatePreview && (
              <div className={`pos-template-preview ${invoiceTemplate === 'thermal' ? 'thermal' : 'a4'}`}>
                <iframe
                  title="Invoice template preview"
                  sandbox=""
                  srcDoc={buildInvoiceHtml(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate, paperWidth, autoPrint: false })}
                />
                <small>Sample bill with your logo, GSTIN and settings. Real bills use the customer’s details.</small>
              </div>
            )}
          </div>
          </>)}

          {settingsTab === 'permissions' && (
            <div className="pos-data-card pos-settings-card">
              <div className="pos-data-heading">
                <div>
                  <h2>Device permissions</h2>
                  <span>What OlaiBooks may use on this device, and how to switch it back on if blocked</span>
                </div>
                <MonitorSmartphone size={21} />
              </div>
              <PermissionsCenter
                onAllowed={(key) => {
                  if (key === 'storage') void requestPersistentStorage().then(setStoragePersistence);
                  recordAudit('settings.updated', `Device permission allowed: ${key}`);
                }}
              />
            </div>
          )}

          {settingsTab === 'security' && (<>
          {/* Offline Security & Counter PIN Lock Card */}
          <div className="pos-data-card pos-settings-card">
            <div className="pos-data-heading">
              <div>
                <h2>Offline Vault &amp; Counter PIN Lock</h2>
                <span>Protect local bills, customer records &amp; counter terminal</span>
              </div>
              <ShieldCheck size={21} className="text-emerald-600" />
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 space-y-1">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5"><Lock size={13} /> Local Vault Encryption</span>
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800">
                  {vaultEncrypted ? 'AES-GCM-256 + SHA-256' : 'Standard Storage'}
                </span>
              </div>
              <p className="text-[11px] text-emerald-800">
                All offline bills, stock, and customer records for this workspace are encrypted at rest on this device.
              </p>
            </div>
            <label>
              <span>Counter Lock PIN <span className="pos-label-muted">(4–6 digits)</span></span>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPinInput}
                  onChange={e => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={hasCounterPin ? 'Enter new 4–6 digit PIN' : 'Set 4–6 digit PIN'}
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (newPinInput.length < 4) {
                      setToast('Enter at least 4 digits for the Counter PIN.');
                      return;
                    }
                    await setOfflineCounterPin(activeTenantId, newPinInput);
                    setHasCounterPin(true);
                    setNewPinInput('');
                    setToast('✓ Counter PIN saved securely on this device.');
                    recordAudit('security.pin_set', 'Counter PIN lock set or changed');
                  }}
                  className="pos-primary-action"
                >
                  <KeyRound size={14} /> {hasCounterPin ? 'Update PIN' : 'Enable PIN'}
                </button>
              </div>
            </label>
            {hasCounterPin && (
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => { setPinInput(''); setPinError(''); setCounterLocked(true); }}
                  className="pos-secondary-action"
                >
                  <Lock size={14} /> Lock Counter Now
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await setOfflineCounterPin(activeTenantId, null);
                    setHasCounterPin(false);
                    setToast('Counter PIN lock disabled for this workspace.');
                    recordAudit('security.pin_removed', 'Counter PIN lock turned off');
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Remove PIN
                </button>
              </div>
            )}
          </div>
          </>)}
        </div>
      </div>
      )}

      {/* Sync status + audit trail */}
      {settingsTab === 'audit' && (
      <div className="pos-data-card pos-audit-card">
        <div className="pos-data-heading">
          <div>
            <h2>Sync status &amp; audit trail</h2>
            <span>Every bill, sync, stock change and setting is recorded in a tamper-evident log, stored encrypted on this device</span>
          </div>
          <AuditShieldIllustration className="w-16 h-auto" />
        </div>

        <div className="pos-sync-states">
          <div className={`pos-sync-state ${online ? 'ok' : 'warn'}`}>
            {online ? <Wifi size={18} /> : <WifiOff size={18} />}
            <div><b>{online ? 'Online' : 'Offline'}</b><span>{online ? 'Connected to the internet' : 'Billing continues on this device'}</span></div>
          </div>
          <div className={`pos-sync-state ${pendingCount ? 'warn' : 'ok'}`}>
            <CloudOff size={18} />
            <div><b>{pendingCount} waiting</b><span>{pendingCount ? 'Saved on device, not yet in cloud' : 'Nothing waiting to sync'}</span></div>
          </div>
          <div className="pos-sync-state ok">
            <Cloud size={18} />
            <div><b>{sales.filter(s => s.sync === 'synced').length} synced</b><span>{lastSyncedAt ? `Last sync ${new Date(lastSyncedAt).toLocaleString('en-IN')}` : 'No sync yet on this device'}</span></div>
          </div>
          {(() => {
            const chain = verifyAuditChain(auditLog);
            return (
              <div className={`pos-sync-state ${chain.ok ? 'ok' : 'bad'}`}>
                <ShieldCheck size={18} />
                <div><b>{chain.ok ? 'Log verified' : 'Log altered'}</b><span>{chain.ok ? `${chain.checked} entries, chain intact` : `Mismatch at entry ${(chain.brokenAt ?? 0) + 1}`}</span></div>
              </div>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Audit filter">
            {([['all', 'All'], ['sale', 'Bills'], ['sync', 'Sync & network'], ['stock', 'Stock & products'], ['settings', 'Settings & security']] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={auditFilter === id} onClick={() => setAuditFilter(id)} className={`pos-audit-filter ${auditFilter === id ? 'active' : ''}`}>{label}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" className="pos-secondary-action" onClick={requestSync}><RefreshCw size={14} /> Sync now</button>
            <button
              type="button"
              className="pos-secondary-action"
              onClick={() => {
                const rows = [['Time', 'Action', 'Details', 'Reference', 'Amount (INR)', 'By', 'Hash'], ...auditLog.map(a => [new Date(a.at).toLocaleString('en-IN'), AUDIT_LABELS[a.action] || a.action, a.summary, a.ref || '', a.amount ?? '', a.actor, a.hash])];
                download(`olaibooks-audit-${activeTenantId}-${localDate(new Date())}.csv`, `﻿${rows.map(r => r.map(csvCell).join(',')).join('\n')}`, 'text/csv;charset=utf-8');
                notify('success', 'Audit log exported', 'Open it in Excel or share it with your accountant.');
              }}
              disabled={!auditLog.length}
            >
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        <ol className="pos-audit-list">
          {(() => {
            const prefixes: Record<typeof auditFilter, string[]> = {
              all: [], sale: ['sale.'], sync: ['sync.', 'network.'], stock: ['stock.', 'product.', 'purchase.'], settings: ['settings.', 'logo.', 'backup.', 'security.'],
            };
            const list = auditLog
              .filter(a => auditFilter === 'all' || prefixes[auditFilter].some(p => a.action.startsWith(p)))
              .slice(-60)
              .reverse();
            if (!list.length) {
              return <li className="pos-audit-empty">Nothing recorded here yet. Your next bill or change will show up instantly.</li>;
            }
            return list.map(a => (
              <li key={a.id} className={`pos-audit-item sev-${auditSeverity(a.action)}`}>
                <span className="pos-audit-dot" />
                <div className="pos-audit-main">
                  <b>{AUDIT_LABELS[a.action] || a.action}</b>
                  <span>{a.summary}</span>
                </div>
                <div className="pos-audit-meta">
                  {typeof a.amount === 'number' && <b>{money(a.amount)}</b>}
                  <span>{new Date(a.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <code title="Chain hash">#{a.hash}</code>
                </div>
              </li>
            ));
          })()}
        </ol>
      </div>
      )}
    </section>
  );
}
