'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput } from '@/components/ui';

interface Message {
  id: string;
  sender: 'provider' | 'customer';
  text: string;
}

export default function ChatPage({
  params,
}: {
  params: { id: string };
}) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm1',
      sender: 'provider',
      text: `Hello, I am assigned to booking ${params.id}. Let me know if there is any landmark near your gate.`,
    },
  ]);
  const [text, setText] = useState('');

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    // TODO(backend): Send chat message through real-time messaging backend.
    setMessages((prev) => [
      ...prev,
      { id: `m-${Date.now()}`, sender: 'customer', text: trimmed },
    ]);
    setText('');
  }

  return (
    <>
      <PageHeader title="Provider" />
      <main className="flex min-h-[calc(100vh-3.5rem)] flex-col px-5 pb-24">
        <p className="border-b border-neutral-100 py-3 text-[12px] text-neutral-500">
          Chat is in-app only. Phone numbers are not shared.
        </p>

        <div className="flex-1 space-y-3 py-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.sender === 'customer' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                  msg.sender === 'customer'
                    ? 'bg-black text-white'
                    : 'border border-neutral-300 bg-white text-black'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSend}
          className="fixed bottom-0 left-0 right-0 z-20 border-t border-neutral-200 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto flex max-w-md items-center gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Message
            </label>
            <input
              id="chat-input"
              type="text"
              placeholder="Write a message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={fieldInput}
            />
            <button
              type="submit"
              className={`${btnPrimary} !w-auto shrink-0 px-5`}
            >
              Send
            </button>
          </div>
        </form>
      </main>
    </>
  );
}
