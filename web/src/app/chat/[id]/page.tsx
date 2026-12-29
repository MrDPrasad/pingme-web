'use client';

import { useEffect, useState } from 'react';
import { ChatMessageDoc, filterOffPlatformContent } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { callFn, subscribeChatMessages } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput } from '@/components/ui';
import { useOnlineStatus } from '@/components/OfflineBanner';

export default function ChatPage({ params }: { params: { id: string } }) {
  const { user } = useAuth();
  const online = useOnlineStatus();
  const [messages, setMessages] = useState<ChatMessageDoc[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    return subscribeChatMessages(params.id, setMessages);
  }, [params.id]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !online) return;

    const filter = filterOffPlatformContent(trimmed);
    if (!filter.allowed) {
      setError('Sharing phone numbers, emails, or links is not allowed in chat.');
      return;
    }

    setError('');
    setSending(true);
    try {
      await callFn('sendChatMessage', { bookingId: params.id, text: trimmed });
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <PageHeader title={`Chat · ${params.id}`} />
      <main className="flex min-h-[calc(100dvh-3.5rem)] flex-col px-4 sm:px-6 pb-28 max-w-2xl mx-auto">
        <p className="border-b border-neutral-100 py-3 text-[12px] text-neutral-500">
          Chat is in-app only. Phone numbers, emails, and links are blocked to protect both sides.
        </p>

        <div className="flex-1 space-y-3 py-5">
          {messages.length === 0 ? (
            <p className="text-[14px] text-neutral-400">No messages yet.</p>
          ) : (
            messages.map((msg) => {
              const mine = user?.uid === msg.senderId;
              return (
                <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                      mine ? 'bg-black text-white' : 'border border-neutral-300 bg-white text-black'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="fixed bottom-0 left-0 right-0 z-20 border-t border-neutral-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto max-w-2xl space-y-2">
            {error && <p className="text-[12px] text-black">{error}</p>}
            <div className="flex items-center gap-2">
              <label htmlFor="chat-input" className="sr-only">Message</label>
              <input
                id="chat-input"
                type="text"
                placeholder="Write a message"
                value={text}
                onChange={(e) => { setText(e.target.value); setError(''); }}
                className={fieldInput}
              />
              <button type="submit" disabled={!online || sending} className={`${btnPrimary} !w-auto shrink-0 px-5`}>
                Send
              </button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
