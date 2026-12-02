/**
 * Platform configuration from config/, validated at load. Server-side only.
 */
import { z } from "zod";
import daysJson from "@config/days.json";
import reviewPointsJson from "@config/review-points.json";

const DaysSchema = z.object({ goals: z.record(z.string().regex(/^\d+$/), z.string().min(1).nullable()) });
const dayGoals = DaysSchema.parse(daysJson).goals;

/** The day's one-sentence goal, or null while it is not yet supplied. */
export function dayGoal(n: number): string | null {
  return dayGoals[String(n)] ?? null;
}

const ReviewPointsSchema = z.object({
  status: z.literal("proposed"),
  reviewPoints: z.array(z.object({ lesson: z.string().regex(/^\d+\.\d+$/), supervisorDecides: z.string().min(1) })),
});
const reviewPoints = ReviewPointsSchema.parse(reviewPointsJson).reviewPoints;

export type ReviewPoint = { lesson: string; supervisorDecides: string };

export function reviewPointFor(lessonId: string): ReviewPoint | undefined {
  return reviewPoints.find((r) => r.lesson === lessonId);
}

export const allReviewPoints: readonly ReviewPoint[] = reviewPoints;
