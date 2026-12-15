#!/usr/bin/env node
/**
 * Migrates ONLY the lean OlaiBooks Main DB tables from an older Neon Postgres
 * database (old 38-table schema) into the new Supabase Postgres database
 * (new 13-table control-plane schema).
 *
 * Skips all removed bulk/voice/WhatsApp/CRM/sales/invoice/product/customer tables.
 *
 * Usage (PowerShell):
 *   $env:OLD_DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
 *   $env:NEW_DATABASE_URL="postgresql://postgres.<ref>:<pass>@aws-0-eu-west-2.pooler.supabase.com:5432/postgres?sslmode=require"
 *   node apps/api/scripts/migrate-maindb-from-neon.js
 */
'use strict';

const { Client } = require('pg');

const TABLES_IN_ORDER = [
  'tenants',
  'users',
  'subscription_plans',
  'app_releases',
  'business_profiles',
  'tenant_members',
  'tenant_subscriptions',
  'subscription_invoices',
  'connected_websites',
  'orders',
  'order_items',
  'webhook_events',
  'audit_logs',
];

function buildPgConfig(rawUrl) {
  const url = new URL(String(rawUrl || '').trim());
  const sslmode = (url.searchParams.get('sslmode') || '').toLowerCase();
  url.searchParams.delete('sslmode');
  url.searchParams.delete('channel_binding');
  url.searchParams.delete('pgbouncer');
  const isLocal = /^(localhost|127\.\d+\.\d+\.\d+|::1)$/i.test(url.hostname);
  const ssl = sslmode === 'disable' || (isLocal && !sslmode)
    ? false
    : { rejectUnauthorized: false };
  return { connectionString: url.toString(), ssl, connectionTimeoutMillis: 20000 };
}

async function getColumns(client, tableName) {
  const { rows } = await client.query(
    `SELECT column_name, data_type, udt_name
       FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position`,
    [tableName],
  );
  return rows;
}

function formatParamValue(val, colMeta) {
  if (val === null || val === undefined) return null;
  if (colMeta.udt_name === 'jsonb' || colMeta.udt_name === 'json') {
    return typeof val === 'string' ? val : JSON.stringify(val);
  }
  return val;
}

function placeholderFor(index, colMeta) {
  if (colMeta.udt_name === 'jsonb') return `$${index}::jsonb`;
  if (colMeta.udt_name === 'json') return `$${index}::json`;
  if (colMeta.data_type === 'USER-DEFINED') return `$${index}::public."${colMeta.udt_name}"`;
  if (colMeta.udt_name === '_text') return `$${index}::text[]`;
  return `$${index}`;
}

async function copyTable(source, target, tableName, planIdRemap) {
  const [srcCols, dstCols] = await Promise.all([
    getColumns(source, tableName),
    getColumns(target, tableName),
  ]);
  if (!srcCols.length) {
    console.log(`- skip ${tableName}: not found in source DB`);
    return 0;
  }
  if (!dstCols.length) {
    console.log(`- skip ${tableName}: not found in target DB (run prisma db push first)`);
    return 0;
  }

  const srcNames = new Set(srcCols.map((c) => c.column_name));
  const commonCols = dstCols.filter((c) => srcNames.has(c.column_name));

  let selectSql;
  let extraOrderCols = [];
  if (tableName === 'orders' && !srcNames.has('customerName') && srcNames.has('customerId')) {
    // Old schema stored customerName/Email/Phone on customers; pull them into Order directly.
    const hasCustomers = (await getColumns(source, 'customers')).length > 0;
    const baseSelect = commonCols.map((c) => `o."${c.column_name}"`).join(', ');
    const dstMap = new Map(dstCols.map((c) => [c.column_name, c]));
    extraOrderCols = ['customerName', 'customerEmail', 'customerPhone']
      .map((name) => dstMap.get(name))
      .filter(Boolean);
    selectSql = hasCustomers
      ? `SELECT ${baseSelect},
                COALESCE(c.name, 'Website customer') AS "customerName",
                c.email AS "customerEmail",
                c.phone AS "customerPhone"
           FROM public."orders" o
           LEFT JOIN public."customers" c ON c.id = o."customerId"`
      : `SELECT ${baseSelect},
                'Website customer'::text AS "customerName",
                NULL::text AS "customerEmail",
                NULL::text AS "customerPhone"
           FROM public."orders" o`;
  } else {
    selectSql = `SELECT ${commonCols.map((c) => `"${c.column_name}"`).join(', ')} FROM public."${tableName}"`;
  }

  const { rows } = await source.query(selectSql);
  if (!rows.length) {
    console.log(`- ${tableName}: 0 rows in source`);
    return 0;
  }

  const insertCols = [...commonCols, ...extraOrderCols];
  const colListSql = insertCols.map((c) => `"${c.column_name}"`).join(', ');

  let inserted = 0;
  for (const row of rows) {
    const mapped = { ...row };
    if (tableName === 'tenant_subscriptions' && mapped.planId && planIdRemap.has(mapped.planId)) {
      mapped.planId = planIdRemap.get(mapped.planId);
    }

    const values = insertCols.map((c) => formatParamValue(mapped[c.column_name], c));
    const placeholders = insertCols.map((c, idx) => placeholderFor(idx + 1, c)).join(', ');

    const res = await target.query(
      `INSERT INTO public."${tableName}" (${colListSql}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
      values,
    );
    inserted += res.rowCount || 0;

    // If subscription_plans already had a plan with the same code (e.g. STARTER), map old planId -> existing target planId.
    if (tableName === 'subscription_plans' && row.code && row.id) {
      const existing = await target.query(`SELECT id FROM public."subscription_plans" WHERE code = $1 LIMIT 1`, [row.code]);
      if (existing.rows[0]?.id && existing.rows[0].id !== row.id) {
        planIdRemap.set(row.id, existing.rows[0].id);
      }
    }
  }

  console.log(`+ ${tableName}: ${inserted}/${rows.length} row(s) copied`);
  return inserted;
}

async function main() {
  const oldUrl = process.env.OLD_DATABASE_URL || process.env.NEON_DATABASE_URL;
  const newUrl = process.env.NEW_DATABASE_URL || process.env.DATABASE_URL;

  if (!oldUrl || !newUrl) {
    console.error('Set both OLD_DATABASE_URL (Neon) and NEW_DATABASE_URL (Supabase) before running.');
    process.exit(1);
  }
  if (oldUrl === newUrl) {
    console.error('OLD_DATABASE_URL and NEW_DATABASE_URL must be different databases.');
    process.exit(1);
  }

  const source = new Client(buildPgConfig(oldUrl));
  const target = new Client(buildPgConfig(newUrl));

  await source.connect();
  await target.connect();

  try {
    console.log('Connected to Old Neon (source) and New Supabase (target). Copying lean Main DB tables...');
    const planIdRemap = new Map();
    for (const table of TABLES_IN_ORDER) {
      await copyTable(source, target, table, planIdRemap);
    }
    console.log('Migration complete. Old Neon data was left untouched (read-only).');
  } finally {
    await source.end().catch(() => undefined);
    await target.end().catch(() => undefined);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed:', err?.message || err);
    process.exit(1);
  });
}

module.exports = { TABLES_IN_ORDER, formatParamValue, placeholderFor, copyTable };
