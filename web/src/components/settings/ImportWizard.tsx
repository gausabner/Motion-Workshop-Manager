"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Upload } from "lucide-react";
import { Field as UiField, FieldLabel } from "@ui-sdk/react/field";
import { FileInput, FileInputDropzone, FileInputTrigger } from "@ui-sdk/react/file-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { ENTITY_LIST, type ImportEntity } from "@/lib/import/entities";
import { analyseFileAction, importFileAction, type Preview } from "@/lib/import/actions";
import type { ImportResult } from "@/lib/import/service";
import { Notice } from "@/components/ui/notice";


/**
 * Bringing a workshop's records across. Nothing is written until the file has
 * been read back to them — which columns were understood, which were ignored,
 * and exactly which rows cannot be used and why.
 */
export function ImportWizard({ tenant, allowed }: { tenant: string; allowed: ImportEntity[] }) {
    const [entity, setEntity] = useState<ImportEntity>("customers");
    const [text, setText] = useState("");
    const [fileName, setFileName] = useState<string>();
    const [preview, setPreview] = useState<Preview | null>(null);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [error, setError] = useState<string>();
    const [busy, start] = useTransition();
    const spec = ENTITY_LIST.find((e) => e.key === entity)!;

    function look(content: string, mapping?: Record<string, string>) {
        setError(undefined);
        setResult(null);
        start(async () => {
            const response = await analyseFileAction(tenant, entity, content, mapping);
            if (!response.ok) {
                setError(response.message);
                setPreview(null);
                return;
            }
            setPreview(response.preview);
        });
    }

    async function onFile(file: File) {
        const content = await file.text();
        setText(content);
        setFileName(file.name);
        look(content);
    }

    const mappedFields = spec.fields.filter((f) => preview?.mapping[f.key]);

    return (
        <div className="space-y-4">
            <section className="rounded-sm border border-slate-200 bg-white">
                <h3 className="border-b bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">What is in the file</h3>
                <div className="flex flex-wrap items-end gap-3 px-4 py-3">
                    <UiField className="space-y-1 text-sm">
                        <FieldLabel className="block text-slate-600">It holds</FieldLabel>
                        <Choice
                            value={entity}
                            onValueChange={(next) => { setEntity(next as ImportEntity); setPreview(null); setResult(null); }}
                            options={ENTITY_LIST.filter((e) => allowed.includes(e.key)).map((e) => ({ value: e.key, label: e.label }))}
                            className="h-9 min-w-56"
                        />
                    </UiField>
                    <p className="flex-1 text-xs text-slate-500">{spec.blurb}</p>
                    <FileInput accept={[".csv", "text/csv", "text/plain"]} onValueChange={(files) => { const file = files[0]; if (file) void onFile(file); }}>
                        <FileInputDropzone className="flex flex-wrap items-center gap-3 border border-dashed border-[var(--motion-field-edge)] px-3 py-2 text-sm text-slate-600 transition-colors duration-150 data-drag-accept:border-teal-700 data-drag-accept:bg-slate-50 data-drag-reject:border-red-700">
                            <span>Drop a CSV file here, or</span>
                            <FileInputTrigger className={buttonVariants({ variant: "outline" })}><Upload className="mr-1 h-4 w-4" aria-hidden />Choose a CSV file</FileInputTrigger>
                        </FileInputDropzone>
                    </FileInput>
                </div>
                <div className="border-t border-slate-100 px-4 py-3">
                    <label className="block space-y-1 text-sm">
                        <span className="text-slate-600">Or paste it here {fileName && <span className="text-slate-500">· {fileName}</span>}</span>
                        <textarea
                            value={text} onChange={(e) => setText(e.target.value)} rows={4} spellCheck={false}
                            placeholder="First Name,Last Name,Mobile,Email&#10;Anna,Shilongo,081 234 5678,anna@example.com"
                            className="w-full rounded-sm border border-slate-300 px-3 py-2 font-mono text-xs"
                        />
                    </label>
                    <div className="mt-2 flex items-center gap-2">
                        <Button type="button" className="bg-teal-700 hover:bg-teal-800" disabled={busy || !text.trim()} onClick={() => look(text)}>
                            {busy ? "Reading…" : "Read the file"}
                        </Button>
                        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
                    </div>
                </div>
            </section>

            {preview && (
                <>
                    <section className="rounded-sm border border-slate-200 bg-white">
                        <h3 className="border-b bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Which column is which</h3>
                        <ul className="grid gap-2 px-4 py-3 sm:grid-cols-2">
                            {spec.fields.map((f) => (
                                <li key={f.key} className="flex items-center gap-2 text-sm">
                                    <span className="w-40 shrink-0 text-slate-600">{f.label}{f.required && <span className="text-red-600">*</span>}</span>
                                    <Choice
                                        value={preview.mapping[f.key] ?? ""}
                                        onValueChange={(header) => look(text, { ...preview.mapping, [f.key]: header })}
                                        allowEmpty="— not in this file —"
                                        options={preview.headers.map((h) => ({ value: h, label: h }))}
                                        className="min-w-0 flex-1"
                                        aria-label={`Column for ${f.label}`}
                                    />
                                </li>
                            ))}
                        </ul>
                        {preview.ignoredColumns.length > 0 && (
                            <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                                Not being brought in: {preview.ignoredColumns.join(", ")}.
                            </p>
                        )}
                    </section>

                    <section className="rounded-sm border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50 px-4 py-2">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                {preview.readyCount} of {preview.total} row{preview.total === 1 ? "" : "s"} ready · matched on {spec.matchOn}
                            </h3>
                            <Button
                                type="button" size="sm" className="h-7 bg-teal-700 hover:bg-teal-800"
                                disabled={busy || preview.readyCount === 0 || preview.missingRequired.length > 0}
                                onClick={() => start(async () => {
                                    const response = await importFileAction(tenant, entity, text, preview.mapping);
                                    if (!response.ok) setError(response.message);
                                    else { setResult(response.result); setPreview(null); }
                                })}
                            >
                                {busy ? "Importing…" : `Import ${preview.readyCount} row${preview.readyCount === 1 ? "" : "s"}`}
                            </Button>
                        </div>
                        {preview.missingRequired.length > 0 && (
                            <p className="flex items-start gap-2 border-b border-slate-100 px-4 py-2 text-sm text-red-700">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />The file still needs a column for: {preview.missingRequired.join(", ")}.
                            </p>
                        )}
                        {mappedFields.length > 0 && preview.sample.length > 0 && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs tabular-nums">
                                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                                        <tr><th className="px-3 py-1.5 text-left">Line</th>{mappedFields.map((f) => <th key={f.key} className="px-3 py-1.5 text-left font-semibold">{f.label}</th>)}</tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {preview.sample.map((row) => (
                                            <tr key={row.line}>
                                                <td className="px-3 py-1 text-slate-500">{row.line}</td>
                                                {row.cells.map((cell, i) => <td key={i} className="px-3 py-1 text-slate-700">{cell}</td>)}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {(preview.problems.length > 0 || preview.duplicates.length > 0) && (
                            <ul className="max-h-60 space-y-0.5 overflow-auto border-t border-slate-100 px-4 py-2 text-xs">
                                {preview.problems.map((p) => <li key={`p${p.line}`} className="text-amber-700">Line {p.line}: {p.message}</li>)}
                                {preview.duplicates.map((d) => <li key={`d${d.line}`} className="text-slate-500">Line {d.line}: {d.message}</li>)}
                            </ul>
                        )}
                        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                            Rows that cannot be used are skipped, not guessed at. Bring them in later by fixing the file and importing it again — anything already here is updated, never duplicated.
                        </p>
                    </section>
                </>
            )}

            {result && (
                <Notice role="status" icon={CheckCircle2} title={`${result.created} added, ${result.updated} updated${result.skipped > 0 ? `, ${result.skipped} skipped` : ""}.`}>
                    {result.problems.length > 0 && (
                        <ul className="max-h-40 space-y-0.5 overflow-auto text-xs text-slate-700">
                            {result.problems.map((p) => <li key={p.line}>Line {p.line}: {p.message}</li>)}
                        </ul>
                    )}
                </Notice>
            )}
        </div>
    );
}
