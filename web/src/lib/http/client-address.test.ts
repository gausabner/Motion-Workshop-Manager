import { test } from "node:test";
import assert from "node:assert/strict";
import { clientAddress } from "./client-address";

const h = (values: Record<string, string>) => ({ get: (name: string) => values[name.toLowerCase()] ?? null });

test("behind Cloudflare, the address Cloudflare saw wins over anything the visitor sent", () => {
    assert.equal(clientAddress(h({ "cf-connecting-ip": "41.182.10.7", "x-forwarded-for": "1.2.3.4, 41.182.10.7" })), "41.182.10.7");
});

test("a made-up X-Forwarded-For from the visitor is not the address", () => {
    // What Cloudflare passes on when the visitor sends their own header: theirs first, the real one appended.
    assert.equal(clientAddress(h({ "x-forwarded-for": "6.6.6.6, 41.182.10.7" })), "41.182.10.7");
});

test("one proxy, one address; nothing at all is null", () => {
    assert.equal(clientAddress(h({ "x-forwarded-for": "41.182.10.7" })), "41.182.10.7");
    assert.equal(clientAddress(h({ "x-real-ip": "10.0.0.5" })), "10.0.0.5");
    assert.equal(clientAddress(h({})), null);
});
