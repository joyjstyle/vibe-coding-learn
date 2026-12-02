import { describe, expect, it } from "vitest";
import { buildProgrammeView, nextLesson } from "@/lib/programme";
import { allReviewPoints, dayGoal } from "@/lib/config";
import { lessons } from "@/lib/content/curriculum";
import type { LessonProgress } from "@/lib/platform/progress";
import { emptyWork, newId, type Work } from "@/lib/platform/work";

const rec = (lessonId: string, status: LessonProgress["status"]): [string, LessonProgress] => [lessonId, { lessonId, status, lastSection: null, tickedSteps: [], tickedCriteria: [], completedAt: null }];
const sub = (lessonId: string, version = 1) => ({ id: newId(), lessonId, version, items: [{ itemId: "e1", kind: "text" as const, text: "Done" }], gitCommit: null, submittedAt: "2026-11-18T09:00:00Z" });
const decide = (w: Work, lessonId: string, decision: "changes_requested" | "accepted", at: string, by: "supervisor" | "student" = "supervisor"): Work => ({
  ...w,
  decisions: [...w.decisions, { id: newId(), lessonId, version: 1, decision, reviewerName: "Supervisor", ...(by === "supervisor" ? { reviewerId: "sup1" } : {}), notes: "", recordedAt: at }],
});
const ids = (v: ReturnType<typeof buildProgrammeView>, status: string) => v.days.flatMap((d) => d.lessons.filter((l) => l.status === status).map((l) => l.id));

describe("programme view", () => {
  it("opens every lesson up to the first review point, and locks the rest", () => {
    const v = buildProgrammeView(new Map());
    expect(v.days.map((d) => d.access)).toEqual(["open", "open", "locked", "locked", "locked", "locked", "locked", "locked", "locked", "locked"]);
    expect(v.days[1]!.lessons.map((l) => l.status)).toEqual(["not_started", "not_started", "not_started", "not_started"]);
    expect(v.days[2]!.waitingFor).toBe("2.4");
    expect(v.days[2]!.lessons.every((l) => l.status === "locked" && l.waitingFor === "2.4")).toBe(true);
    expect(v.waitingFor).toBe("2.4");
    expect(v.currentDay).toBe(1);
    expect(v.lessonCount).toBe(lessons.length);
  });

  it("opens the next lessons once the supervisor accepts, and not before", () => {
    let w: Work = { ...emptyWork(), submissions: [sub("2.4")] };
    expect(buildProgrammeView(new Map(), w).days[2]!.access).toBe("locked");
    // A decision the student typed in themselves does not count.
    w = decide(w, "2.4", "accepted", "2026-11-18T10:00:00Z", "student");
    expect(buildProgrammeView(new Map(), w).days[2]!.access).toBe("locked");
    w = decide(w, "2.4", "changes_requested", "2026-11-18T11:00:00Z");
    expect(buildProgrammeView(new Map(), w).days[2]!.access).toBe("locked");
    w = decide(w, "2.4", "accepted", "2026-11-18T12:00:00Z");
    const v = buildProgrammeView(new Map(), w);
    expect(v.days[2]!.access).toBe("open");
    expect(v.days[3]!.waitingFor).toBe("3.4");
    expect(v.waitingFor).toBe("3.4");
  });

  it("locks the lessons after a review point within the same day", () => {
    let w = emptyWork();
    for (const id of ["2.4", "3.4", "4.4", "5.4", "6.4", "7.4", "8.2", "9.4"]) w = decide({ ...w, submissions: [...w.submissions, sub(id)] }, id, "accepted", "2026-11-18T10:00:00Z");
    const v = buildProgrammeView(new Map(), w);
    expect(v.days[9]!.access).toBe("open");
    expect(v.days[9]!.lessons.map((l) => l.status)).toEqual(["not_started", "locked", "locked", "locked"]);
    expect(v.days[9]!.lessons[1]!.waitingFor).toBe("10.1");
    expect(ids(v, "locked")).toEqual(["10.2", "10.3", "10.4"]);
  });

  it("counts real progress and marks a fully complete day done", () => {
    const progress = new Map([rec("1.1", "complete"), rec("1.2", "complete"), rec("1.3", "complete"), rec("1.4", "complete"), rec("2.1", "in_progress"), rec("3.1", "in_progress")]);
    const v = buildProgrammeView(progress);
    expect(v.days[0]!.access).toBe("done");
    expect(v.completeCount).toBe(4);
    expect(v.days[1]!.lessons[0]!.status).toBe("in_progress");
    // Saved progress on a locked lesson still shows Locked.
    expect(v.days[2]!.lessons[0]!.status).toBe("locked");
    expect(nextLesson(v.days[1]!)?.id).toBe("2.1");
    expect(nextLesson(v.days[0]!)).toBeUndefined();
    expect(nextLesson(v.days[5]!)).toBeUndefined();
  });

  it("attaches the proposed review points to their lessons", () => {
    const v = buildProgrammeView(new Map());
    const points = v.days.flatMap((d) => d.lessons.filter((l) => l.reviewPoint).map((l) => l.id));
    expect(points).toEqual(["2.4", "3.4", "4.4", "5.4", "6.4", "7.4", "8.2", "9.4", "10.1", "10.3", "10.4"]);
    expect(allReviewPoints.every((r) => lessons.some((l) => l.id === r.lesson))).toBe(true);
  });

  it("has no day goals until they are supplied", () => {
    for (let n = 1; n <= 10; n++) expect(dayGoal(n)).toBeNull();
  });
});
