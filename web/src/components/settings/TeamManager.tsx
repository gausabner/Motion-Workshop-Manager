"use client";

import { Segmented } from "@/components/ui/segmented";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { UserGroup } from "@prisma/client";
import { Check, Copy, KeyRound, MessageCircle, Mail, UserPlus } from "lucide-react";
import { Field as UiField, FieldLabel } from "@ui-sdk/react/field";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { GROUP_LABELS, GRANTABLE, can } from "@/lib/auth/permissions";
import { createMemberAction, inviteMemberAction, issuePasswordResetAction, revokeInvitationAction, updateMemberAction, type InviteResult } from "@/lib/team/actions";
import type { PendingInvitation, TeamMember } from "@/lib/team/queries";
import { Notice } from "@/components/ui/notice";
import { dateShortIn } from "@/lib/format";
import { SaveStatus } from "@/components/ui/save-status";

const field = "h-8 rounded-sm border border-slate-300 px-2 text-sm bg-white";
const groupOptions = (groups: readonly UserGroup[]) => groups.map((g) => ({ value: g, label: GROUP_LABELS[g] }));
const heading = "text-[11px] font-semibold uppercase tracking-wider text-slate-500";

/**
 * The team, for real: who is in the workshop, what they may do, and who is on
 * the diary. New people join by a link the owner sends from their own phone.
 */
export function TeamManager({
    tenant, members, invitations, groups, selfId,
}: { tenant: string; members: TeamMember[]; invitations: PendingInvitation[]; groups: UserGroup[]; selfId: string }) {
    return (
        <div className="space-y-6 max-w-4xl">
            <Invite tenant={tenant} groups={groups} />
            {invitations.length > 0 && (
                <section className="border border-slate-200 rounded-sm bg-white">
                    <h3 className={`${heading} px-4 py-2 border-b bg-slate-50`}>Waiting to join</h3>
                    <ul className="divide-y divide-slate-100">
                        {invitations.map((i) => <InvitationRow key={i.id} tenant={tenant} invitation={i} />)}
                    </ul>
                </section>
            )}
            <section className="border border-slate-200 rounded-sm bg-white">
                <h3 className={`${heading} px-4 py-2 border-b bg-slate-50`}>Team</h3>
                <div className="grid grid-cols-12 gap-2 px-4 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <span className="col-span-4">Person</span><span className="col-span-3">Role</span><span className="col-span-4">Works as</span>
                </div>
                <ul className="divide-y divide-slate-100">
                    {members.map((m) => <MemberRow key={m.id} tenant={tenant} member={m} groups={groups} isSelf={m.id === selfId} />)}
                </ul>
                <p className="px-4 py-2 border-t text-xs text-slate-500">
                    Mechanics clock on from their phones and can be given jobs. &ldquo;On diary&rdquo; gives someone a lane in the booking diary. Switching someone off keeps everything they did, but they can no longer sign in to this workshop.
                </p>
            </section>
        </div>
    );
}

function Invite({ tenant, groups }: { tenant: string; groups: UserGroup[] }) {
    const [mode, setMode] = useState<"invite" | "create">("invite");
    const [result, setResult] = useState<InviteResult | null>(null);
    const [copied, setCopied] = useState(false);
    const [pending, start] = useTransition();
    return (
        <section className="border border-slate-200 rounded-sm bg-white">
            <h3 className={`${heading} px-4 py-2 border-b bg-slate-50`}>Add someone</h3>

            {/* Two ways in, because a workshop has two situations: an apprentice
                standing at the counter with no email worth checking, and a
                bookkeeper who will set themselves up on Monday. */}
            <div className="border-b bg-white px-4 py-3">
                <Segmented
                    label="How to add them"
                    value={mode}
                    onValueChange={setMode}
                    options={[{ value: "invite", label: "Send an invitation" }, { value: "create", label: "Create them now" }]}
                    itemClassName="text-xs"
                />
            </div>
            {mode === "create" && <CreateMember tenant={tenant} groups={groups} />}

            <form
                hidden={mode !== "invite"}
                className="grid grid-cols-1 gap-3 px-4 py-3 sm:grid-cols-12 sm:items-end sm:gap-2"
                action={(fd) => start(async () => {
                    setCopied(false);
                    setResult(await inviteMemberAction(tenant, {
                        email: String(fd.get("email") ?? ""), group: String(fd.get("group") ?? ""), mobile: String(fd.get("mobile") ?? "") || undefined,
                    }));
                })}
            >
                <label className="space-y-1 text-xs text-slate-500 sm:col-span-4"><span>Email</span><input name="email" type="email" required className={`${field} w-full`} placeholder="name@example.com" /></label>
                <UiField className="space-y-1 text-xs text-slate-600 sm:col-span-3"><FieldLabel>Role</FieldLabel>
                    <Choice name="group" defaultValue="MECHANIC" options={groupOptions(groups)} className="w-full" />
                </UiField>
                <label className="space-y-1 text-xs text-slate-500 sm:col-span-3"><span>Mobile (optional, for WhatsApp)</span><input name="mobile" type="tel" className={`${field} w-full`} /></label>
                <div className="flex sm:col-span-2 sm:justify-end">
                    <Button type="submit" className="h-11 w-full bg-teal-700 hover:bg-teal-800 sm:h-8 sm:w-auto" disabled={pending}><UserPlus className="w-3.5 h-3.5 mr-1" />{pending ? "…" : "Invite"}</Button>
                </div>
            </form>
            {result && !result.ok && <p className="px-4 pb-3 text-xs text-red-600" role="alert">{result.message}</p>}
            {result?.ok && (
                <Notice role="status" className="mx-4 mb-3" title={`Invitation ready for ${result.email}`}>
                    <p>Send it from your phone. It works once, for 7 days.</p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => { void navigator.clipboard?.writeText(result.link).then(() => setCopied(true)); }}>
                            <Copy className="w-3.5 h-3.5 mr-1" />{copied ? "Copied" : "Copy link"}
                        </Button>
                        {result.whatsappUrl && <a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center rounded-sm border border-slate-300 bg-white px-2 text-xs font-medium"><MessageCircle className="w-3.5 h-3.5 mr-1" />WhatsApp</a>}
                        {result.mailtoUrl && <a href={result.mailtoUrl} className="inline-flex h-7 items-center rounded-sm border border-slate-300 bg-white px-2 text-xs font-medium"><Mail className="w-3.5 h-3.5 mr-1" />Email</a>}
                    </div>
                    <input readOnly value={result.link} className={`${field} w-full font-mono text-xs`} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} />
                </Notice>
            )}
        </section>
    );
}

function InvitationRow({ tenant, invitation }: { tenant: string; invitation: PendingInvitation }) {
    const [pending, start] = useTransition();
    return (
        <li className="flex items-center justify-between px-4 py-2 text-sm">
            <span>
                <span className="font-medium text-slate-700">{invitation.email}</span>
                <span className="text-slate-500"> · {GROUP_LABELS[invitation.group]} · invited by {invitation.invitedBy.firstName}, link valid until {dateShortIn(invitation.expiresAt, "Africa/Windhoek")}</span>
            </span>
            <Button type="button" size="sm" variant="outline" className="h-7" disabled={pending} onClick={() => start(() => revokeInvitationAction(tenant, invitation.id))}>Cancel invite</Button>
        </li>
    );
}

function MemberRow({ tenant, member, groups, isSelf }: { tenant: string; member: TeamMember; groups: UserGroup[]; isSelf: boolean }) {
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [pending, start] = useTransition();
    const inactive = member.status !== "ACTIVE";
    const editableGroups = groups.includes(member.group) ? groups : [member.group, ...groups];
    const grantsOnOffer = GRANTABLE.filter((g) => !can({ group: member.group }, g.permission));
    return (
        <li className={inactive ? "bg-slate-50" : undefined}>
            <form
                className="grid grid-cols-12 items-center gap-2 px-4 py-2"
                action={(fd) => start(async () => {
                    const result = await updateMemberAction(tenant, member.id, {
                        group: String(fd.get("group")) as UserGroup,
                        status: fd.get("active") === "on" ? "ACTIVE" : "INACTIVE",
                        isMechanic: fd.get("isMechanic") === "on",
                        showOnDiary: fd.get("showOnDiary") === "on",
                        isServiceAdvisor: fd.get("isServiceAdvisor") === "on",
                        extraPermissions: GRANTABLE
                            .filter((g) => fd.get(`grant:${g.permission}`) === "on")
                            .map((g) => g.permission),
                    });
                    setMessage(result.ok ? { ok: true, text: "Saved" } : { ok: false, text: result.message ?? "Not saved" });
                })}
            >
                <div className="col-span-4 min-w-0">
                    <p className={`text-sm font-medium truncate ${inactive ? "text-slate-500" : "text-slate-800"}`}>{member.user.firstName} {member.user.lastName}{isSelf && <span className="text-slate-500 font-normal"> (you)</span>}</p>
                    <p className="text-xs text-slate-500 truncate">{member.user.email}</p>
                </div>
                <Choice
                    name="group"
                    defaultValue={member.group}
                    disabled={isSelf}
                    options={groupOptions(editableGroups)}
                    className="col-span-3 w-auto"
                    aria-label={`Role, ${member.user.firstName} ${member.user.lastName}`}
                />
                {isSelf && <input type="hidden" name="group" value={member.group} />}
                {/* Each box names its person, so "Mechanic" read four times down the list says whose it is. */}
                <div className="col-span-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 pointer-coarse:gap-y-2">
                    {([["isMechanic", "Mechanic", member.isMechanic, false], ["showOnDiary", "On diary", member.showOnDiary, false], ["isServiceAdvisor", "Advisor", member.isServiceAdvisor, false], ["active", "Active", !inactive, isSelf]] as const).map(([name, label, checked, disabled]) => (
                        <label key={name} className="flex min-h-6 items-center gap-1.5 pointer-coarse:min-h-11">
                            <input type="checkbox" name={name} defaultChecked={checked} disabled={disabled} className="size-4 accent-teal-700" />
                            {label}<span className="sr-only">, {member.user.firstName} {member.user.lastName}</span>
                        </label>
                    ))}
                    {isSelf && <input type="hidden" name="active" value="on" />}
                </div>
                <div className="col-span-1 flex justify-end">
                    <Button type="submit" size="sm" variant="outline" className="h-7" disabled={pending}>{pending ? "…" : "Save"}<span className="sr-only"> {member.user.firstName} {member.user.lastName}</span></Button>
                </div>

                {/* Only the permissions this role does not already carry. Offering
                    a foreman "take payments" is a real decision; offering it to a
                    service advisor, who has it anyway, is noise that makes the
                    real one easier to miss. */}
                <div className="col-span-12 flex flex-wrap items-center gap-3 pt-1 text-xs">
                    {/* Your own row changes your password directly. A reset link for yourself would
                        also mark your account "must change", and every screen becomes that form. */}
                    {isSelf ? (
                        <Link href={`/${tenant}/change-password`} className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700">
                            <KeyRound className="h-3.5 w-3.5" />
                            Change your password
                        </Link>
                    ) : (
                        <ResetPassword tenant={tenant} membershipId={member.id} name={member.user.firstName} />
                    )}
                </div>

                {grantsOnOffer.length > 0 && (
                    <div className="col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-dashed border-slate-200 pt-2 text-xs text-slate-600">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Also allow</span>
                        {grantsOnOffer.map((g) => (
                            <label key={g.permission} className="flex items-center gap-1" title={g.caution}>
                                <input
                                    type="checkbox"
                                    name={`grant:${g.permission}`}
                                    defaultChecked={member.extraPermissions?.includes(g.permission)}
                                    className="accent-teal-700"
                                />
                                {g.label}
                                <span className="text-slate-500">— {g.caution}</span>
                            </label>
                        ))}
                    </div>
                )}
                <SaveStatus status={message} className="col-span-12 text-xs" />
            </form>
        </li>
    );
}

/**
 * Hand somebody a way back in.
 *
 * The link is shown rather than sent, because MOTION has no mail provider and
 * the person who forgot their password is almost always in the same building.
 * It is deliberately not pre-filled into WhatsApp: a password link should be
 * given to a face, not forwarded to a number that might be wrong.
 */
function ResetPassword({ tenant, membershipId, name }: { tenant: string; membershipId: string; name: string }) {
    const [issued, setIssued] = useState<{ url: string; expiresAt: string } | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [pending, start] = useTransition();

    if (issued) {
        return (
            <Notice role="status" className="w-full">
                <p>A link for {name}. It works once, expires in a day, and signs them out everywhere when used.</p>
                <div className="flex items-center gap-2">
                    <input readOnly value={issued.url} aria-label="Password link" className="min-w-0 flex-1 rounded-sm border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]" />
                    <Button
                        type="button" size="sm" variant="outline" className="h-8 shrink-0"
                        onClick={() => { navigator.clipboard?.writeText(issued.url); setCopied(true); }}
                    >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
                    </Button>
                </div>
                <p className="text-xs text-slate-500">
                    Give it to them directly. Once this box is closed the link cannot be shown again.
                </p>
                <button type="button" onClick={() => setIssued(null)} className="text-[11px] font-medium text-teal-700 underline">
                    Done
                </button>
            </Notice>
        );
    }

    return (
        <>
            <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => {
                    const result = await issuePasswordResetAction(tenant, membershipId);
                    if (result.ok && result.url) setIssued({ url: result.url, expiresAt: result.expiresAt ?? "" });
                    else setProblem(result.message ?? "That link was not created");
                })}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700"
            >
                <KeyRound className="h-3.5 w-3.5" />
                {pending ? "Making a link…" : "Reset password"}
            </button>
            {problem && <span className="text-red-600" role="alert">{problem}</span>}
        </>
    );
}

/** Add somebody outright: a first password they must change, or a link they set themselves. */
function CreateMember({ tenant, groups }: { tenant: string; groups: UserGroup[] }) {
    const [how, setHow] = useState<"password" | "link">("password");
    const [done, setDone] = useState<{ name: string; url?: string } | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [pending, start] = useTransition();

    if (done) {
        return (
            <Notice role="status" className="m-4">
                <p>
                    {done.name} is on the team.{" "}
                    {done.url
                        ? "Give them this link to set their own password — it works once and lasts a day."
                        : "They will be asked to choose their own password the first time they sign in."}
                </p>
                {done.url && (
                    <input readOnly value={done.url} aria-label="Password link" className="w-full rounded-sm border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]" />
                )}
                <button type="button" onClick={() => setDone(null)} className="text-[11px] font-medium text-teal-700 underline">
                    Add another
                </button>
            </Notice>
        );
    }

    return (
        <form
            className="grid grid-cols-1 gap-3 px-4 py-3 sm:grid-cols-12 sm:items-end sm:gap-2"
            action={(fd) => start(async () => {
                setProblem(null);
                const result = await createMemberAction(tenant, {
                    email: String(fd.get("email") ?? ""),
                    firstName: String(fd.get("firstName") ?? ""),
                    lastName: String(fd.get("lastName") ?? ""),
                    mobile: String(fd.get("mobile") ?? "") || undefined,
                    group: String(fd.get("group") ?? ""),
                    mode: how,
                    password: how === "password" ? String(fd.get("password") ?? "") : undefined,
                });
                if (result.ok) setDone({ name: result.name ?? "They", url: result.url });
                else setProblem(result.message ?? "That person was not added");
            })}
        >
            <label className="space-y-1 text-xs text-slate-500 sm:col-span-3"><span>First name</span><input name="firstName" required className={`${field} w-full`} /></label>
            <label className="space-y-1 text-xs text-slate-500 sm:col-span-3"><span>Last name</span><input name="lastName" required className={`${field} w-full`} /></label>
            <label className="space-y-1 text-xs text-slate-500 sm:col-span-6"><span>Email</span><input name="email" type="email" required className={`${field} w-full`} placeholder="name@example.com" /></label>
            <label className="space-y-1 text-xs text-slate-500 sm:col-span-4"><span>Mobile (optional)</span><input name="mobile" type="tel" className={`${field} w-full`} /></label>
            <UiField className="space-y-1 text-xs text-slate-600 sm:col-span-4"><FieldLabel>Role</FieldLabel>
                <Choice name="group" defaultValue="MECHANIC" options={groupOptions(groups)} className="w-full" />
            </UiField>

            <UiField className="space-y-1 text-xs text-slate-600 sm:col-span-4">
                <FieldLabel>How they get in</FieldLabel>
                <Choice
                    value={how}
                    onValueChange={(next) => setHow(next as "password" | "link")}
                    options={[{ value: "password", label: "I will set a first password" }, { value: "link", label: "Give me a link for them" }]}
                    className="w-full"
                />
            </UiField>

            {how === "password" && (
                <label className="space-y-1 text-xs text-slate-500 sm:col-span-8">
                    <span>First password</span>
                    <input name="password" type="text" minLength={8} required className={`${field} w-full`} />
                    <span className="block text-xs text-slate-500">
                        They must change it the first time they sign in, so this one stops working immediately.
                    </span>
                </label>
            )}

            <div className="flex sm:col-span-4 sm:justify-end">
                <Button type="submit" disabled={pending} className="h-11 w-full bg-teal-700 hover:bg-teal-800 sm:h-8 sm:w-auto">
                    <UserPlus className="mr-1 h-3.5 w-3.5" />{pending ? "Adding…" : "Add to the team"}
                </Button>
            </div>
            {problem && <p className="text-xs text-red-600 sm:col-span-12" role="alert">{problem}</p>}
        </form>
    );
}
