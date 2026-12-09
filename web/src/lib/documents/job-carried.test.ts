import { test } from "node:test";
import assert from "node:assert/strict";
import { jobCarried } from "@/lib/documents/convert";

const job = { jobNumber: "JC-1001", jobStatus: "WAITING_FOR_PARTS" as const };

test("a booking becoming a job card is the same job, at the same place", () => {
    assert.deepEqual(jobCarried(job, "JOB_CARD", true), { jobNumber: "JC-1001", allocate: false, jobStatus: "WAITING_FOR_PARTS" });
});

test("a job card becoming its invoice carries the number and drops the status", () => {
    assert.deepEqual(jobCarried(job, "INVOICE", true), { jobNumber: "JC-1001", allocate: false, jobStatus: null });
});

test("a quote becoming a job card takes a new number and starts at Booked in", () => {
    assert.deepEqual(jobCarried({ jobNumber: null, jobStatus: null }, "JOB_CARD", true), { jobNumber: null, allocate: true, jobStatus: "BOOKED_IN" });
});

test("a copied job card is a new job: its own number, from the start", () => {
    assert.deepEqual(jobCarried(job, "JOB_CARD", false), { jobNumber: null, allocate: true, jobStatus: "BOOKED_IN" });
});

test("a copied invoice claims no job", () => {
    assert.deepEqual(jobCarried(job, "INVOICE", false), { jobNumber: null, allocate: false, jobStatus: null });
});
