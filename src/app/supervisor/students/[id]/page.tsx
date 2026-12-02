import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { reviewPointFor } from "@/lib/config";
import { contentFor, getLesson } from "@/lib/content/curriculum";
import { getLang, getT } from "@/lib/i18n/server";
import { requireSupervisor } from "@/lib/identity";
import { progressStore, settingsStore, workStore } from "@/lib/platform/stores";
import { getStudent } from "@/lib/platform/supervisors";
import { decisionsFor, reviewState, submissionsFor } from "@/lib/work-rules";
import { dateTime, EvidenceView } from "@/components/work/EvidenceView";
import { SupervisorReviewForm } from "@/components/work/SupervisorReviewForm";
import { PageHeader } from "@/components/PageHeader";
import { ProgressBadge, ReviewTag, SubmissionBadge } from "@/components/StatusBadges";

export async function generateMetadata() {
  const t = await getT();
  return { title: t["pages.supervisor.title"], robots: { index: false, follow: false } };
}

/**
 * One student: every lesson's progress by day, with submitted work under each lesson. At a
 * review point the supervisor accepts the latest version or asks for changes; accepting opens
 * the lessons after it for the student.
 */
export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireSupervisor();
  const { id } = await params;
  const student = await getStudent(decodeURIComponent(id));
  if (!student) notFound();
  const lang = await getLang();
  const t = await getT();
  const { days } = contentFor(lang);
  const [settings, progress, work] = await Promise.all([settingsStore.get(student.id), progressStore.list(student.id), workStore.get(student.id)]);
  const name = settings.name ?? student.name ?? student.email;
  const fileHref = (fileId: string) => `/supervisor/students/${encodeURIComponent(student.id)}/files/${encodeURIComponent(fileId)}`;

  return (
    <>
      <p className="ob-p">
        <Link className="gl-link" href="/supervisor">
          {t["pages.supervisor.back"]}
        </Link>
      </p>
      <PageHeader eyebrow={student.email} title={name} lead={t["pages.supervisor.studentLead"]} />
      {days.map((day) => (
        <section key={day.n} className="gl-section" aria-labelledby={`day-${day.n}`}>
          <h2 id={`day-${day.n}`} className="ob-h t-section-heading">
            {t["pages.supervisor.day"](day.n, day.title)}
          </h2>
          <ul className="ob-list gl-sublist">
            {day.lessons.map((l) => {
              const versions = submissionsFor(work, l.id);
              const lesson = versions.length ? getLesson(l.id, lang) : undefined;
              const [latest, ...earlier] = versions;
              const point = reviewPointFor(l.id);
              const state = point ? reviewState(work, l.id) : null;
              const decisions = point ? decisionsFor(work, l.id) : [];
              return (
                <li key={l.id} className="ob-sub gl-sub">
                  <div className="gl-sub__main">
                    <p className="ob-meta ob-p">{t["pages.dayLesson"](l.day, l.id)}</p>
                    <p className="ob-p gl-sub__title">{l.title}</p>
                    {lesson && latest ? (
                      <details className="gl-version" open={state === "awaiting_review"}>
                        <summary className="ob-p">{t["pages.supervisor.work"](versions.length)}</summary>
                        <EvidenceView lesson={lesson} submission={latest} fileHref={fileHref} />
                        {earlier.map((v) => (
                          <details key={v.id} className="ob-card ob-card--outlined gl-version">
                            <summary className="ob-h t-card-title">{t["pages.versionN"](v.version)}</summary>
                            <EvidenceView lesson={lesson} submission={v} fileHref={fileHref} />
                          </details>
                        ))}
                      </details>
                    ) : null}
                    {point && latest ? (
                      <div className="ob-card ob-card--outlined gl-review-record">
                        <p className="ob-p">
                          <strong>{t["pages.supervisor.reviewPoint"]}</strong> {point.supervisorDecides}
                        </p>
                        {decisions.length ? (
                          <ol className="gl-decisions">
                            {decisions.map((d) => (
                              <li key={d.id} className="gl-decision">
                                <p className="ob-p gl-inline-status">
                                  <ReviewTag decision={d.decision} />
                                  <span className="ob-meta">{t["pages.supervisor.decidedBy"](d.version, d.reviewerName, dateTime(d.recordedAt, lang))}</span>
                                </p>
                                {d.notes ? <p className="ob-p gl-prewrap">{d.notes}</p> : null}
                              </li>
                            ))}
                          </ol>
                        ) : null}
                        {state === "awaiting_review" ? (
                          <SupervisorReviewForm studentId={student.id} lessonId={l.id} version={latest.version} />
                        ) : (
                          <details>
                            <summary className="ob-p">{t["pages.supervisor.changeDecision"]}</summary>
                            <SupervisorReviewForm studentId={student.id} lessonId={l.id} version={latest.version} />
                          </details>
                        )}
                      </div>
                    ) : null}
                  </div>
                  <div className="ob-sub__actions">
                    <ProgressBadge status={progress.get(l.id)?.status ?? "not_started"} />
                    {versions.length ? <SubmissionBadge state="submitted" /> : null}
                    {versions.length && state ? <ReviewTag decision={state} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
