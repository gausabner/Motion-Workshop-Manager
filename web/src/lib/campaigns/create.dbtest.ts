import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient, type Tenant } from "@prisma/client";
import { appRoleUrl, prepareAppRole } from "@/lib/testing/app-role";

/**
 * Creating a campaign always failed in production with "Nobody matches that
 * audience". The audience was looked up through the outer client while the
 * campaign's transaction was open; inside a tenant transaction the outer client
 * skips announcing the tenant, so its query ran on another connection with none
 * set and row-level security returned no customers at all. The preview, outside
 * any transaction, counted them correctly — so the screen offered "Prepare 10
 * messages" and the button refused.
 *
 * The rest of the suite runs as the owning role, which bypasses row-level
 * security and could never see this. Here the shared client is the restricted
 * `motion_app` role before any app code loads, so the code runs as it does live.
 */

const admin = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
const app = new PrismaClient({ datasourceUrl: appRoleUrl() });
// Before any app module loads: `@/lib/db` takes this client instead of making its own.
(globalThis as unknown as { prisma?: PrismaClient }).prisma = app;
let lib: {
    forTenant: typeof import("@/lib/tenant-db").forTenant;
    createCampaign: typeof import("@/lib/campaigns/service").createCampaign;
    audience: typeof import("@/lib/campaigns/audience");
};

const SLUG = "zztest-campaign-rls";
let tenant: Tenant;
let membershipId = "";

before(async () => {
    await prepareAppRole(admin);
    lib = {
        forTenant: (await import("@/lib/tenant-db")).forTenant,
        createCampaign: (await import("@/lib/campaigns/service")).createCampaign,
        audience: await import("@/lib/campaigns/audience"),
    };
    tenant = await admin.tenant.create({ data: { status: "ACTIVE", slug: SLUG, name: "ZZTEST Campaign RLS", country: "NA", salesTaxRate: "15.00", purchaseTaxRate: "15.00" } });
    const user = await admin.user.create({ data: { email: `${SLUG}@example.invalid`, passwordHash: "x", firstName: "Owner", lastName: "ZZTEST" }, select: { id: true } });
    membershipId = (await admin.membership.create({ data: { tenantId: tenant.id, userId: user.id, group: "OWNER", status: "ACTIVE" }, select: { id: true } })).id;
    for (const [firstName, mobile] of [["Ndapewa", "+264 81 555 0101"], ["Tobias", "+264 81 555 0102"], ["Selma", "+264 81 555 0103"]]) {
        await admin.customer.create({ data: { tenantId: tenant.id, firstName, lastName: "ZZTEST", mobile } });
    }
});

after(async () => {
    const tenantId = tenant.id;
    await admin.campaignRecipient.deleteMany({ where: { tenantId } });
    await admin.campaign.deleteMany({ where: { tenantId } });
    await admin.customer.deleteMany({ where: { tenantId } });
    await admin.membership.deleteMany({ where: { tenantId } });
    await admin.user.deleteMany({ where: { email: `${SLUG}@example.invalid` } });
    await admin.tenant.delete({ where: { id: tenantId } });
    await app.$disconnect();
    await admin.$disconnect();
});

test("a campaign finds its audience under row-level security", async () => {
    const input = lib.audience.campaignSchema.parse({ name: "Licence discs", channel: "WHATSAPP", body: "Hi {{customer_first_name}}, your disc is due." });
    const created = await lib.forTenant(tenant.id).$transaction((tx) => lib.createCampaign(tx, tenant, membershipId, input, lib.audience.EMPTY_FILTERS), { timeout: 20_000 });
    assert.equal(created.recipients, 3, "every customer in the tenant is in the campaign");
    const pending = await admin.campaignRecipient.count({ where: { campaignId: created.id, state: "PENDING" } });
    assert.equal(pending, 3, "all three can be reached on WhatsApp");
});
