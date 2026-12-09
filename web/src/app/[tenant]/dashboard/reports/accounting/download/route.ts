import { NextResponse } from "next/server";
import { requireTenant } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { exportFileName, journalCsv, plainMoney, plainSales, salesJournal, xeroSales, type ExportKind, type ExportFormat } from "@/lib/accounting/export";
import { purchasesFor, receiptsFor, salesFor, supplierPaymentsFor } from "@/lib/accounting/queries";
import { accountingSettings } from "@/lib/settings/schema";
import { csvResponse } from "@/lib/exports/respond";
import { recordExport } from "@/lib/exports/record";
import { TERM } from "@/lib/copy/terms";

const valid = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
const day = (s: string) => new Date(`${s}T00:00:00Z`);
/** As the page names each file, so the transaction log reads the way the screen does. */
const TITLES: Record<ExportKind, string> = { sales: "Sales", receipts: "Money in", purchases: "Purchases", supplierPayments: "Money out" };

/** The period as a CSV file, in whichever shape the bookkeeper asked for. */
export async function GET(request: Request, { params }: { params: Promise<{ tenant: string }> }) {
    const { tenant: slug } = await params;
    const { db, tenant, membership, user } = await requireTenant(slug);
    if (!can(membership, "reports:view") || !can(membership, "documents:see_cost")) return new NextResponse("Not found", { status: 404 });

    const search = new URL(request.url).searchParams;
    const from = valid(search.get("from"));
    const to = valid(search.get("to"));
    if (!from || !to) return new NextResponse("Give a from and to date", { status: 400 });
    const kind = (search.get("kind") ?? "sales") as ExportKind;
    const format = (search.get("format") ?? "plain") as ExportFormat;
    const accounts = accountingSettings(tenant.settings);

    let csv: string;
    let count: number;
    if (kind === "sales") {
        const rows = await salesFor(db, day(from), day(to));
        count = rows.length;
        csv = format === "xero" ? xeroSales(rows, { salesAccount: accounts.salesAccount, taxType: accounts.salesTaxType })
            : format === "journal" ? journalCsv(salesJournal(rows, accounts), tenant.currency)
            : plainSales(rows, tenant.currency);
    } else if (kind === "purchases") {
        const rows = await purchasesFor(db, day(from), day(to));
        count = rows.length;
        csv = plainSales(rows, tenant.currency);
    } else if (kind === "receipts") {
        const rows = await receiptsFor(db, day(from), day(to));
        count = rows.length;
        csv = plainMoney(rows, tenant.currency, "Customer");
    } else {
        const rows = await supplierPaymentsFor(db, day(from), day(to));
        count = rows.length;
        csv = plainMoney(rows, tenant.currency, "Supplier");
    }

    // A month of every sale and payment, names and all: recorded like the other
    // exports, so the transaction log's "who has exported data" is the whole answer.
    const variant = format === "xero" ? " (Xero)" : format === "journal" ? " (journal)" : "";
    await recordExport(db, tenant.id, user.id, {
        report: `${TERM.accountingExport}: ${TITLES[kind] ?? kind}${variant}`, format: "csv", from: day(from), to: day(to), rows: count,
    });

    return csvResponse(csv, exportFileName(tenant.name, kind, from, to));
}
