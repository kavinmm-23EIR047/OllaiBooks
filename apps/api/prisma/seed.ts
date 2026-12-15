import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding OlaiBooks Main DB (tenants, profiles, subscriptions)...');

  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
  const initialPassword = process.env.PLATFORM_ADMIN_PASSWORD;
  if (!email || !initialPassword || initialPassword.length < 12) {
    throw new Error('Set PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD (12+ characters) before running the database seed.');
  }

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const passwordHash = await bcrypt.hash(initialPassword, 12);
    user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'System',
        lastName: 'Admin',
        phone: '+919876543210',
        isPlatformAdmin: true,
      },
    });
  } else if (!user.isPlatformAdmin) {
    user = await prisma.user.update({ where: { id: user.id }, data: { isPlatformAdmin: true } });
  }

  let tenant = await prisma.tenant.findUnique({ where: { slug: 'acme-corp' } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        id: 'tenant-acme-corp-001',
        name: 'Acme Corporation',
        slug: 'acme-corp',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      },
    });
  }

  await prisma.businessProfile.upsert({
    where: { tenantId: tenant.id },
    create: {
      tenantId: tenant.id,
      legalName: 'Acme Corporation Pvt Ltd',
      tradeName: 'Acme Store',
      gstin: '29ABCDE1234F1Z5',
      panNumber: 'ABCDE1234F',
      email: 'billing@acmestore.in',
      phone: '+919876543210',
      streetAddress: '100 Innovation Boulevard',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India',
      invoicePrefix: 'INV-',
      invoiceNextNumber: 1001,
      bankName: 'HDFC Bank',
      accountNumber: '50100012345678',
      ifscCode: 'HDFC0001234',
      upiId: 'acme@hdfcbank',
    },
    update: {},
  });

  await prisma.tenantMember.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
    create: {
      tenantId: tenant.id,
      userId: user.id,
      role: 'OWNER',
      permissions: ['*'],
    },
    update: {},
  });

  const starterPlan = await prisma.subscriptionPlan.upsert({
    where: { code: 'STARTER' },
    create: {
      code: 'STARTER',
      name: 'Offline POS (₹7,000 Setup + ₹1,200/mo)',
      description: '₹7,000 one-time Offline POS setup + ₹1,200/month maintenance · 15-day free trial',
      tier: 'STARTER',
      priceMonthly: 1200,
      priceAnnual: 14400,
      maxWebsites: 1,
      maxStaff: 5,
      customBranding: true,
      isActive: true,
    },
    update: { isActive: true },
  });

  const existingSub = await prisma.tenantSubscription.findFirst({ where: { tenantId: tenant.id } });
  if (!existingSub) {
    const now = new Date();
    const trialEnd = new Date(now.getTime() + 15 * 86400000);
    await prisma.tenantSubscription.create({
      data: {
        tenantId: tenant.id,
        planId: starterPlan.id,
        status: 'TRIALING',
        billingInterval: 'monthly',
        currentPeriodStart: now,
        currentPeriodEnd: trialEnd,
      },
    });
  }

  console.log('OlaiBooks Main DB seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
