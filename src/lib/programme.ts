/**
 * What the Syllabus, Day and Home pages show: content joined with the intern's saved progress
 * and their supervisor's decisions. Every number comes from content or progress data.
 *
 * Lessons open in order. Everything up to and including the first review point that the
 * supervisor has not accepted is open; every lesson after it is locked until they accept it.
 */
import { contentFor } from "./content/curriculum";
import type { Lang } from "./i18n/lang";
import type { LessonSummary } from "./content/model";
import { reviewPointFor, type ReviewPoint } from "./config";
import { auth } from "./platform/auth";
import { type LessonProgress } from "./platform/progress";
import { emptyWork, type Work } from "./platform/work";
import { isApproved, reviewState, type ReviewState } from "./work-rules";
import type { DayAccess, LessonProgressStatus } from "./schedule";
import { progressStore, workStore } from "./platform/stores";

export type LessonView = LessonSummary & {
  status: LessonProgressStatus;
  reviewPoint: ReviewPoint | null;
  /** The review state at a review point; null for other lessons. */
  review: ReviewState | null;
  /** While locked: the review point (such as "2.4") the supervisor still has to accept. */
  waitingFor: string | null;
};

export type DayView = {
  n: number;
  title: string;
  estimatedMinutes: number;
  /** Locked while its first lesson is locked; done when every lesson is complete. */
  access: DayAccess;
  /** While locked: the review point the supervisor still has to accept. */
  waitingFor: string | null;
  lessons: LessonView[];
  completeCount: number;
};

export type ProgrammeView = {
  days: DayView[];
  lessonCount: number;
  completeCount: number;
  /** The day the intern is working on: the day of their first open, unfinished lesson, otherwise the latest open day. */
  currentDay: number | null;
  /** The review point holding the next lessons back, or null when nothing is locked. */
  waitingFor: string | null;
};

export function buildProgrammeView(progress: Map<string, LessonProgress>, work: Work = emptyWork(), lang: Lang = "en"): ProgrammeView {
  const { days } = contentFor(lang);
  // The review point that locks every lesson after it, once one is found.
  let gate: string | null = null;
  const dayViews = days.map((d): DayView => {
    const lessons = d.lessons.map((l): LessonView => {
      const reviewPoint = reviewPointFor(l.id) ?? null;
      const waitingFor = gate;
      const saved = l.available ? progress.get(l.id)?.status : undefined;
      const status: LessonProgressStatus = waitingFor ? "locked" : (saved ?? "not_started");
      if (!gate && reviewPoint && !isApproved(work, l.id)) gate = l.id;
      return { ...l, status, reviewPoint, review: reviewPoint ? reviewState(work, l.id) : null, waitingFor };
    });
    const locked = lessons[0]?.status === "locked";
    const allComplete = lessons.every((l) => l.available && l.status === "complete");
    return {
      n: d.n,
      title: d.title,
      estimatedMinutes: d.estimatedMinutes,
      access: locked ? "locked" : allComplete ? "done" : "open",
      waitingFor: locked ? lessons[0]!.waitingFor : null,
      lessons,
      completeCount: lessons.filter((l) => l.status === "complete").length,
    };
  });
  const open = dayViews.filter((d) => d.access !== "locked");
  const working = open.find((d) => d.lessons.some((l) => l.available && l.status !== "complete" && l.status !== "locked")) ?? open[open.length - 1];
  const firstLocked = dayViews.flatMap((d) => d.lessons).find((l) => l.status === "locked");
  return {
    days: dayViews,
    lessonCount: dayViews.reduce((n, d) => n + d.lessons.length, 0),
    completeCount: dayViews.reduce((n, d) => n + d.completeCount, 0),
    currentDay: working?.n ?? null,
    waitingFor: firstLocked?.waitingFor ?? null,
  };
}

export async function getProgrammeView(): Promise<ProgrammeView> {
  const { getLang } = await import("./i18n/server");
  const lang = await getLang();
  const intern = await auth.getCurrentIntern();
  const progress = intern ? await progressStore.list(intern.id) : new Map<string, LessonProgress>();
  const work = intern ? await workStore.get(intern.id) : emptyWork();
  return buildProgrammeView(progress, work, lang);
}

/** The first available lesson in the day that is not complete, for the day's primary action. */
export function nextLesson(day: DayView): LessonView | undefined {
  if (day.access === "locked") return undefined;
  return day.lessons.find((l) => l.available && l.status !== "complete" && l.status !== "locked");
}
