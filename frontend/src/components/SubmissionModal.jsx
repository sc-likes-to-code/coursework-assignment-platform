import { useState } from 'react';
import { api } from '../lib/api';
import { fmtDate } from '../lib/format';
import { ErrorMessage, Modal } from './ui';
import Seal from './Seal';

/**
 * Two-step submission confirmation, then the registrar's seal.
 *  Step 1: "Yes, I have submitted"  -> POST /submission/request  (pending)
 *  Step 2: "Confirm submission"     -> POST /submission/confirm  (confirmed, final)
 * A pending request from an earlier visit opens straight at step 2.
 */
export default function SubmissionModal({ target, onClose, onDone }) {
  const { assignment, submission } = target;
  const [step, setStep] = useState(submission.status === 'pending' ? 2 : 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const body = { groupId: submission.groupId };
  const base = `/assignments/${assignment.id}/submission`;

  const run = async (fn, next) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      next();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const goBack = () =>
    run(() => api.del(base, body), () => { onDone(); onClose(); });

  const finish = () => run(() => api.post(`${base}/confirm`, body), () => { setStep(3); onDone(); });

  const stepDot = (n, label) => (
    <div className="flex items-center gap-2">
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200 ${
          step >= n ? 'bg-accent text-on-accent' : 'border border-line-strong text-ink-3'
        }`}
      >
        {n}
      </span>
      <span className={`text-sm transition-colors duration-200 ${step >= n ? 'font-medium text-ink' : 'text-ink-3'}`}>{label}</span>
    </div>
  );

  if (step === 3) {
    return (
      <Modal open onClose={onClose}>
        <div className="flex flex-col items-center py-2 text-center">
          <Seal date={fmtDate(new Date())} />
          <h2 className="mt-5 font-serif text-2xl font-semibold text-ink">Submission received</h2>
          <p className="mt-1.5 max-w-xs text-ink-2">
            <span className="font-medium text-ink">{assignment.title}</span> is recorded as submitted for{' '}
            <span className="font-medium text-ink">{submission.groupName}</span>. Your professor can see it now.
          </p>
          <button className="btn-primary mt-6 min-w-32" onClick={onClose}>Done</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title={step === 1 ? 'Have you submitted your work?' : 'Confirm for your whole group'}>
      <div className="space-y-5">
        <div className="flex items-center gap-3" aria-label={`Step ${step} of 2`}>
          {stepDot(1, 'Declare')}
          <span className="relative h-px flex-1 bg-line" aria-hidden>
            <span className="absolute inset-0 origin-left bg-accent transition-transform duration-300" style={{ transform: `scaleX(${step >= 2 ? 1 : 0})`, transitionTimingFunction: 'var(--ease-out)' }} />
          </span>
          {stepDot(2, 'Confirm')}
        </div>

        <p className="rounded-md border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-2">
          <span className="font-medium text-ink">{assignment.title}</span>
          <br />Group: {submission.groupName}
        </p>

        <ErrorMessage error={error} />

        {step === 1 ? (
          <>
            <p className="text-ink-2">Confirm only after your group&apos;s files are uploaded to the OneDrive link from your professor.</p>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={onClose} disabled={busy}>Not yet</button>
              <button className="btn-primary" disabled={busy} onClick={() => run(() => api.post(`${base}/request`, body), () => setStep(2))}>
                Yes, I have submitted
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-ink-2">
              This records the submission for <strong className="text-ink">every member</strong> of {submission.groupName}. It can&apos;t be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={goBack} disabled={busy}>Go back</button>
              <button className="btn-ok" disabled={busy} onClick={finish}>{busy ? 'Confirming…' : 'Confirm submission'}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
