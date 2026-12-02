/**
 * Day and lesson statuses, and how estimated times read. Lessons open in order: everything
 * up to the first review point a supervisor has not accepted (see programme.ts). There is
 * no calendar. Pure functions, unit-tested.
 */
export type DayAccess = "locked" | "open" | "done";
export type LessonProgressStatus = "locked" | "not_started" | "in_progress" | "complete";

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
