export type BusinessCategoryPreset =
  | 'bakery'
  | 'boutique'
  | 'restaurant'
  | 'salon'
  | 'grocery'
  | 'electronics'
  | 'pharmacy'
  | 'software'
  | 'general';

export interface TenantFeatureToggles {
  billing: boolean;
  orders: boolean;
  websiteOrders: boolean;
  purchases: boolean;
  /** Set once Purchases became available to software companies; a saved `purchases: false` without it is only the old default. */
  purchasesReviewed?: boolean;
  inventory: boolean;
  products: boolean;
  reports: boolean;
  kot: boolean;
  tables: boolean;
  preorders: boolean;
  customDesignNotes: boolean;
  variants: boolean;
  gst: boolean;
  calculator: boolean;
  settings: boolean;
  salary: boolean;
  /** Profit, expenses and audit checks. */
  profit: boolean;
  sop: boolean;
  /** Stock used and cost of each product. */
  recipes: boolean;
  batchExpiry: boolean;
  /** Cake details, measurements, IMEI, doctor… asked while billing. */
  orderDetails: boolean;
}

export interface TenantCustomLabels {
  catalogTitle?: string;
  notesLabel?: string;
  notesPlaceholder?: string;
  dateLabel?: string;
  orderTypes?: string[];
  extraCategories?: string[];
  hiddenCategories?: string[];
}

export interface TenantWebhookFieldMapping {
  externalOrderId?: string;
  orderNumber?: string;
  orderDate?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerPincode?: string;
  itemsPath?: string;
  itemSku?: string;
  itemName?: string;
  itemVariant?: string;
  itemQty?: string;
  itemPrice?: string;
  subtotal?: string;
  deliveryCharge?: string;
  convenienceFee?: string;
  discount?: string;
  gst?: string;
  total?: string;
  deliveryDate?: string;
  deliverySlot?: string;
  notes?: string;
}

export interface TenantWebhookBillingRules {
  defaultGstRate?: number;
  taxInclusiveByDefault?: boolean;
  convenienceFeePercent?: number;
  flatConvenienceFee?: number;
  roundConvenienceFee?: boolean;
  defaultPaymentStatus?: string;
  defaultPaymentMethod?: string;
}

export interface TenantWebhookConfig {
  preset?: 'standard' | 'mongodb-ecommerce' | 'custom';
  fieldMap?: TenantWebhookFieldMapping;
  billingRules?: TenantWebhookBillingRules;
}

export interface TenantAppConfig {
  category: BusinessCategoryPreset;
  categoryLabel?: string;
  features: TenantFeatureToggles;
  labels?: TenantCustomLabels;
  webhook?: TenantWebhookConfig;
}

export const WEBHOOK_FIELD_PRESETS: Record<'standard' | 'mongodb-ecommerce', TenantWebhookConfig> = {
  standard: {
    preset: 'standard',
    fieldMap: {
      externalOrderId: 'externalOrderId',
      orderNumber: 'orderNumber',
      customerName: 'customer.name',
      customerPhone: 'customer.phone',
      customerAddress: 'customer.address',
      customerCity: 'customer.city',
      customerState: 'customer.state',
      customerPincode: 'customer.pincode',
      itemsPath: 'items',
      itemSku: 'sku',
      itemName: 'name',
      itemVariant: 'variant',
      itemQty: 'quantity',
      itemPrice: 'unitPrice | price',
      subtotal: 'subtotal',
      deliveryCharge: 'shipping | deliveryCharge',
      convenienceFee: 'convenienceFee | convenience_fee',
      discount: 'discount',
      gst: 'gst',
      total: 'total',
      paymentStatus: 'paymentStatus | payment_status',
      paymentMethod: 'paymentMethod | payment_method',
      orderStatus: 'orderStatus | status',
      deliveryDate: 'deliveryDate',
      deliverySlot: 'deliverySlot',
      notes: 'notes',
    },
    billingRules: {
      defaultGstRate: 5,
      taxInclusiveByDefault: true,
      convenienceFeePercent: 0,
      flatConvenienceFee: 0,
      roundConvenienceFee: true,
      defaultPaymentStatus: '',
      defaultPaymentMethod: '',
    },
  },
  'mongodb-ecommerce': {
    preset: 'mongodb-ecommerce',
    fieldMap: {
      externalOrderId: '_id | orderNumber',
      orderNumber: 'orderNumber | trackingCode',
      customerName: 'address.fullName | customer.name',
      customerPhone: 'address.phone | customer.phone',
      customerAddress: 'address.houseNo + address.street + address.landmark',
      customerCity: 'address.city | customer.city',
      customerState: 'address.state | customer.state',
      customerPincode: 'address.pincode | customer.pincode',
      itemsPath: 'items',
      itemSku: 'sku',
      itemName: 'name | productName',
      itemVariant: 'weight | variant',
      itemQty: 'quantity | qty',
      itemPrice: 'price | unitPrice | sellingPrice',
      subtotal: 'subtotal',
      deliveryCharge: 'deliveryCharge | shipping',
      convenienceFee: 'convenienceFee | convenience_fee',
      discount: 'discount',
      gst: 'gst',
      total: 'total',
      paymentStatus: 'paymentStatus | payment_status',
      paymentMethod: 'paymentMethod | payment_method',
      orderStatus: 'orderStatus | status',
      deliveryDate: 'deliveryDate',
      deliverySlot: 'deliverySlot',
      notes: 'notes',
    },
    billingRules: {
      taxInclusiveByDefault: true,
      convenienceFeePercent: 2.5,
      flatConvenienceFee: 0,
      roundConvenienceFee: true,
      defaultPaymentStatus: 'PAID',
      defaultPaymentMethod: 'ONLINE',
    },
  },
};

export interface CategoryPresetDefinition {
  id: BusinessCategoryPreset;
  title: string;
  shortHint: string;
  catalogTitle: string;
  itemSingular: string;
  itemPlural: string;
  dateLabel: string;
  dateTitle: string;
  notesLabel: string;
  notesPlaceholder: string;
  orderTypes: string[];
  customerLabel: string;
  searchPlaceholder: string;
  suggestedCategories: string[];
  defaultFeatures: TenantFeatureToggles;
}

const ALL_ON: TenantFeatureToggles = {
  billing: true,
  orders: true,
  websiteOrders: true,
  purchases: true,
  inventory: true,
  products: true,
  reports: true,
  kot: false,
  tables: false,
  preorders: true,
  customDesignNotes: true,
  variants: true,
  gst: true,
  calculator: true,
  settings: true,
  salary: true,
  profit: true,
  sop: true,
  recipes: true,
  batchExpiry: false,
  orderDetails: true,
};

export const BUSINESS_CATEGORY_PRESETS: Record<BusinessCategoryPreset, CategoryPresetDefinition> = {
  bakery: {
    id: 'bakery',
    title: 'Bakery & Confectionery',
    shortHint: 'Cakes, preorders, KOT & custom cake notes',
    catalogTitle: 'Bakery products',
    itemSingular: 'bakery item',
    itemPlural: 'bakery items',
    dateLabel: 'Pickup / due time',
    dateTitle: 'Cake pickup or delivery time',
    notesLabel: 'Order details',
    notesPlaceholder: 'Cake message, flavor, size, or pickup notes',
    orderTypes: ['Counter sale', 'Preorder sale'],
    customerLabel: 'Customer',
    searchPlaceholder: 'Search bakery item or code…',
    suggestedCategories: ['Cakes', 'Pastries', 'Breads', 'Beverages', 'Snacks'],
    defaultFeatures: { ...ALL_ON, kot: true, tables: false, batchExpiry: true },
  },
  boutique: {
    id: 'boutique',
    title: 'Boutique & Apparel',
    shortHint: 'Sizes, colours, tailoring measurements & trial dates',
    catalogTitle: 'Boutique collection',
    itemSingular: 'garment or stitching',
    itemPlural: 'garments & services',
    dateLabel: 'Trial / delivery date',
    dateTitle: 'Trial or garment delivery date',
    notesLabel: 'Measurements & fitting notes',
    notesPlaceholder: 'Size, blouse/kurti measurements, alteration or fabric notes',
    orderTypes: ['Ready-to-wear', 'Custom stitching', 'Alteration'],
    customerLabel: 'Client',
    searchPlaceholder: 'Search outfit, SKU, or fabric…',
    suggestedCategories: ['Sarees', 'Kurtis', 'Dresses', 'Fabrics', 'Stitching & Alteration', 'Accessories'],
    defaultFeatures: { ...ALL_ON, kot: false, tables: false },
  },
  restaurant: {
    id: 'restaurant',
    title: 'Restaurant & Café',
    shortHint: 'Menu, dine-in tables, takeaway & KOT printing',
    catalogTitle: 'Menu & dishes',
    itemSingular: 'menu item',
    itemPlural: 'menu items',
    dateLabel: 'Pickup / delivery time',
    dateTitle: 'Pickup or delivery time',
    notesLabel: 'Kitchen notes',
    notesPlaceholder: 'Dietary requests or kitchen instructions',
    orderTypes: ['Counter sale', 'Dine-in', 'Takeaway', 'Delivery', 'Preorder sale'],
    customerLabel: 'Guest',
    searchPlaceholder: 'Search menu or item code…',
    suggestedCategories: ['Starters', 'Main Course', 'Beverages', 'Desserts', 'Combos'],
    defaultFeatures: { ...ALL_ON, kot: true, tables: true, customDesignNotes: false, batchExpiry: true },
  },
  salon: {
    id: 'salon',
    title: 'Salon & Spa',
    shortHint: 'Services, appointments, stylist notes & retail',
    catalogTitle: 'Services & products',
    itemSingular: 'service or product',
    itemPlural: 'services and products',
    dateLabel: 'Appointment time',
    dateTitle: 'Appointment date and time',
    notesLabel: 'Service notes',
    notesPlaceholder: 'Stylist, treatment, or customer instructions',
    orderTypes: ['Counter sale', 'Appointment', 'Preorder sale'],
    customerLabel: 'Client',
    searchPlaceholder: 'Search service, product, or code…',
    suggestedCategories: ['Hair Care', 'Skin & Facial', 'Spa', 'Bridal', 'Retail Products'],
    defaultFeatures: { ...ALL_ON, kot: false, tables: false },
  },
  grocery: {
    id: 'grocery',
    title: 'Supermarket & Grocery',
    shortHint: 'Fast counter billing, weight packs & stock',
    catalogTitle: 'Grocery & staples',
    itemSingular: 'item',
    itemPlural: 'items',
    dateLabel: 'Delivery time',
    dateTitle: 'Delivery slot',
    notesLabel: 'Pack / delivery notes',
    notesPlaceholder: 'Delivery instructions or pack notes',
    orderTypes: ['Counter sale', 'Home delivery'],
    customerLabel: 'Customer',
    searchPlaceholder: 'Search item name or barcode…',
    suggestedCategories: ['Groceries', 'Dairy & Bread', 'Beverages', 'Snacks', 'Household'],
    defaultFeatures: { ...ALL_ON, kot: false, tables: false, preorders: false, customDesignNotes: false, batchExpiry: true },
  },
  electronics: {
    id: 'electronics',
    title: 'Electronics & Mobile Store',
    shortHint: 'Serial/IMEI notes, warranty & repair bookings',
    catalogTitle: 'Devices & accessories',
    itemSingular: 'device or item',
    itemPlural: 'devices & items',
    dateLabel: 'Pickup / service date',
    dateTitle: 'Service or delivery date',
    notesLabel: 'IMEI / serial / warranty notes',
    notesPlaceholder: 'Serial number, IMEI, warranty or repair details',
    orderTypes: ['Counter sale', 'Repair / Service', 'Preorder sale'],
    customerLabel: 'Customer',
    searchPlaceholder: 'Search model, brand, or SKU…',
    suggestedCategories: ['Mobiles', 'Accessories', 'Audio', 'Laptops', 'Repairs & Service'],
    defaultFeatures: { ...ALL_ON, kot: false, tables: false },
  },
  pharmacy: {
    id: 'pharmacy',
    title: 'Healthcare & Pharmacy',
    shortHint: 'Medicines, prescription notes & GST',
    catalogTitle: 'Medicines & healthcare',
    itemSingular: 'medicine',
    itemPlural: 'medicines',
    dateLabel: 'Refill / delivery date',
    dateTitle: 'Refill or delivery date',
    notesLabel: 'Doctor / prescription notes',
    notesPlaceholder: 'Doctor name, dosage or prescription reference',
    orderTypes: ['Counter sale', 'Home delivery'],
    customerLabel: 'Patient',
    searchPlaceholder: 'Search medicine, salt, or code…',
    suggestedCategories: ['Tablets & Capsules', 'Syrups', 'Personal Care', 'Surgical', 'Supplements'],
    defaultFeatures: { ...ALL_ON, kot: false, tables: false, preorders: false, customDesignNotes: false, variants: false, batchExpiry: true },
  },
  software: {
    id: 'software',
    title: 'Software & IT Services',
    shortHint: 'Client invoices, services, subscriptions & pending amounts',
    catalogTitle: 'Software products & services',
    itemSingular: 'service or software product',
    itemPlural: 'services and software products',
    dateLabel: 'Payment due date',
    dateTitle: 'Invoice payment due date',
    notesLabel: 'Project / client notes',
    notesPlaceholder: 'Project scope, subscription plan, support notes or payment terms',
    orderTypes: ['Project invoice', 'Product sale', 'Subscription renewal', 'Support / maintenance'],
    customerLabel: 'Client',
    searchPlaceholder: 'Search service, software product, or code…',
    suggestedCategories: ['Software Licenses', 'Web Development', 'App Development', 'Subscriptions', 'Support & Maintenance'],
    defaultFeatures: {
      ...ALL_ON,
      websiteOrders: false,
      purchasesReviewed: true,
      inventory: false,
      kot: false,
      tables: false,
      customDesignNotes: false,
      recipes: false,
    },
  },
  general: {
    id: 'general',
    title: 'General Retail & Business',
    shortHint: 'Flexible counter billing, GST, stock & reports',
    catalogTitle: 'Products & services',
    itemSingular: 'item',
    itemPlural: 'items',
    dateLabel: 'Delivery / due',
    dateTitle: 'Delivery or due time',
    notesLabel: 'Order notes / reference',
    notesPlaceholder: 'Special instructions or bill notes',
    orderTypes: ['Counter sale', 'Preorder sale'],
    customerLabel: 'Customer',
    searchPlaceholder: 'Search item name or code…',
    suggestedCategories: ['General', 'Services', 'Accessories'],
    defaultFeatures: { ...ALL_ON },
  },
};

export const FEATURE_TOGGLE_DEFS: Array<{
  key: keyof TenantFeatureToggles;
  label: string;
  hint: string;
  group: 'modules' | 'billing';
}> = [
  { key: 'billing', label: 'New Bill / Client Invoice', hint: 'Main billing screen and checkout', group: 'modules' },
  { key: 'orders', label: 'Orders Book', hint: 'Shop orders & unified order history', group: 'modules' },
  { key: 'websiteOrders', label: 'Website Orders & Integrations', hint: 'Online website order inbox & API link', group: 'modules' },
  { key: 'purchases', label: 'Purchases & Supplier Bills', hint: 'Supplier bills & purchase register', group: 'modules' },
  { key: 'inventory', label: 'Stock / Raw Materials', hint: 'Stock tracking & low-stock alerts', group: 'modules' },
  { key: 'products', label: 'Products & Catalog', hint: 'Add, edit & import sellable items', group: 'modules' },
  { key: 'reports', label: 'Sales & Purchase Reports', hint: 'GST registers, Excel & PDF reports', group: 'modules' },
  { key: 'settings', label: 'Store & Tax Settings', hint: 'Show Settings tab to this business', group: 'modules' },
  { key: 'salary', label: 'Staff & Salary', hint: 'Attendance, advances, salary payable and paid', group: 'modules' },
  { key: 'profit', label: 'Profit & Audit', hint: 'Expenses, profit per item and audit checks', group: 'modules' },
  { key: 'sop', label: 'SOP Checklists', hint: 'Daily, weekly and monthly work checklists', group: 'modules' },
  { key: 'recipes', label: 'Recipe & Stock per Sale', hint: 'Stock used by each product; sales reduce stock', group: 'billing' },
  { key: 'batchExpiry', label: 'Batch & Expiry Dates', hint: 'Batch numbers and expiry alerts in Stock', group: 'billing' },
  { key: 'orderDetails', label: 'Business Details on Bill', hint: 'Cake details, measurements, IMEI, doctor or project', group: 'billing' },
  { key: 'kot', label: 'Print KOT (Kitchen Ticket)', hint: 'Show Kitchen Order Ticket buttons', group: 'billing' },
  { key: 'tables', label: 'Dine-in Tables', hint: 'Show restaurant table selector in billing', group: 'billing' },
  { key: 'preorders', label: 'Preorders & Delivery Dates', hint: 'Allow scheduling delivery/trial dates & advances', group: 'billing' },
  { key: 'customDesignNotes', label: 'Custom Design / Measurements & Photo', hint: 'Allow attaching design photo & notes per item', group: 'billing' },
  { key: 'variants', label: 'Variants & Add-on Choices', hint: 'Sizes, weights, flavours & add-on pricing', group: 'billing' },
  { key: 'gst', label: 'GST Tax Calculation', hint: 'Enable CGST/SGST/IGST billing options', group: 'billing' },
  { key: 'calculator', label: 'Quick Calculator', hint: 'Show Calculator button in top bar', group: 'billing' },
];

export function inferCategoryFromBusinessType(businessType?: string): BusinessCategoryPreset {
  const type = String(businessType || '').toLowerCase();
  if (/software|it service|it company|information technology|web development|app development|saas|digital agency|automation|software company|technology company|technology services/.test(type)) return 'software';
  if (/boutique|apparel|fashion|cloth|tailor|saree|garment|wear/.test(type)) return 'boutique';
  if (/salon|\bspa\b|beauty|barber/.test(type)) return 'salon';
  if (/restaurant|cafe|café|hotel|food service|kitchen/.test(type)) return 'restaurant';
  if (/bakery|confectionery|patisserie|cake/.test(type)) return 'bakery';
  if (/grocer|supermarket|kirana|(^|[^s])mart\b/.test(type)) return 'grocery';
  if (/electron|mobile|phone|tech|laptop|computer|hardware/.test(type)) return 'electronics';
  if (/pharma|clinic|medical|health|chemist/.test(type)) return 'pharmacy';
  return 'general';
}

export function defaultConfigForCategory(category: BusinessCategoryPreset): TenantAppConfig {
  const preset = BUSINESS_CATEGORY_PRESETS[category] || BUSINESS_CATEGORY_PRESETS.general;
  return {
    category: preset.id,
    categoryLabel: preset.title,
    features: { ...preset.defaultFeatures },
    labels: {
      catalogTitle: preset.catalogTitle,
      notesLabel: preset.notesLabel,
      notesPlaceholder: preset.notesPlaceholder,
      dateLabel: preset.dateLabel,
      orderTypes: [...preset.orderTypes],
      extraCategories: [...preset.suggestedCategories],
      hiddenCategories: [],
    },
  };
}

export function resolveTenantAppConfig(
  rawConfig?: Partial<TenantAppConfig> | null,
  fallbackBusinessType?: string,
): {
  config: TenantAppConfig;
  preset: CategoryPresetDefinition;
  hasAdminOverride: boolean;
} {
  const hasAdminOverride = Boolean(rawConfig && typeof rawConfig === 'object' && rawConfig.category);
  const category = (rawConfig?.category && BUSINESS_CATEGORY_PRESETS[rawConfig.category])
    ? rawConfig.category
    : inferCategoryFromBusinessType(fallbackBusinessType);
  const preset = BUSINESS_CATEGORY_PRESETS[category] || BUSINESS_CATEGORY_PRESETS.general;
  const features: TenantFeatureToggles = {
    ...preset.defaultFeatures,
    ...(rawConfig?.features || {}),
  };
  // Software accounts saved before Purchases was offered carry the old default, not an Admin choice.
  if (category === 'software' && !rawConfig?.features?.purchasesReviewed) {
    features.purchases = true;
    features.purchasesReviewed = true;
  }
  const labels: TenantCustomLabels = {
    catalogTitle: rawConfig?.labels?.catalogTitle?.trim() || preset.catalogTitle,
    notesLabel: rawConfig?.labels?.notesLabel?.trim() || preset.notesLabel,
    notesPlaceholder: rawConfig?.labels?.notesPlaceholder?.trim() || preset.notesPlaceholder,
    dateLabel: rawConfig?.labels?.dateLabel?.trim() || preset.dateLabel,
    orderTypes: rawConfig?.labels?.orderTypes?.length ? rawConfig.labels.orderTypes : preset.orderTypes,
    extraCategories: Array.isArray(rawConfig?.labels?.extraCategories)
      ? rawConfig!.labels!.extraCategories!
      : (hasAdminOverride ? preset.suggestedCategories : []),
    hiddenCategories: Array.isArray(rawConfig?.labels?.hiddenCategories) ? rawConfig!.labels!.hiddenCategories! : [],
  };
  return {
    hasAdminOverride,
    preset,
    config: {
      category,
      categoryLabel: rawConfig?.categoryLabel?.trim() || preset.title,
      features,
      labels,
      ...(rawConfig?.webhook ? { webhook: rawConfig.webhook } : {}),
    },
  };
}
