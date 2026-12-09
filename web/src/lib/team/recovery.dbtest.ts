import { test } from "node:test";
import assert from "node:assert/strict";
import type { TenantTx } from "@/lib/tenant-db";
import { issuePasswordReset } from "@/lib/team/recovery";

/**
 * An owner pressed "Reset password" on their own row of the team screen. That
 * issued a reset link for themselves and marked their own account "must change
 * password", so every screen they opened turned into the change-password form.
 * Their own row now offers "Change your password" instead; this is the server's
 * half, for any other way the request arrives.
 */

/** A transaction that fails the test if anything reads or writes through it. */
const untouchable = new Proxy({} as TenantTx, {
    get: (_target, model) => {
        throw new Error(`issuePasswordReset reached the database (${String(model)}) for a reset of oneself`);
    },
});

test("nobody can issue a password reset link for themselves", async () => {
    await assert.rejects(
        issuePasswordReset(untouchable, "tenant-1", { id: "m-owner" }, "m-owner"),
        /Change your password/,
        "the refusal should say where to change your own password",
    );
});
