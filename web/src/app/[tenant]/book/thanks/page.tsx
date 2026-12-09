import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { AuthHeading } from "@/components/public/AuthShell";

export const metadata = { title: "Booking requested", robots: { index: false } };

export default async function ThanksPage({ params, searchParams }: { params: Promise<{ tenant: string }>; searchParams: Promise<{ ref?: string }> }) {
    const [{ tenant: slug }, { ref }] = await Promise.all([params, searchParams]);
    const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { name: true, phone: true, isActive: true } });
    if (!tenant?.isActive) notFound();
    return (
        <div className="min-h-svh bg-white">
            <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col justify-center gap-4 px-6 py-12 sm:px-10">
                <CheckCircle2 className="h-8 w-8 text-teal-700" aria-hidden />
                <AuthHeading title="Request sent" sub={`${tenant.name} will confirm your booking — usually on WhatsApp. It is not booked until they do.`} />
                {ref && /^[A-Z0-9]{6}$/.test(ref) && <p className="text-[15px] text-slate-600">Your reference: <strong className="tabular-nums text-slate-900">{ref}</strong></p>}
                {tenant.phone && <p className="text-[15px] text-slate-600">Questions? <a href={`tel:${tenant.phone}`} className="font-semibold text-teal-700">{tenant.phone}</a></p>}
            </main>
        </div>
    );
}
