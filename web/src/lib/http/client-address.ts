/**
 * The visitor's address, for rate limits — taken from what a proxy wrote, never
 * from what the visitor could.
 *
 * Production sits behind a Cloudflare tunnel. Cloudflare sets CF-Connecting-IP
 * itself and overwrites any the visitor sent, but it *appends* to an
 * X-Forwarded-For the visitor sent. The first X-Forwarded-For entry is therefore
 * whatever the visitor typed: reading it let anyone pass the online-booking
 * limit by sending a different made-up address each time. Without Cloudflare,
 * the last entry is the one the nearest proxy added.
 */
export function clientAddress(headers: { get(name: string): string | null }): string | null {
    const cloudflare = headers.get("cf-connecting-ip")?.trim();
    if (cloudflare) return cloudflare;
    const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
    if (chain.length) return chain[chain.length - 1];
    return headers.get("x-real-ip")?.trim() || null;
}
