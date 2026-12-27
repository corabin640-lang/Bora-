import { useState } from 'react';
import { Copy, Check, CornerUpLeft, SmilePlus, Globe, AlertCircle } from 'lucide-react';
import { type ChatMessage, REACTION_EMOJIS } from '../types';
import { PremiumAvatar } from './PremiumAvatar';
import { MarkdownMessage } from './MarkdownMessage';

interface MessageBubbleProps {
  message: ChatMessage;
  showAvatar: boolean;
  showSeen: boolean;
  showTimeSeparator: boolean;
  onReact: (id: string, emoji: string) => void;
  onReply: (message: ChatMessage) => void;
  onRetry?: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

export function MessageBubble({
  message,
  showAvatar,
  showSeen,
  showTimeSeparator,
  onReact,
  onReply,
  onRetry,
}: MessageBubbleProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore copy failure
    }
  };

  return (
    <div className="msg-enter">
      {showTimeSeparator && (
        <div className="my-4 flex justify-center">
          <span className="text-[11px] font-medium tabular-nums tracking-wide text-white/35">
            {formatTime(message.timestamp)}
          </span>
        </div>
      )}

      <div
        className={`group flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'} ${
          message.reaction ? 'mb-3.5' : 'mb-1.5'
        }`}
      >
        {!isUser && (
          <div className="w-7 shrink-0">
            {showAvatar && <PremiumAvatar size="sm" alt="নিশি" />}
          </div>
        )}

        <div
          className={`flex max-w-[84%] sm:max-w-[75%] md:max-w-[70%] flex-col ${
            isUser ? 'items-end' : 'items-start'
          }`}
        >
          {message.replyTo && (
            <div
              className={`mb-1 max-w-full rounded-xl px-3 py-1.5 text-[12px] text-white/60 ${
                isUser
                  ? 'bg-white/[0.06] text-right'
                  : 'bg-white/[0.05] text-left'
              }`}
            >
              <span className="font-medium text-pink-300/90">
                {message.replyTo.role === 'user' ? 'তুমি' : 'নিশি'}:{' '}
              </span>
              <span className="line-clamp-1">{message.replyTo.snippet}</span>
            </div>
          )}

          <div className="relative flex items-center gap-1.5">
            {/* Hover/tap actions on left for user messages */}
            {isUser && (
              <div className="relative hidden items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:flex">
                <ActionButtons
                  copied={copied}
                  onCopy={handleCopy}
                  onReply={() => onReply(message)}
                  onTogglePicker={() => setShowPicker((v) => !v)}
                />
                {showPicker && (
                  <ReactionPopover
                    side="left"
                    current={message.reaction}
                    onSelect={(emoji) => {
                      onReact(message.id, emoji);
                      setShowPicker(false);
                    }}
                  />
                )}
              </div>
            )}

            {/* Message bubble */}
            <div
              onDoubleClick={() => onReact(message.id, '❤️')}
              className={`relative rounded-[20px] px-3.5 py-2.5 transition-colors ${
                message.error
                  ? 'border border-rose-500/40 bg-rose-950/50 text-rose-100'
                  : isUser
                  ? 'messenger-user-bubble rounded-br-[6px] text-white'
                  : 'border border-white/[0.08] bg-[#161124]/92 rounded-bl-[6px] text-[#f3eff8] shadow-[0_8px_28px_-14px_rgba(0,0,0,0.85)]'
              }`}
            >
              {message.image && (
                <div className="mb-2 overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={message.image.previewUrl}
                    alt="সংযুক্ত ছবি"
                    className="max-h-60 w-full object-cover"
                  />
                </div>
              )}

              {!isUser && message.usedSearch && (
                <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-cyan-300/80">
                  <Globe className="h-3 w-3" />
                  <span>Google বিশ্লেষণসহ</span>
                </div>
              )}

              {message.error ? (
                <div className="flex flex-col gap-2 text-[14px]">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{message.text}</span>
                  </div>
                  {onRetry && (
                    <button
                      type="button"
                      onClick={onRetry}
                      className="self-start rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/30"
                    >
                      আবার চেষ্টা করো
                    </button>
                  )}
                </div>
              ) : (
                <MarkdownMessage
                  text={message.text}
                  isUser={isUser}
                  sources={message.sources}
                />
              )}

              {message.reaction && (
                <button
                  type="button"
                  onClick={() => onReact(message.id, message.reaction!)}
                  title="রিয়্যাকশন বদলাও বা সরাও"
                  className={`absolute -bottom-2.5 flex h-6 min-w-6 items-center justify-center rounded-full border border-white/15 bg-[#1b142c] px-1.5 text-[12px] shadow-md transition-transform hover:scale-110 ${
                    isUser ? 'left-2' : 'right-2'
                  }`}
                >
                  {message.reaction}
                </button>
              )}
            </div>

            {/* Hover/tap actions on right for assistant messages */}
            {!isUser && (
              <div className="relative hidden items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:flex">
                <ActionButtons
                  copied={copied}
                  onCopy={handleCopy}
                  onReply={() => onReply(message)}
                  onTogglePicker={() => setShowPicker((v) => !v)}
                />
                {showPicker && (
                  <ReactionPopover
                    side="right"
                    current={message.reaction}
                    onSelect={(emoji) => {
                      onReact(message.id, emoji);
                      setShowPicker(false);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Mobile quick tap reactions & reply row when selected */}
          <div className="mt-1 flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setShowPicker((v) => !v)}
              aria-label="রিয়্যাকশন দাও"
              className="text-[11px] text-white/30 active:text-pink-300"
            >
              রিয়্যাক্ট
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              aria-label="রিপ্লাই দাও"
              className="text-[11px] text-white/30 active:text-pink-300"
            >
              রিপ্লাই
            </button>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="কপি করো"
              className="text-[11px] text-white/30 active:text-pink-300"
            >
              {copied ? 'কপিড' : 'কপি'}
            </button>
          </div>
          {showPicker && (
            <div className="mt-1 sm:hidden">
              <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#1a132b] px-2 py-1 shadow-xl">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(message.id, emoji);
                      setShowPicker(false);
                    }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-base transition-transform active:scale-125 ${
                      message.reaction === emoji ? 'bg-pink-500/25' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {isUser && showSeen && (
        <div className="mb-1 flex justify-end pr-0.5">
          <div title="নিশি দেখেছে" className="opacity-85">
            <PremiumAvatar size="xs" alt="নিশি দেখেছে" />
          </div>
        </div>
      )}
    </div>
  );
}

function ActionButtons({
  copied,
  onCopy,
  onReply,
  onTogglePicker,
}: {
  copied: boolean;
  onCopy: () => void;
  onReply: () => void;
  onTogglePicker: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onTogglePicker}
        title="রিয়্যাকশন"
        className="flex h-7 w-7 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-pink-300"
      >
        <SmilePlus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onReply}
        title="রিপ্লাই"
        className="flex h-7 w-7 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-pink-300"
      >
        <CornerUpLeft className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onCopy}
        title="কপি"
        className="flex h-7 w-7 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-pink-300"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </>
  );
}

function ReactionPopover({
  side,
  current,
  onSelect,
}: {
  side: 'left' | 'right';
  current?: string;
  onSelect: (emoji: string) => void;
}) {
  return (
    <div
      className={`absolute bottom-8 z-30 flex items-center gap-0.5 rounded-full border border-white/15 bg-[#1b142c]/95 px-2 py-1 shadow-2xl backdrop-blur-xl ${
        side === 'left' ? 'right-0' : 'left-0'
      }`}
    >
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSelect(emoji)}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-[15px] transition-transform hover:scale-125 ${
            current === emoji ? 'bg-pink-500/25' : ''
          }`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
