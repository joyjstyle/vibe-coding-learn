"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { decideReview } from "@/lib/actions/supervisor";
import { useT } from "@/lib/i18n/client";

/** A supervisor accepts the latest version at a review point, or asks for changes. */
export function SupervisorReviewForm({ studentId, lessonId, version }: { studentId: string; lessonId: string; version: number }) {
  const router = useRouter();
  const t = useT();
  const id = `review-${lessonId.replace(".", "-")}`;
  const [decision, setDecision] = useState<"changes_requested" | "accepted" | "">("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ decision?: string; notes?: string; form?: string }>({});
  const [saved, setSaved] = useState<string | null>(null);

  async function submit() {
    const e: typeof errors = {};
    if (!decision) e.decision = t["ui.review.chooseDecision"];
    // The student needs to know what to change.
    if (decision === "changes_requested" && !notes.trim()) e.notes = t["ui.review.addNotes"];
    setErrors(e);
    setSaved(null);
    if (e.decision || e.notes) return;
    setBusy(true);
    const r = await decideReview({ studentId, lessonId, version, decision: decision as "changes_requested" | "accepted", notes }).catch(() => ({ ok: false as const, error: t["ui.saveFailed"] }));
    setBusy(false);
    if (r.ok) {
      setSaved(decision === "accepted" ? t["ui.review.accepted"] : t["ui.review.changesSent"]);
      setDecision("");
      setNotes("");
      router.refresh();
    } else setErrors({ form: r.error });
  }

  return (
    <form
      className="gl-reviewform"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <fieldset className="ob-fieldset" aria-describedby={errors.decision ? `${id}-decision-error` : undefined}>
        <legend>{t["ui.review.decisionFor"](version)}</legend>
        <label className="ob-option">
          <input type="radio" name={`${id}-decision`} value="accepted" checked={decision === "accepted"} onChange={() => setDecision("accepted")} />
          {t["ui.review.accept"]}
        </label>
        <label className="ob-option">
          <input type="radio" name={`${id}-decision`} value="changes_requested" checked={decision === "changes_requested"} onChange={() => setDecision("changes_requested")} />
          {t["ui.review.requestChanges"]}
        </label>
        {errors.decision ? (
          <p id={`${id}-decision-error`} className="ob-error-text">
            <span className="ob-glyph" aria-hidden="true">!</span>
            {errors.decision}
          </p>
        ) : null}
      </fieldset>
      <div className="ob-field gl-field">
        <label className="ob-label" htmlFor={`${id}-notes`}>
          {t["ui.review.notes"]} <span className="ob-req">{decision === "changes_requested" ? t["ui.required"] : t["ui.optional"]}</span>
        </label>
        <p className="ob-help" id={`${id}-notes-help`}>
          {t["ui.review.notesHelp"]}
        </p>
        <textarea
          id={`${id}-notes`}
          className="ob-input"
          rows={4}
          value={notes}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={errors.notes ? `${id}-notes-help ${id}-notes-error` : `${id}-notes-help`}
          onChange={(e) => setNotes(e.target.value)}
        />
        {errors.notes ? (
          <p id={`${id}-notes-error`} className="ob-error-text">
            <span className="ob-glyph" aria-hidden="true">!</span>
            {errors.notes}
          </p>
        ) : null}
      </div>
      <div className="ob-card__actions">
        <button type="submit" className="ob-btn ob-btn--primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? t["ui.review.saving"] : t["ui.review.save"]}
        </button>
      </div>
      <p className="ob-p t-label-meta gl-save" role="status">
        {saved}
      </p>
      <p className="ob-p ob-error-text gl-save--error" role="alert">
        {errors.form}
      </p>
    </form>
  );
}
