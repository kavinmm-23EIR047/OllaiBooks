import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function numberValue(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({})) as { businessContext?: unknown };
    const context = body.businessContext;

    if (!context || typeof context !== 'object') {
      return NextResponse.json({
        anomaliesFound: 0,
        anomalies: [],
        aiEvaluation: 'No shop data snapshot was available. Run the audit again after the workspace finishes loading.',
      });
    }

    const snapshot = context as {
      salesSummary?: Record<string, unknown>;
      unpaidBills?: Array<Record<string, unknown>>;
      purchasesSummary?: Record<string, unknown>;
      websiteOrdersSummary?: Record<string, unknown>;
    };
    const anomalies: string[] = [];

    const allTimeRevenue = numberValue(snapshot.salesSummary?.allTimeRevenue);
    const todayRevenue = numberValue(snapshot.salesSummary?.todayRevenue);
    const monthRevenue = numberValue(snapshot.salesSummary?.thisMonthRevenue);
    const allTimeBills = numberValue(snapshot.salesSummary?.allTimeBills);
    const todayBills = numberValue(snapshot.salesSummary?.todayBills);
    const thisMonthBills = numberValue(snapshot.salesSummary?.thisMonthBills);

    if (allTimeRevenue < 0) anomalies.push('All-time revenue is negative.');
    if (todayRevenue < 0) anomalies.push('Today revenue is negative.');
    if (monthRevenue < 0) anomalies.push('This-month revenue is negative.');
    if (allTimeBills < 0) anomalies.push('All-time bill count is negative.');
    if (todayBills < 0) anomalies.push('Today bill count is negative.');
    if (thisMonthBills < 0) anomalies.push('This-month bill count is negative.');

    for (const bill of snapshot.unpaidBills || []) {
      const total = numberValue(bill.total);
      const balanceDue = numberValue(bill.balanceDue);
      if (balanceDue < 0) {
        anomalies.push(`Bill ${String(bill.number || 'unknown')} has a negative outstanding balance.`);
      } else if (balanceDue > total) {
        anomalies.push(`Bill ${String(bill.number || 'unknown')} has outstanding balance above its bill total.`);
      }
    }

    if (numberValue(snapshot.purchasesSummary?.totalSpend) < 0) {
      anomalies.push('Purchase spend is negative.');
    }
    if (numberValue(snapshot.websiteOrdersSummary?.totalCount) < 0) {
      anomalies.push('Website order count is negative.');
    }

    return NextResponse.json({
      anomaliesFound: anomalies.length,
      anomalies,
      aiEvaluation: anomalies.length
        ? `The audit found ${anomalies.length} discrepancy ${anomalies.length === 1 ? 'warning' : 'warnings'} in the local financial snapshot.`
        : 'No amount or balance discrepancies were found in the available local financial snapshot.',
    });
  } catch (error) {
    return NextResponse.json(
      {
        anomaliesFound: 0,
        anomalies: [],
        aiEvaluation: error instanceof Error
          ? `Audit could not be completed: ${error.message}`
          : 'Audit could not be completed.',
      },
      { status: 500 },
    );
  }
}
