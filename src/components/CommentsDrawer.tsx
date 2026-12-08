import React, { useEffect, useState } from 'react';
import { X, Send, MessageCircle } from 'lucide-react';
import { CommentItem } from '../types/witbox';
import { addComment, fetchComments } from '../lib/witboxService';
import { useAuth } from '../context/AuthContext';

interface CommentsDrawerProps {
  open: boolean;
  targetType: 'video' | 'joke' | 'meme';
  targetId: string;
  title: string;
  onClose: () => void;
  onCommentAdded: () => void;
  onRequireAuth: (reason: string) => void;
}

export function CommentsDrawer({
  open,
  targetType,
  targetId,
  title,
  onClose,
  onCommentAdded,
  onRequireAuth,
}: CommentsDrawerProps) {
  const { firebaseUser, profile, isVerified, isSuspended } = useAuth();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !targetId) return;
    let active = true;
    setLoading(true);
    setError('');
    fetchComments(targetType, targetId)
      .then((list) => {
        if (active) setComments(list);
      })
      .catch(() => {
        if (active) setError('Could not load comments right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, targetType, targetId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) {
      onRequireAuth('Sign in to post a comment on WitBox.');
      return;
    }
    if (!isVerified) {
      setError('Please verify your email address in the You tab before commenting.');
      return;
    }
    if (isSuspended) {
      setError('Your account is currently suspended from posting comments.');
      return;
    }
    if (!text.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      await addComment(targetType, targetId, profile, text);
      setText('');
      const updated = await fetchComments(targetType, targetId);
      setComments(updated);
      onCommentAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200 flex flex-col max-h-[82vh]">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="min-w-0 pr-3">
            <h3 className="text-base font-bold text-slate-900">Comments</h3>
            <p className="text-xs text-slate-500 truncate">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="flex gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-full bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 bg-slate-200 rounded" />
                    <div className="h-4 w-3/4 bg-slate-100 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <div className="py-10 text-center">
              <MessageCircle className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No comments yet</p>
              <p className="text-xs text-slate-500 mt-0.5">Be the first to drop a witty reply.</p>
            </div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
                <img
                  src={c.authorAvatar || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                  alt={c.authorUsername}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover bg-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">@{c.authorUsername}</span>
                  </div>
                  <p className="text-sm text-slate-800 mt-0.5 break-words leading-relaxed">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/70 rounded-b-2xl">
          {error && <p className="text-xs text-red-600 mb-2">{error}</p>}
          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => onRequireAuth('Sign in to comment on posts.')}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#7542D6] text-white text-sm font-semibold hover:bg-[#5B2CB5] transition-colors cursor-pointer"
            >
              Sign in to comment
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={400}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#7542D6]"
              />
              <button
                type="submit"
                disabled={submitting || !text.trim()}
                aria-label="Send comment"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
