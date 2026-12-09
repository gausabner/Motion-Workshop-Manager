-- A supplier invoice is often started before its paper arrives ("Goods arrived",
-- "Enter supplier invoice"), so its number is not known yet. Stored as '' the
-- unknown number took part in the unique rule, and a second draft for the same
-- supplier failed. Unknown is NULL now: NULLs never clash, real numbers still do.
ALTER TABLE "SupplierInvoice" ALTER COLUMN "supplierNumber" DROP NOT NULL;

-- Per tenant: the table is FORCED under row-level security and production migrates
-- as a role that is not BYPASSRLS, so a plain UPDATE would match nothing.
DO $$
DECLARE t text;
BEGIN
    FOR t IN SELECT "id" FROM "Tenant" LOOP
        PERFORM set_config('motion.tenant_id', t, false);
        UPDATE "SupplierInvoice" SET "supplierNumber" = NULL WHERE "tenantId" = t AND btrim("supplierNumber") = '';
    END LOOP;
    PERFORM set_config('motion.tenant_id', '', false);
END $$;
