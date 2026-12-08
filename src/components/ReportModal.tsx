import React, { useState } from 'react';
import { X, Flag } from 'lucide-react';
import { submitReport } from '../lib/witboxService';
import { useAuth } from '../context/AuthContext';

interface ReportModalProps {
  open: boolean;
  targetType: 'video' | 'joke' | 'meme' | 'comment' | 'user';
  targetId: string;
  onClose: () => void;
  onRequireAuth: (reason: string) => void;
}

const REASONS = [
  'Spam or misleading',
  'Harassment or hate speech',
  'Inappropriate or explicit content',
  'Copyright or stolen content',
  'Other community violation',
];

export function ReportModal({ open, targetType, targetId, onClose, onRequireAuth }: ReportModalProps) {
  const { firebaseUser, isVerified } = useAuth();
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth('Sign in to report inappropriate content.');
      return;
    }
    if (!isVerified) {
      setError('Verify your email address before submitting a moderation report.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await submitReport({ targetType, targetId, reason, details });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-slate-900">
            <Flag className="w-5 h-5 text-[#7542D6]" />
            <h3 className="text-base font-bold">Report {targetType}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              Report submitted. WitBox moderators will review this {targetType}.
            </p>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setDetails('');
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-[#7542D6] text-white text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Additional context (optional)</label>
              <textarea
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share any details that help moderators review..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
