import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Headphones, RotateCcw, Send } from 'lucide-react';
import { api } from '../api';
import { formatTime } from '../constants';

export default function SupportChatAdminView({ currentUser, chatTick, onNotify }) {
  const [conversations, setConversations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef(null);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  async function loadConversations() {
    try {
      const list = await api.getSupportConversations(statusFilter);
      setConversations(list || []);
      setSelectedId((prev) => prev ?? list?.[0]?.id ?? null);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function loadMessages(convId) {
    if (!convId) return;
    try {
      const msgs = await api.getSupportMessages(convId);
      setMessages(msgs || []);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadConversations();
  }, [statusFilter, chatTick]);

  useEffect(() => {
    if (selectedId) loadMessages(selectedId);
  }, [selectedId, chatTick]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedId]);

  async function handleSend(e) {
    e.preventDefault();
    if (!selected || !text.trim()) return;
    setBusy(true);
    try {
      await api.sendSupportMessage(selected.id, text.trim());
      setText('');
      await Promise.all([loadMessages(selected.id), loadConversations()]);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus() {
    if (!selected) return;
    const nextStatus = selected.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setBusy(true);
    try {
      await api.updateSupportConversationStatus(selected.id, nextStatus);
      onNotify(
        nextStatus === 'CLOSED' ? 'Đã đóng phiên hỗ trợ.' : 'Đã mở lại phiên hỗ trợ.',
        'success'
      );
      await loadConversations();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Conversations Inbox */}
      <section className="flex h-[620px] flex-col rounded-xl border border-slate-700 bg-[#1B2336] lg:col-span-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700 p-3.5">
          <div className="flex items-center gap-2">
            <Headphones className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-white">Hộp thư hỗ trợ ({conversations.length})</h2>
          </div>
          <select
            aria-label="Lọc trạng thái phiên hỗ trợ"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded border border-slate-600 bg-[#0F172A] px-2 text-xs text-slate-100"
          >
            <option value="">Tất cả</option>
            <option value="OPEN">Đang mở</option>
            <option value="CLOSED">Đã đóng</option>
          </select>
        </div>

        <div className="flex-1 divide-y divide-slate-700/70 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Chưa có phiên hỗ trợ nào.</p>
          ) : (
            conversations.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`block w-full px-4 py-3.5 text-left transition ${
                    active ? 'bg-emerald-950/45' : 'hover:bg-[#272F42]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">{c.userName}</span>
                    <div className="flex items-center gap-1.5">
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-red-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {c.unreadCount}
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          c.status === 'OPEN'
                            ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-500/40 bg-slate-600/30 text-slate-300'
                        }`}
                      >
                        {c.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-300">{c.lastMessage || c.subject}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {c.userRoleCode} · {formatTime(c.lastMessageAt)}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Active Chat Thread */}
      <section className="flex h-[620px] flex-col rounded-xl border border-slate-700 bg-[#1B2336] lg:col-span-8">
        {!selected ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Chọn một hội thoại bên trái để bắt đầu hỗ trợ.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-white">{selected.userName}</h3>
                <p className="text-[11px] text-slate-400">
                  {selected.subject} · Vai trò: <span className="font-mono text-emerald-300">{selected.userRoleCode}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleStatus}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                  selected.status === 'OPEN'
                    ? 'border border-slate-600 bg-[#272F42] text-slate-200 hover:bg-slate-700'
                    : 'bg-[#22C55E] text-[#0F172A] hover:opacity-90'
                }`}
              >
                {selected.status === 'OPEN' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Đóng phiên
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Mở lại phiên
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((m) => {
                const isMine = m.senderId === currentUser?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <span className="mb-1 text-[11px] text-slate-400">
                      {m.senderName} ({m.senderRoleCode}) · {formatTime(m.createdAt)}
                    </span>
                    <div
                      className={`max-w-[78%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#22C55E] font-medium text-[#0F172A]'
                          : 'border border-slate-700 bg-[#0F172A] text-slate-100'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-700 bg-[#0F172A] p-3.5">
              <input
                disabled={selected.status === 'CLOSED'}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  selected.status === 'CLOSED'
                    ? 'Phiên hỗ trợ đã đóng — bấm "Mở lại phiên" để trả lời.'
                    : 'Nhập phản hồi cho người dùng...'
                }
                aria-label="Nhập phản hồi hỗ trợ"
                className="h-10 flex-1 rounded-lg border border-slate-600 bg-[#1B2336] px-3 text-sm text-slate-100 placeholder:text-slate-400 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={busy || selected.status === 'CLOSED' || !text.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#22C55E] px-4 text-xs font-semibold text-[#0F172A] hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Gửi
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
