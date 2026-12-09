import Link from "next/link";
import { IsoScene } from "@/components/public/iso/primitives";
import { IsoStage } from "@/components/public/iso/IsoStage";
import { IsoMotion } from "@/components/public/iso/IsoMotion";
import { ManualScene } from "@/components/public/iso/scenes";
import { PublicPage, PublicBar, PublicFoot, PublicButton } from "@/components/public/frame";
import { PublicHero, SpineSection } from "@/components/public/spine";
import { HelpSearch } from "@/components/help/HelpSearch";
import { byGroup, TOPICS } from "@/lib/help";
import { PLAN_NAMES } from "@/lib/plans/features";
import { atRequestTime } from "@/lib/edition";

export const metadata = {
    title: "Help | MOTION Workshop Manager",
    description: "How to run a workshop on MOTION: the job, the money, the parts and the reports.",
};

/**
 * The way into the manual: every topic, set out in full, so nobody has to
 * already know the right word to ask for. Search sits beside the contents, not
 * above them; the brief for this surface says the index leads with everything
 * it has, not with a box.
 *
 * It sits outside `(library)`, which holds the articles and their reading
 * shell, so somebody arriving from the front door keeps the public site's
 * chrome rather than crossing into a different site to read the manual.
 */
export default async function HelpIndex() {
    await atRequestTime();
    const groups = byGroup();

    return (
        <PublicPage>
            <PublicHero
                bar={<PublicBar current="/help" />}
                title="Help"
                sub={`${TOPICS.length} topics, each written as the question you would ask and answered in its first sentence.`}
                figure={
                    <IsoMotion scope="header" tilt={10} drift={18}>
                        <IsoStage height={440} className="max-lg:h-[380px] max-md:h-[290px]" eager>
                            <IsoScene size={320} className="max-lg:[zoom:0.8] max-md:[zoom:0.72]">
                                <ManualScene />
                            </IsoScene>
                        </IsoStage>
                    </IsoMotion>
                }
            />

            <main>
                <SpineSection id="contents" labelledBy="contents-title">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
                        <h2 id="contents-title" className="text-[clamp(1.625rem,2.6vw,2.25rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-slate-900">
                            Contents
                        </h2>
                        <div className="w-full max-w-sm">
                            <HelpSearch />
                        </div>
                    </div>

                    <div className="grid gap-x-12 gap-y-10 pt-8 md:grid-cols-2 lg:grid-cols-3">
                        {groups.map((group) => (
                            <section key={group.id} id={group.id} aria-labelledby={`h-${group.id}`} className="scroll-mt-4">
                                <h3 id={`h-${group.id}`} className="flex items-baseline justify-between gap-2 border-b border-slate-200 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                                    {group.label}
                                    <span className="tabular-nums">{group.topics.length}</span>
                                </h3>
                                <ul className="divide-y divide-slate-200">
                                    {group.topics.map((topic) => (
                                        <li key={topic.slug}>
                                            <Link href={`/help/${topic.slug}`} className="group block py-3 outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-teal-700)]">
                                                <span className="block text-[15px] font-medium leading-snug text-slate-900 group-hover:text-teal-700">{topic.title}</span>
                                                {/* The question in the words somebody would say it: a reader looks for the sentence already in their head. */}
                                                <span className="mt-0.5 block text-pretty text-[13px] leading-snug text-slate-600">{topic.question}</span>
                                                {topic.plan && (
                                                    <span className="mt-1 block text-[12px] text-slate-500">
                                                        {topic.plan === "full" ? `${PLAN_NAMES.full} and ${PLAN_NAMES.council} plans` : `${PLAN_NAMES.council} plan`}
                                                    </span>
                                                )}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                </SpineSection>
            </main>
            <PublicFoot cta={<PublicButton href="/support" tone="onDark">Contact us</PublicButton>} />
        </PublicPage>
    );
}
