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
