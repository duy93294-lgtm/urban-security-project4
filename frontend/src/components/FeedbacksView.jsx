import { useEffect, useState } from 'react';
import { MessageSquarePlus, Send, Star, Trash2 } from 'lucide-react';
import { api } from '../api';
import {
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
  formatTime,
  hasPermission,
} from '../constants';

export default function FeedbacksView({ currentUser, realtimeTick, onNotify }) {
  const [feedbacks, setFeedbacks] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create form
  const [category, setCategory] = useState('SUGGESTION');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [rating, setRating] = useState('5');
  const [submitting, setSubmitting] = useState(false);

  // Admin / privileged inline reply state
  const [replyMap, setReplyMap] = useState({});
  const [busyId, setBusyId] = useState(null);

  const isAdmin =
    currentUser?.roleCode === 'admin' ||
    hasPermission(currentUser, 'NOTIFICATION_MANAGE') ||
    hasPermission(currentUser, 'VERIFY_APPROVE');

  useEffect(() => {
    setFeedbacks([]);
    setReplyMap({});
    setTitle('');
    setContent('');
    setCategory('SUGGESTION');
    setRating('5');
  }, [currentUser?.id]);

  async function load() {
    try {
      const list = await api.getFeedbacks({
        category: categoryFilter,
        status: statusFilter,
      });
      setFeedbacks(list || []);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    load();
  }, [categoryFilter, statusFilter, currentUser?.id, realtimeTick]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createFeedback({
        category,
        title: title.trim(),
        content: content.trim(),
        rating: rating ? Number(rating) : null,
      });
      setTitle('');
      setContent('');
      setRating('5');
      onNotify('Đã gửi góp ý thành công.', 'success');
      await load();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(f) {
    const draft = replyMap[f.id] || {
      status: f.status === 'OPEN' ? 'RESOLVED' : f.status,
      adminReply: f.adminReply || '',
    };
    if (!draft.adminReply.trim()) {
      onNotify('Nhập nội dung phản hồi trước khi gửi.', 'error');
      return;
    }
    setBusyId(f.id);
    try {
      await api.replyFeedback(f.id, {
        status: draft.status,
        adminReply: draft.adminReply.trim(),
      });
      onNotify('Đã gửi phản hồi góp ý.', 'success');
      await load();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(f) {
    if (!window.confirm(`Xóa góp ý "${f.title}"?`)) return;
    setBusyId(f.id);
    try {
      await api.deleteFeedback(f.id);
      onNotify('Đã xóa góp ý.', 'success');
      await load();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Submit New Feedback Form */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-lg border border-slate-200 bg-white shadow-xs p-4 text-xs xl:col-span-4 xl:self-start"
      >
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">Gửi góp ý / Phản hồi mới</h2>
        </div>

        <label className="block">
          <span className="mb-1 block text-slate-600">Phân loại</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
          >
            {Object.entries(FEEDBACK_CATEGORY_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-slate-600">Tiêu đề *</span>
          <input
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Đề xuất lắp đèn chiếu sáng tuyến đường..."
            className="h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-slate-600">Nội dung chi tiết *</span>
          <textarea
            required
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Mô tả góp ý, đề xuất hoặc phản ánh của bạn..."
            className="w-full rounded-md border border-slate-200 bg-slate-50 p-2.5 text-slate-900"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-slate-600">Mức độ hài lòng hệ thống (tùy chọn)</span>
          <select
            value={rating}
            onChange={(e) => setRating(e.target.value)}
            className="h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
          >
            <option value="">Không chấm sao</option>
            <option value="5">5 sao — Rất hài lòng</option>
            <option value="4">4 sao — Hài lòng</option>
            <option value="3">3 sao — Bình thường</option>
            <option value="2">2 sao — Cần cải thiện</option>
            <option value="1">1 sao — Chưa hài lòng</option>
          </select>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-brand-500 font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {submitting ? 'Đang gửi...' : 'Gửi góp ý'}
        </button>
      </form>

      {/* Right: Feedbacks Inbox / History */}
      <div className="space-y-3 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white shadow-xs p-3">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Lọc loại góp ý"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900"
            >
              <option value="">Tất cả phân loại</option>
              {Object.entries(FEEDBACK_CATEGORY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc trạng thái góp ý"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900"
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(FEEDBACK_STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {isAdmin ? 'Toàn hộp thư' : 'Góp ý của tôi'}: {feedbacks.length}
          </span>
        </div>

        {feedbacks.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white shadow-xs p-8 text-center text-sm text-slate-500">
            Chưa có góp ý nào phù hợp bộ lọc.
          </div>
        ) : (
          <div className="space-y-3">
            {feedbacks.map((f) => {
              const cat = FEEDBACK_CATEGORY_META[f.category] || FEEDBACK_CATEGORY_META.SUGGESTION;
              const st = FEEDBACK_STATUS_META[f.status] || FEEDBACK_STATUS_META.OPEN;
              const draft = replyMap[f.id] || {
                status: f.status === 'OPEN' ? 'RESOLVED' : f.status,
                adminReply: f.adminReply || '',
              };

              return (
                <article
                  key={f.id}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white shadow-xs p-5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${cat.badge}`}>
                          {cat.label}
                        </span>
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${st.badge}`}>
                          {st.label}
                        </span>
                        {f.rating && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                            {f.rating}/5
                          </span>
                        )}
                      </div>
                      <h3 className="text-base leading-snug font-bold text-slate-900">{f.title}</h3>
                      <p className="text-[11px] text-slate-500">
                        Bởi <strong className="text-slate-800">{f.userName}</strong> ·{' '}
                        <span className="font-mono">{formatTime(f.createdAt)}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => handleDelete(f)}
                      aria-label={`Xóa góp ý ${f.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-red-500/20 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="rounded-lg bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900">{f.content}</p>

                  {f.adminReply && (
                    <div className="rounded-md border border-brand-200 bg-brand-50/70 p-2.5">
                      <div className="flex items-center justify-between text-[11px] text-brand-700">
                        <strong>Phản hồi từ {f.repliedByName || 'Trung tâm điều hành'}</strong>
                        <span className="font-mono">{formatTime(f.repliedAt)}</span>
                      </div>
                      <p className="mt-1 text-slate-900">{f.adminReply}</p>
                    </div>
                  )}

                  {isAdmin && (
                    <div className="space-y-2 border-t border-slate-200 pt-2.5">
                      <div className="flex flex-wrap gap-2">
                        <select
                          aria-label="Cập nhật trạng thái góp ý"
                          value={draft.status}
                          onChange={(e) =>
                            setReplyMap((prev) => ({
                              ...prev,
                              [f.id]: { ...draft, status: e.target.value },
                            }))
                          }
                          className="h-9 rounded border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900"
                        >
                          <option value="IN_REVIEW">Đang xem xét</option>
                          <option value="RESOLVED">Đã phản hồi</option>
                          <option value="OPEN">Mới gửi</option>
                        </select>
                        <input
                          value={draft.adminReply}
                          onChange={(e) =>
                            setReplyMap((prev) => ({
                              ...prev,
                              [f.id]: { ...draft, adminReply: e.target.value },
                            }))
                          }
                          placeholder="Nhập phản hồi của Trung tâm điều hành..."
                          className="h-9 min-w-[220px] flex-1 rounded border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => handleReply(f)}
                          className="h-9 rounded bg-brand-500 px-3 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          Phản hồi
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
