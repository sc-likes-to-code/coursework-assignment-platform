import { useState } from 'react';
import { api } from '../lib/api';
import { ErrorMessage, Modal } from './ui';

/**
 * Two-step submission confirmation.
 *  Step 1: "Yes, I have submitted"  -> POST /submission/request  (status: pending)
 *  Step 2: "Confirm submission"     -> POST /submission/confirm  (status: confirmed, final)
 * If the group already has a pending request (e.g. from an earlier session) we open at step 2.
 */
export default function SubmissionModal({ target, onClose, onDone }) {
  // target = { assignment, submission }  (submission = this student's group entry)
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

  const cancelPending = () =>
    run(
      () => (submission.status === 'pending' || step === 2 ? api.del(base, body) : Promise.resolve()),
      () => {
        onDone();
        onClose();
      },
    );

  return (
    <Modal open onClose={busy ? () => {} : onClose} title={step === 1 ? 'Submit assignment' : 'Final confirmation'}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-medium text-slate-900">{assignment.title}</span> · group{' '}
          <span className="font-medium text-slate-900">{submission.groupName}</span>
        </p>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-500" aria-label={`Step ${step} of 2`}>
          <span className={`rounded-full px-2 py-0.5 ${step === 1 ? 'bg-indigo-600 text-white' : 'bg-emerald-100 text-emerald-700'}`}>1 · Declare</span>
          <span className="h-px flex-1 bg-slate-200" />
          <span className={`rounded-full px-2 py-0.5 ${step === 2 ? 'bg-indigo-600 text-white' : 'bg-slate-100'}`}>2 · Confirm</span>
        </div>

        <ErrorMessage error={error} />

        {step === 1 ? (
          <>
            <p className="text-sm text-slate-600">Have you uploaded your group&apos;s work to the OneDrive link provided by your professor?</p>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={onClose} disabled={busy}>Not yet</button>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={() => run(() => api.post(`${base}/request`, body), () => setStep(2))}
              >
                Yes, I have submitted
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              This records the submission for <strong>every member</strong> of the group and cannot be undone. Are you sure?
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn-secondary" onClick={cancelPending} disabled={busy}>Go back</button>
              <button
                className="btn-success"
                disabled={busy}
                onClick={() =>
                  run(() => api.post(`${base}/confirm`, body), () => {
                    onDone();
                    onClose();
                  })
                }
              >
                {busy ? 'Confirming…' : 'Confirm submission'}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
