import Link from "next/link";
import type { LessonAccess } from "@/lib/lesson-access";
import { getT } from "@/lib/i18n/server";
import { ComingSoonBadge } from "@/components/StatusBadges";

/** Shown instead of a lesson whose file is not published yet: Coming soon. */
export async function LessonUnavailable({ access }: { access: Extract<LessonAccess, { kind: "coming_soon" }> }) {
  const t = await getT();
  const { summary } = access;
  return (
    <section className="ob-soon" aria-labelledby="unavailable-title">
      <ComingSoonBadge />
      <p className="ob-p t-label-meta gl-eyebrow">
        {t["ui.dayLesson"](summary.day, summary.id)}
      </p>
      <h1 id="unavailable-title" className="ob-h t-lesson-title">
        {summary.title}
      </h1>
      <p className="ob-p">
        {t["ui.unavailable.soon"]}
      </p>
      <div className="ob-card__actions">
        <Link className="ob-btn ob-btn--primary" href="/syllabus">
          {t["ui.unavailable.backToSyllabus"]}
        </Link>
        <Link className="ob-btn ob-btn--tertiary" href="/help">
          {t["ui.unavailable.getHelp"]}
        </Link>
      </div>
    </section>
  );
}
