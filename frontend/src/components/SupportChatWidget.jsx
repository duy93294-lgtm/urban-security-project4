import { useEffect, useRef, useState } from 'react';
import { Headphones, Send, X } from 'lucide-react';
import { api } from '../api';
import { formatTime } from '../constants';

export default function SupportChatWidget({ currentUser, chatTick, onNotify }) {
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  async function syncSummary() {
    try {
      const list = await api.getSupportConversations();
      const current = list?.find((c) => c.status === 'OPEN') || list?.[0] || null;
      setConversation(current);
      setUnreadCount(list?.reduce((sum, c) => sum + (c.unreadCount || 0), 0) || 0);
      if (open && current) {
        const msgs = await api.getSupportMessages(current.id);
        setMessages(msgs || []);
        setUnreadCount(0);
      }
    } catch {
      // Non-blocking background sync
    }
  }

  useEffect(() => {
    setConversation(null);
    setMessages([]);
    setUnreadCount(0);
    setText('');
    setOpen(false);
  }, [currentUser?.id]);

  useEffect(() => {
    syncSummary();
  }, [currentUser?.id, chatTick, open]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  async function handleSend(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setSending(true);
    try {
      let target = conversation;
      if (!target || target.status === 'CLOSED') {
        target = await api.openSupportConversation({ subject: 'Hỗ trợ trực tuyến' });
        setConversation(target);
      }
      await api.sendSupportMessage(target.id, content);
      setText('');
      const msgs = await api.getSupportMessages(target.id);
      setMessages(msgs || []);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed right-5 bottom-5 z-[1150]">
      {open ? (
        <div
          role="dialog"
          aria-label="Chat hỗ trợ trực tuyến"
          className="flex h-[480px] w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white shadow-xs px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/20 text-brand-700">
                <Headphones className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Hỗ trợ trực tuyến</h2>
                <p className="text-[11px] text-emerald-600">● Trung tâm điều hành 24/7</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Thu gọn khung chat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600">
                Xin chào <strong>{currentUser?.fullName}</strong>! Nhắn tin tại đây để kết nối trực tiếp với Trung tâm Chỉ huy An ninh.
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.senderId === currentUser?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <span className="mb-0.5 text-[10px] text-slate-500">
                      {isMine ? 'Bạn' : m.senderName} · {formatTime(m.createdAt)}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                        isMine
                          ? 'bg-brand-500 font-medium text-white'
                          : 'border border-slate-200 bg-white shadow-xs text-slate-900'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-2.5">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                conversation?.status === 'CLOSED'
                  ? 'Phiên cũ đã đóng — gửi tin để mở phiên mới...'
                  : 'Nhập tin nhắn hỗ trợ...'
              }
              aria-label="Nhập tin nhắn hỗ trợ"
              className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Gửi tin nhắn"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Mở chat hỗ trợ (${unreadCount} tin chưa đọc)`}
          className="relative inline-flex h-13 items-center gap-2 rounded-full bg-brand-500 px-4 text-xs font-bold text-white shadow-[0_10px_30px_-6px_rgba(99,102,241,0.75)] transition hover:scale-105"
        >
          <Headphones className="h-5 w-5" aria-hidden="true" />
          <span>Hỗ trợ</span>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
