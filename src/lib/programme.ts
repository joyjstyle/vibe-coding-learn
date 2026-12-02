/**
 * What the Syllabus, Day and Home pages show: content joined with the intern's saved progress
 * and the review decisions they recorded. Every lesson is open from the start: there is no
 * calendar and nothing waits for a supervisor. Every number comes from content or progress data.
 */
import { contentFor } from "./content/curriculum";
import type { Lang } from "./i18n/lang";
import type { LessonSummary } from "./content/model";
import { reviewPointFor, type ReviewPoint } from "./config";
import { auth } from "./platform/auth";
import { type LessonProgress } from "./platform/progress";
import { emptyWork, type Work } from "./platform/work";
import { reviewState, type ReviewState } from "./work-rules";
import type { DayAccess, LessonProgressStatus } from "./schedule";
import { progressStore, workStore } from "./platform/stores";

export type LessonView = LessonSummary & {
  status: LessonProgressStatus;
  reviewPoint: ReviewPoint | null;
  /** The recorded review state at a review point; null for other lessons. */
  review: ReviewState | null;
};

export type DayView = {
  n: number;
  title: string;
  estimatedMinutes: number;
  /** Done when every lesson in the day is complete. */
  access: DayAccess;
  lessons: LessonView[];
  completeCount: number;
};

export type ProgrammeView = {
  days: DayView[];
  lessonCount: number;
  completeCount: number;
  /** The day the intern is working on: the day of their first unfinished lesson, otherwise the last day. */
  currentDay: number | null;
};

export function buildProgrammeView(progress: Map<string, LessonProgress>, work: Work = emptyWork(), lang: Lang = "en"): ProgrammeView {
  const { days } = contentFor(lang);
  const dayViews = days.map((d): DayView => {
    const lessons = d.lessons.map((l): LessonView => {
      const reviewPoint = reviewPointFor(l.id) ?? null;
      const status = (l.available ? progress.get(l.id)?.status : undefined) ?? "not_started";
      return { ...l, status, reviewPoint, review: reviewPoint ? reviewState(work, l.id) : null };
    });
    const allComplete = lessons.every((l) => l.available && l.status === "complete");
    return {
      n: d.n,
      title: d.title,
      estimatedMinutes: d.estimatedMinutes,
      access: allComplete ? "done" : "open",
      lessons,
      completeCount: lessons.filter((l) => l.status === "complete").length,
    };
  });
  const working = dayViews.find((d) => d.lessons.some((l) => l.available && l.status !== "complete")) ?? dayViews[dayViews.length - 1];
  return {
    days: dayViews,
    lessonCount: dayViews.reduce((n, d) => n + d.lessons.length, 0),
    completeCount: dayViews.reduce((n, d) => n + d.completeCount, 0),
    currentDay: working?.n ?? null,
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
  return day.lessons.find((l) => l.available && l.status !== "complete");
}
