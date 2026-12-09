import { Check, Clock, ReceiptText } from "lucide-react";

/**
 * Monday morning, as the owner finds it.
 *
 * This used to float over a dark hero. The hero is now the isometric platform,
 * and these had nowhere to be — but the content was the best thing on the
 * page: a workshop's actual afternoon rather than a stock revenue chart. So
 * they moved to where they do more work, directly after the five stages.
 *
 * The order is the argument. The spine shows a document travelling, in the
 * abstract, as drawn objects. This is the same claim with figures on it — the
 * bays, the month, the three things nobody has got to yet. Abstract then
 * concrete; the journey, then what the journey leaves on your screen.
 *
 * The figures are invented and plausible, and the whole block is aria-hidden
 * because it is an illustration of a screen, not a screen. Nothing here is
 * dressed up as a named customer.
 */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <div
            // Drawn the way the dashboard draws a panel: a hairline, square
            // corners, no lift. The page promises that screen, so it shows it.
            className={`rounded-xs border border-slate-200 bg-white p-4 ${className}`}
        >
            {children}
        </div>
    );
}

export function MondayMorning() {
    return (
        <div aria-hidden className="relative mx-auto w-full max-w-4xl">
            <div className="grid gap-4 sm:grid-cols-3">
                {/* On the floor now */}
                <Card>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Open job cards</p>
                    <p className="mt-2 text-[26px] font-semibold tabular-nums leading-none tracking-tight text-slate-900">7</p>
                    <p className="mt-1 text-[12px] text-slate-500">across 4 bays</p>
                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                        {[
                            ["N 12345 W", "In progress"],
                            ["N 4521 WB", "Waiting for parts"],
                        ].map(([plate, status]) => (
                            <div key={plate} className="flex items-center justify-between gap-2">
                                <span className="text-[12px] font-medium text-slate-800">{plate}</span>
                                <span className="text-xs text-slate-500">{status}</span>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* The month */}
                <Card>
                    <div className="flex items-start justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Invoiced this month</p>
                        <ReceiptText className="h-4 w-4 text-slate-500" strokeWidth={2} />
                    </div>
                    <p className="mt-2 text-[26px] font-semibold tabular-nums leading-none tracking-tight text-slate-900">
                        N$ 142,380.00
                    </p>
                    <p className="mt-1 text-[12px] text-slate-600">N$ 18,240.00 still to collect</p>
                    {/* Week by week, this week in the accent: drawn from fixed heights, because it is an illustration. */}
                    <div className="mt-4 flex h-12 items-end gap-1.5">
                        {[38, 52, 44, 66, 58, 79, 71, 96].map((h, i, all) => (
                            <span key={i} className={`flex-1 ${i === all.length - 1 ? "bg-teal-700" : "bg-slate-300"}`} style={{ height: `${h}%` }} />
                        ))}
                    </div>
                </Card>

                {/* Waiting on you */}
                <Card>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Needs attention</p>
                    <ul className="mt-3 space-y-2.5">
                        {[
                            { icon: Check, text: "3 quotes to follow up", tone: "text-teal-700 bg-teal-50" },
                            { icon: Clock, text: "2 licence discs expire this month", tone: "text-amber-700 bg-amber-50" },
                            { icon: Check, text: "Month-end export ready", tone: "text-teal-700 bg-teal-50" },
                        ].map((row) => (
                            <li key={row.text} className="flex items-center gap-2.5">
                                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs ${row.tone}`}>
                                    <row.icon className="h-3 w-3" strokeWidth={2.5} />
                                </span>
                                <span className="text-[12px] leading-snug text-slate-700">{row.text}</span>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </div>
    );
}
