// Run: sucrase-node apps/web/src/lib/__tests__/tenant-config.check.ts
import assert from 'node:assert/strict';
import {
  defaultConfigForCategory,
  inferCategoryFromBusinessType,
  resolveTenantAppConfig,
} from '../tenant-config';

assert.equal(inferCategoryFromBusinessType('Boutique & Apparel'), 'boutique');
assert.equal(inferCategoryFromBusinessType('Bakery & Confectionery'), 'bakery');
assert.equal(inferCategoryFromBusinessType('Restaurant'), 'restaurant');
assert.equal(inferCategoryFromBusinessType('Software & IT Services'), 'software');

const software = defaultConfigForCategory('software');
assert.equal(software.categoryLabel, 'Software & IT Services');
assert.equal(software.features.inventory, false, 'Software clients do not get retail stock by default');
assert.equal(software.features.purchases, true, 'Software clients can record purchases');
const { purchasesReviewed: _reviewed, ...oldSoftwareFeatures } = software.features;
assert.equal(resolveTenantAppConfig({ ...software, features: { ...oldSoftwareFeatures, purchases: false } }).config.features.purchases, true, 'Old saved software default no longer hides Purchases');
assert.equal(resolveTenantAppConfig({ ...software, features: { ...software.features, purchases: false } }).config.features.purchases, false, 'Admin can still hide Purchases for a software client');
assert.equal(software.labels?.orderTypes?.[0], 'Project invoice');
assert.ok(software.labels?.extraCategories?.includes('Subscriptions'));

const boutique = defaultConfigForCategory('boutique');
assert.equal(boutique.features.kot, false, 'Boutique hides KOT by default');
assert.equal(boutique.features.tables, false, 'Boutique hides Tables by default');
assert.equal(boutique.features.customDesignNotes, true, 'Boutique enables Measurements / design notes');
assert.ok(boutique.labels?.extraCategories?.includes('Sarees'));

const customized = resolveTenantAppConfig({
  ...boutique,
  features: { ...boutique.features, purchases: false },
  labels: {
    ...boutique.labels,
    extraCategories: ['Bridal Wear', 'Kurtis'],
    hiddenCategories: ['Accessories'],
  },
}, 'Bakery & Confectionery');

assert.equal(customized.hasAdminOverride, true);
assert.equal(customized.config.category, 'boutique', 'Admin override wins over shop businessType');
assert.equal(customized.config.features.purchases, false, 'Admin can hide Purchases');
assert.deepEqual(customized.config.labels?.extraCategories, ['Bridal Wear', 'Kurtis']);
assert.deepEqual(customized.config.labels?.hiddenCategories, ['Accessories']);

console.log('ok  tenant config: category presets, Admin overrides, add/remove/hide categories & feature toggles');
