import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Info,
  X,
  ArrowDown,
  Globe,
  Crown,
  WifiOff,
  Sparkles,
} from 'lucide-react';
import {
  MOOD_OPTIONS,
  NISHI_BACKDROP_URL,
  WELCOME_MESSAGE,
  type ChatImageAttachment,
  type ChatMessage,
  type NishiMood,
  type SourceItem,
  type UserPreferences,
} from './types';
import { PremiumAvatar, VerifiedBadge } from './components/PremiumAvatar';
import { MessageBubble } from './components/MessageBubble';
import { Composer } from './components/Composer';
import { ProfileSidebar } from './components/ProfileSidebar';
import { useOnlineStatus } from './hooks/usePWAInstall';

const STORAGE_MESSAGES_KEY = 'nishi_ai_messages_v1';
const STORAGE_PREFS_KEY = 'nishi_ai_prefs_v1';

const DEFAULT_PREFS: UserPreferences = {
  userName: 'জান',
  mood: 'romantic',
  useSearch: false,
  deepThink: false,
  memories: [],
};

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_MESSAGES_KEY);
    if (!raw) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Fallback to welcome message
  }
  return [WELCOME_MESSAGE];
}

function loadPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [prefs, setPrefs] = useState<UserPreferences>(loadPrefs);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [waitingFirstToken, setWaitingFirstToken] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const isOnline = useOnlineStatus();
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const shouldAutoScrollRef = useRef(true);

  useEffect(() => {
    try {
      // Strip huge base64 previewUrl if storing dozens of photos to keep quota safe
      const lightweight = messages.slice(-120).map((m) =>
        m.image && m.image.previewUrl.length > 200000 ? { ...m, image: undefined } : m
      );
      localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(lightweight));
    } catch {
      // Storage quota full — silently keep in memory
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage error
    }
  }, [prefs]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      scrollToBottom('auto');
    }
  }, [messages, waitingFirstToken, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distance < 100;
    shouldAutoScrollRef.current = atBottom;
    setShowScrollDown(!atBottom);
  };

  const updatePrefs = (patch: Partial<UserPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const activeMood = useMemo(
    () => MOOD_OPTIONS.find((m) => m.id === prefs.mood) ?? MOOD_OPTIONS[0],
    [prefs.mood]
  );

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setWaitingFirstToken(false);
  };

  const sendMessage = async (
    text: string,
    image?: ChatImageAttachment,
    overrides?: { mood?: NishiMood; useSearch?: boolean }
  ) => {
    const effectiveMood = overrides?.mood ?? prefs.mood;
    const effectiveSearch = overrides?.useSearch ?? prefs.useSearch;

    if (overrides?.mood && overrides.mood !== prefs.mood) {
      updatePrefs({ mood: overrides.mood });
    }
    if (overrides?.useSearch !== undefined && overrides.useSearch !== prefs.useSearch) {
      updatePrefs({ useSearch: overrides.useSearch });
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: text || 'এই ছবিটা দেখো তো নিশি',
      timestamp: Date.now(),
      image: image ? { mimeType: image.mimeType, previewUrl: image.previewUrl } : undefined,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            role: replyTo.role,
            snippet: replyTo.text.slice(0, 90),
          }
        : undefined,
    };

    const assistantId = `a-${Date.now() + 1}`;
    const historyForApi = [...messages.filter((m) => !m.error), userMsg]
      .slice(-16)
      .map((m, idx, arr) => ({
        role: m.role,
        text: m.text,
        image:
          idx === arr.length - 1 && image
            ? { mimeType: image.mimeType, data: image.data }
            : undefined,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setReplyTo(null);
    shouldAutoScrollRef.current = true;
    setIsStreaming(true);
    setWaitingFirstToken(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let assistantAdded = false;
    let accumulatedText = '';
    let collectedSources: SourceItem[] = [];

    const ensureAssistantBubble = () => {
      if (!assistantAdded) {
        assistantAdded = true;
        setWaitingFirstToken(false);
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: 'assistant',
            text: '',
            timestamp: Date.now(),
            usedSearch: effectiveSearch,
          },
        ]);
      }
    };

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          mood: effectiveMood,
          useSearch: effectiveSearch,
          deepThink: prefs.deepThink,
          userName: prefs.userName,
          memories: prefs.memories,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorMsg = 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে।';
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) errorMsg = errJson.error;
        } catch {
          // Keep default message
        }
        throw new Error(errorMsg);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('স্ট্রিমিং রেসপন্স পাওয়া যায়নি।');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          if (!block.trim()) continue;
          let eventName = 'message';
          let dataRaw = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataRaw += line.slice(5).trim();
            }
          }
          if (!dataRaw) continue;
          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(dataRaw) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (eventName === 'delta' && typeof payload.text === 'string') {
            ensureAssistantBubble();
            accumulatedText += payload.text;
            const snapshot = accumulatedText;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: snapshot } : m))
            );
          } else if (eventName === 'sources' && Array.isArray(payload.sources)) {
            collectedSources = payload.sources as SourceItem[];
            ensureAssistantBubble();
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, sources: collectedSources } : m
              )
            );
          } else if (eventName === 'error') {
            const msg =
              typeof payload.message === 'string'
                ? payload.message
                : 'একটু সমস্যা হয়েছে, আবার চেষ্টা করো।';
            throw new Error(msg);
          }
        }
      }

      if (!assistantAdded) {
        setWaitingFirstToken(false);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setWaitingFirstToken(false);
        return;
      }
      const errText =
        err instanceof Error
          ? err.message
          : 'উত্তর আনতে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করো সোনা।';
      setWaitingFirstToken(false);
      if (assistantAdded) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, text: accumulatedText || errText, error: !accumulatedText }
              : m
          )
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: 'assistant',
            text: errText,
            timestamp: Date.now(),
            error: true,
          },
        ]);
      }
    } finally {
      setIsStreaming(false);
      setWaitingFirstToken(false);
      abortRef.current = null;
    }
  };

  const handleReact = (id: string, emoji: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, reaction: m.reaction === emoji ? undefined : emoji } : m
      )
    );
  };

  const handleRetryLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    setMessages((prev) => prev.filter((m) => !m.error));
    sendMessage(lastUser.text);
  };

  const handleClearChat = () => {
    handleStop();
    setMessages([{ ...WELCOME_MESSAGE, id: `welcome-${Date.now()}`, timestamp: Date.now() }]);
    setReplyTo(null);
  };

  const handleExportChat = () => {
    const lines = messages.map((m) => {
      const who = m.role === 'user' ? prefs.userName : 'নিশি';
      const time = new Date(m.timestamp).toLocaleString('bn-BD');
      return `[${time}] ${who}:\n${m.text}\n`;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nishi-ai-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const lastUserIndex = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return i;
    }
    return -1;
  }, [messages]);

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-[#08060e] text-[#f5f3f9]">
      {/* Subtle Luxury Neon Ambient Background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={NISHI_BACKDROP_URL}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-[0.14] blur-3xl scale-110"
        />
        <div
          className="ambient-orb-rose absolute -top-28 left-[12%] h-[420px] w-[420px] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(244,63,142,0.22) 0%, rgba(192,38,211,0.08) 55%, transparent 75%)',
          }}
        />
        <div
          className="ambient-orb-violet absolute right-[8%] -bottom-32 h-[460px] w-[460px] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(139,92,246,0.22) 0%, rgba(34,211,238,0.07) 58%, transparent 78%)',
          }}
        />
        <div className="absolute inset-0 bg-[#08060e]/60" />
      </div>

      {/* Main Messenger Chat Column */}
      <main className="relative z-10 flex h-full min-w-0 flex-1 flex-col pt-safe pb-safe">
        {/* Messenger Top Header */}
        <header className="flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0b0813]/82 px-3 backdrop-blur-xl sm:px-5">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex min-w-0 items-center gap-3 rounded-xl py-1 pr-2 text-left transition-colors hover:bg-white/[0.04]"
          >
            <PremiumAvatar size="md" showOnline showBadge showRing alt="নিশি" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate font-display text-[16px] font-semibold tracking-tight text-white">
                  নিশি
                </h1>
                <VerifiedBadge />
              </div>
              <p className="flex items-center gap-1.5 truncate text-[12px] text-white/55">
                <span className={activeMood.accentClass}>{activeMood.label}</span>
                <span aria-hidden="true">·</span>
                <span>{isStreaming ? 'লিখছে...' : 'সক্রিয় আছে'}</span>
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => updatePrefs({ useSearch: !prefs.useSearch })}
              title={prefs.useSearch ? 'Google Search চালু' : 'Google Search চালু করো'}
              aria-label="Google Search"
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                prefs.useSearch
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-white/60 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <Globe className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              title="মেসেজ খুঁজো"
              aria-label="মেসেজ খুঁজো"
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                searchOpen
                  ? 'bg-pink-500/20 text-pink-200'
                  : 'text-white/60 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              title="প্রোফাইল ও সেটিংস"
              aria-label="প্রোফাইল ও সেটিংস"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/[0.08] hover:text-pink-200 xl:hidden"
            >
              <Info className="h-[19px] w-[19px]" />
            </button>
          </div>
        </header>

        {/* Collapsible Search Bar */}
        {searchOpen && (
          <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#100c1b]/90 px-4 py-2 backdrop-blur-xl">
            <Search className="h-4 w-4 shrink-0 text-white/40" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="চ্যাটের ভেতর কিছু খুঁজো..."
              className="w-full bg-transparent text-[14px] text-white placeholder:text-white/35 focus:outline-none"
            />
            {searchQuery && (
              <span className="shrink-0 text-[11px] tabular-nums text-white/45">
                {filteredMessages.length} টি
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(false);
              }}
              aria-label="সার্চ বন্ধ করো"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Offline Banner */}
        {!isOnline && (
          <div className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-400/20 bg-amber-500/15 px-3 py-1.5 text-[12px] font-medium text-amber-200">
            <WifiOff className="h-3.5 w-3.5" />
            <span>ইন্টারনেট সংযোগ নেই — পুরোনো চ্যাট দেখা যাচ্ছে</span>
          </div>
        )}

        {/* Scrollable Message Area */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="chat-scroll relative flex-1 overflow-y-auto px-3 py-4 sm:px-6"
        >
          <div className="mx-auto flex w-full max-w-[820px] flex-col">
            {/* Messenger-style Intro Profile Banner at top of chat */}
            {!searchQuery && (
              <div className="mb-6 flex flex-col items-center pt-3 pb-2 text-center">
                <PremiumAvatar size="lg" showRing showBadge showOnline alt="নিশি" />
                <div className="mt-2.5 flex items-center gap-1.5">
                  <h2 className="font-display text-lg font-semibold text-white">নিশি</h2>
                  <VerifiedBadge />
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-pink-200/80">
                  <Crown className="h-3.5 w-3.5 text-pink-400" />
                  <span>প্রিমিয়াম বাংলা AI বউ</span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/55">
                    <Sparkles className="h-3 w-3 text-violet-300" />
                    <span>Google ও কোডিং মাস্টার</span>
                  </span>
                </div>
              </div>
            )}

            {/* Message Feed */}
            {filteredMessages.length === 0 ? (
              <div className="py-12 text-center text-[14px] text-white/45">
                “{searchQuery}” নিয়ে কোনো মেসেজ পাওয়া যায়নি।
              </div>
            ) : (
              filteredMessages.map((msg, idx) => {
                const prev = filteredMessages[idx - 1];
                const next = filteredMessages[idx + 1];
                const showTimeSeparator =
                  !prev || msg.timestamp - prev.timestamp > 1000 * 60 * 12;
                const showAvatar =
                  msg.role === 'assistant' && (!next || next.role !== 'assistant');
                const originalIndex = messages.indexOf(msg);
                const showSeen =
                  msg.role === 'user' &&
                  originalIndex === lastUserIndex &&
                  !isStreaming;

                return (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    showAvatar={showAvatar}
                    showSeen={showSeen}
                    showTimeSeparator={showTimeSeparator}
                    onReact={handleReact}
                    onReply={(target) => setReplyTo(target)}
                    onRetry={msg.error ? handleRetryLast : undefined}
                  />
                );
              })
            )}

            {/* Messenger Typing Indicator */}
            {waitingFirstToken && (
              <div className="msg-enter mb-2 flex items-end gap-2">
                <div className="w-7 shrink-0">
                  <PremiumAvatar size="sm" alt="নিশি" />
                </div>
                <div className="flex items-center gap-1.5 rounded-[20px] rounded-bl-[6px] border border-white/[0.08] bg-[#161124]/92 px-4 py-3">
                  <span className="typing-dot h-2 w-2 rounded-full bg-pink-400" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-400" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-violet-400" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Floating Scroll-to-Bottom Button */}
        {showScrollDown && (
          <button
            type="button"
            onClick={() => {
              shouldAutoScrollRef.current = true;
              scrollToBottom('smooth');
            }}
            aria-label="নিচে যাও"
            className="absolute right-5 bottom-[148px] z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#19122b]/90 text-pink-200 shadow-lg backdrop-blur-md transition-transform hover:scale-105"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        )}

        {/* Composer */}
        <Composer
          disabled={!isOnline}
          isStreaming={isStreaming}
          useSearch={prefs.useSearch}
          replyTo={replyTo}
          onToggleSearch={() => updatePrefs({ useSearch: !prefs.useSearch })}
          onCancelReply={() => setReplyTo(null)}
          onStop={handleStop}
          onSend={(text, image) => sendMessage(text, image)}
          onQuickReply={(prompt, mood, enableSearch) =>
            sendMessage(prompt, undefined, { mood, useSearch: enableSearch })
          }
          showQuickReplies={!searchOpen}
        />
      </main>

      {/* Right-Side Profile / Info Panel */}
      <ProfileSidebar
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        prefs={prefs}
        messageCount={messages.length}
        onUpdatePrefs={updatePrefs}
        onClearChat={handleClearChat}
        onExportChat={handleExportChat}
      />
    </div>
  );
}
