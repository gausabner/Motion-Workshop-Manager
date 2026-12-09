/** Display helpers — locale defaults for Namibia (en-NA, N$). */

import { toInternational } from "@/lib/messaging/phone";

/** "N$" or "R": what a price is written with, never the three-letter code. */
export function currencySymbol(currency = "NAD"): string {
    return currency === "ZAR" ? "R" : currency === "NAD" ? "N$" : currency;
}

export function money(value: number | string | null | undefined, currency = "NAD"): string {
    const n = typeof value === "string" ? Number(value) : value ?? 0;
    const symbol = currencySymbol(currency);
    // The sign goes in front of the symbol: "N$ -1,000.00" is not how anyone writes money.
    const sign = n < 0 ? "-" : "";
    return `${sign}${symbol} ${Math.abs(n).toLocaleString("en-NA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function dateShort(d: Date | string | null | undefined): string {
    if (!d) return "";
    const date = typeof d === "string" ? new Date(d) : d;
    return date.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

/**
 * A moment, on the workshop's own clock. `dateShort` reads a date column,
 * which is stored at UTC midnight and must be read back that way; anything
 * that happened *at a time* — sent, acted on, created — belongs to the
 * workshop's day, or a message sent at 00:30 in Windhoek reads as yesterday.
 */
export function dateShortIn(d: Date | string | null | undefined, timeZone: string): string {
    if (!d) return "";
    const date = typeof d === "string" ? new Date(d) : d;
    return date.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone });
}

/**
 * Something that happened at a time, on the workshop's clock: "04 Dec, 14:30".
 * A date on its own is `dateShort`, day first and numeric, the way the date
 * fields take it; this is the one shape for every "sent", "opened" and "at".
 */
export function momentIn(d: Date | string | null | undefined, timeZone: string): string {
    if (!d) return "";
    const date = typeof d === "string" ? new Date(d) : d;
    return date.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
}

/** yyyy-mm-dd for <input type="date"> defaults. */
export function dateInput(d: Date | string | null | undefined): string {
    if (!d) return "";
    const date = typeof d === "string" ? new Date(d) : d;
    return date.toISOString().slice(0, 10);
}

/**
 * wa.me link for a customer's number; null when the number is unusable.
 *
 * Numbers are normalised first: stripping non-digits alone turned the way
 * Namibians actually write a number, "081 744 4912", into a link WhatsApp
 * rejects.
 */
export function whatsappLink(mobile: string | null | undefined, country = "NA"): string | null {
    const digits = toInternational(mobile, country);
    return digits ? `https://wa.me/${digits}` : null;
}

export function fullName(p: { firstName: string; lastName?: string | null }): string {
    return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

/**
 * The name a message greets a customer by. A person by their first name; a
 * business or fleet account, which keeps its one name in `lastName` and no
 * first name, by that name — "Hi Water and sanitation", never "Hi ,".
 */
export function greetingName(p: { firstName: string; lastName?: string | null }): string {
    return p.firstName.trim() || (p.lastName ?? "").trim();
}
