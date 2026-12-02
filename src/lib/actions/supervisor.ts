"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { reviewPointFor } from "@/lib/config";
import { getT } from "@/lib/i18n/server";
import { auth } from "@/lib/platform/auth";
import { settingsStore, workStore } from "@/lib/platform/stores";
import { getStudent, isSupervisor } from "@/lib/platform/supervisors";
import { newId } from "@/lib/platform/work";
import { latestSubmission } from "@/lib/work-rules";

type Result = { ok: true } | { ok: false; error: string };

const DecisionInputSchema = z.object({
  studentId: z.string().min(1).max(200),
  lessonId: z.string().regex(/^\d+\.\d+$/),
  /** The version the supervisor was looking at, so a newer resubmission is never decided unseen. */
  version: z.number().int().min(1),
  decision: z.enum(["accepted", "changes_requested"]),
  notes: z.string().max(5000),
});

/**
 * A supervisor accepts a student's work at a review point, or asks for changes. Accepting
 * opens the lessons after it for that student.
 */
export async function decideReview(input: z.input<typeof DecisionInputSchema>): Promise<Result> {
  const t = await getT();
  const me = await auth.getCurrentIntern();
  if (!me || !(await isSupervisor(me.id))) return { ok: false, error: t["lib.review.notSupervisor"] };
  const parsed = DecisionInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: t["lib.review.unreadable"] };
  const { studentId, lessonId, version, decision, notes } = parsed.data;
  if (!reviewPointFor(lessonId)) return { ok: false, error: t["lib.work.notReviewPoint"] };
  const student = await getStudent(studentId);
  if (!student) return { ok: false, error: t["lib.review.noStudent"] };
  const reviewerName = (await settingsStore.get(me.id)).name ?? me.name ?? t["lib.review.supervisor"];

  try {
    const outcome = await workStore.update(student.id, (w) => {
      const latest = latestSubmission(w, lessonId);
      if (!latest) return { next: w, result: "none" as const };
      if (latest.version !== version) return { next: w, result: "stale" as const };
      const recorded = { id: newId(), lessonId, version, decision, reviewerName, reviewerId: me.id, notes: notes.trim(), recordedAt: new Date().toISOString() };
      return { next: { ...w, decisions: [...w.decisions, recorded] }, result: "ok" as const };
    });
    if (outcome === "none") return { ok: false, error: t["lib.review.nothingSubmitted"] };
    if (outcome === "stale") return { ok: false, error: t["lib.review.newerVersion"] };
  } catch {
    return { ok: false, error: t["lib.error.saveFailed"] };
  }
  revalidatePath(`/supervisor/students/${encodeURIComponent(student.id)}`);
  revalidatePath("/supervisor");
  return { ok: true };
}
