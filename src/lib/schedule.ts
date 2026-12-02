/**
 * Day and lesson statuses, and how estimated times read. Every lesson is open from the start:
 * there is no calendar and nothing waits for a supervisor. Pure functions, unit-tested.
 */
export type DayAccess = "open" | "done";
export type LessonProgressStatus = "not_started" | "in_progress" | "complete";

/** "about 90 minutes" for lessons; day totals read in hours, such as "about 6 hours". */
export function formatMinutes(minutes: number, unit: "minutes" | "hours" = "minutes", lang: "en" | "vi" = "en"): string {
  if (lang === "vi") {
    if (unit === "minutes" || minutes < 60) return `khoảng ${minutes} phút`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `khoảng ${h} giờ ${m} phút` : `khoảng ${h} giờ`;
  }
  if (unit === "minutes" || minutes < 60) return `about ${minutes} minutes`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = `${h} ${h === 1 ? "hour" : "hours"}`;
  return m ? `about ${hours} ${m} minutes` : `about ${hours}`;
}
