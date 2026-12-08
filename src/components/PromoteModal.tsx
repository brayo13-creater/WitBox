import React, { useState } from 'react';
import { X, TrendingUp } from 'lucide-react';
import { requestPostPromotion } from '../lib/witboxService';
import { useAuth } from '../context/AuthContext';

interface PromoteModalProps {
  open: boolean;
  targetType: 'video' | 'joke' | 'meme';
  targetId: string;
  targetTitle: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export function PromoteModal({
  open,
  targetType,
  targetId,
  targetTitle,
  onClose,
  onSubmitted,
}: PromoteModalProps) {
  const { profile, isVerified } = useAuth();
  const [budget, setBudget] = useState('25');
  const [durationDays, setDurationDays] = useState('7');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isVerified) {
      setError('Verified account required to request promotion.');
      return;
    }
    const parsedBudget = Number(budget);
    const parsedDays = Number(durationDays);
    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      setError('Enter a valid promotion budget greater than $0.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await requestPostPromotion({
        profile,
        targetType,
        targetId,
        targetTitle,
        requestedBudget: parsedBudget,
        durationDays: parsedDays,
      });
      setSuccess(true);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request promotion.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-slate-900">
            <TrendingUp className="w-5 h-5 text-[#7542D6]" />
            <h3 className="text-base font-bold">Request Paid Promotion</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close promote dialog"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600 mb-4 leading-relaxed">
          Submit a promotion request for <span className="font-semibold text-slate-900">"{targetTitle}"</span>. Only authorised WitBox administrators can approve and activate paid promotions after payment arrangement.
        </p>

        {success ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-sm font-medium text-emerald-800">
              Promotion request queued for administrator review. No payment has been charged online.
            </p>
            <button
              type="button"
              onClick={() => {
                setSuccess(false);
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-[#7542D6] text-white text-sm font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Proposed Budget (USD)</label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  required
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#7542D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Duration (Days)</label>
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
                >
                  <option value="3">3 days</option>
                  <option value="7">7 days</option>
                  <option value="14">14 days</option>
                  <option value="30">30 days</option>
                </select>
              </div>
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
                {submitting ? 'Sending...' : 'Submit Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
