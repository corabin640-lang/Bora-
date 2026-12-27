import { useState } from 'react';
import {
  X,
  Crown,
  Globe,
  Brain,
  Plus,
  Trash2,
  Download,
  Smartphone,
  Check,
  Edit3,
  HeartHandshake,
  Code2,
} from 'lucide-react';
import {
  MOOD_OPTIONS,
  NISHI_BACKDROP_URL,
  type NishiMood,
  type UserPreferences,
} from '../types';
import { PremiumAvatar, VerifiedBadge } from './PremiumAvatar';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ProfileSidebarProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  messageCount: number;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onClearChat: () => void;
  onExportChat: () => void;
}

export function ProfileSidebar({
  open,
  onClose,
  prefs,
  messageCount,
  onUpdatePrefs,
  onClearChat,
  onExportChat,
}: ProfileSidebarProps) {
  const [newMemory, setNewMemory] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(prefs.userName);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleSaveName = () => {
    const cleaned = nameDraft.trim() || 'জান';
    onUpdatePrefs({ userName: cleaned });
    setNameDraft(cleaned);
    setEditingName(false);
  };

  const handleAddMemory = () => {
    const trimmed = newMemory.trim();
    if (!trimmed) return;
    if (prefs.memories.includes(trimmed)) {
      setNewMemory('');
      return;
    }
    onUpdatePrefs({ memories: [trimmed, ...prefs.memories].slice(0, 20) });
    setNewMemory('');
  };

  const handleRemoveMemory = (mem: string) => {
    onUpdatePrefs({ memories: prefs.memories.filter((m) => m !== mem) });
  };

  const handleMoodSelect = (mood: NishiMood) => {
    onUpdatePrefs({ mood });
  };

  const panelContent = (
    <div className="flex h-full flex-col bg-[#0c0816]/95 backdrop-blur-2xl">
      {/* Header bar on mobile / compact close */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 xl:justify-start">
        <span className="font-display text-[13px] font-semibold tracking-wide text-white/80">
          নিশির প্রোফাইল
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="প্রোফাইল বন্ধ করো"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white xl:hidden"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="chat-scroll flex-1 overflow-y-auto">
        {/* Hero Portrait Card with Atmospheric Backdrop */}
        <div className="relative overflow-hidden px-5 pt-6 pb-5 text-center">
          <img
            src={NISHI_BACKDROP_URL}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0c0816]/30 via-[#0c0816]/65 to-[#0c0816]" />

          <div className="relative z-10 flex flex-col items-center">
            <PremiumAvatar size="xl" showRing showBadge showOnline alt="নিশি" />

            <div className="mt-3 flex items-center gap-1.5">
              <h2 className="font-display text-xl font-semibold text-white">নিশি</h2>
              <VerifiedBadge />
            </div>

            <div className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium text-pink-200/90">
              <Crown className="h-3.5 w-3.5 text-pink-400" />
              <span>Premium AI Companion</span>
            </div>

            <p className="mt-2 max-w-[240px] text-[12.5px] leading-relaxed text-white/60">
              দুষ্টু · ক্যারিং · রাগি-মিষ্টি বউ · অভিজ্ঞ কোডিং ও Google বিশ্লেষক
            </p>

            <div className="mt-3 flex items-center gap-3 text-[12px] text-white/45 tabular-nums">
              <span>{messageCount} টি মেসেজ</span>
              <span aria-hidden="true">·</span>
              <span>সর্বদা সক্রিয়</span>
            </div>
          </div>
        </div>

        <div className="space-y-5 px-4 pb-6">
          {/* Nickname */}
          <div className="border-t border-white/[0.06] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-medium text-white/60">
                নিশি তোমাকে কী ডাকবে
              </span>
              {!editingName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(prefs.userName);
                    setEditingName(true);
                  }}
                  className="inline-flex items-center gap-1 text-[12px] text-pink-300 hover:text-pink-200"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>বদলাও</span>
                </button>
              )}
            </div>
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  maxLength={32}
                  placeholder="তোমার নাম বা ডাকনাম"
                  className="min-w-0 flex-1 rounded-xl border border-pink-400/35 bg-white/[0.05] px-3 py-1.5 text-[13.5px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-pink-500/25 text-pink-200 hover:bg-pink-500/35"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <p className="text-[14px] font-medium text-white">{prefs.userName}</p>
            )}
          </div>

          {/* Mood Selector */}
          <div className="border-t border-white/[0.06] pt-4">
            <p className="mb-2.5 text-[12px] font-medium text-white/60">
              নিশির বর্তমান মুড
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {MOOD_OPTIONS.map((option) => {
                const active = prefs.mood === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleMoodSelect(option.id)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-left transition-all ${
                      active
                        ? 'border border-pink-400/40 bg-gradient-to-r from-pink-500/18 to-violet-500/14 text-white shadow-[0_0_20px_-10px_rgba(244,114,182,0.5)]'
                        : 'border border-transparent bg-white/[0.03] text-white/75 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium">{option.label}</p>
                      <p className="truncate text-[11.5px] text-white/45">
                        {option.subtitle}
                      </p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-pink-300" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Capabilities */}
          <div className="space-y-2 border-t border-white/[0.06] pt-4">
            <p className="mb-2 text-[12px] font-medium text-white/60">
              স্মার্ট AI সুবিধা
            </p>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ useSearch: !prefs.useSearch })}
              className="flex w-full items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
            >
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-cyan-300" />
                <div>
                  <p className="text-[13px] font-medium text-white">Google বিশ্লেষণ</p>
                  <p className="text-[11px] text-white/45">লাইভ ওয়েব সার্চ ও সূত্রসহ</p>
                </div>
              </div>
              <SwitchVisual active={prefs.useSearch} accent="cyan" />
            </button>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ deepThink: !prefs.deepThink })}
              className="flex w-full items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
            >
              <div className="flex items-center gap-2.5">
                <Brain className="h-4 w-4 text-violet-300" />
                <div>
                  <p className="text-[13px] font-medium text-white">গভীর বিশ্লেষণ</p>
                  <p className="text-[11px] text-white/45">কোডিং ও জটিল যুক্তির জন্য</p>
                </div>
              </div>
              <SwitchVisual active={prefs.deepThink} accent="violet" />
            </button>

            <div className="flex items-center gap-2 px-1 pt-1 text-[11.5px] text-white/45">
              <HeartHandshake className="h-3.5 w-3.5 text-pink-400/80" />
              <span>অন্ধ সায় নয় — ভুল হলে ভুল, সঠিক হলে সঠিক</span>
            </div>
            <div className="flex items-center gap-2 px-1 text-[11.5px] text-white/45">
              <Code2 className="h-3.5 w-3.5 text-violet-400/80" />
              <span>ছবি দেখে বিশ্লেষণ ও কোডিং মাস্টার সাপোর্ট</span>
            </div>
          </div>

          {/* Saved Memories */}
          <div className="border-t border-white/[0.06] pt-4">
            <p className="mb-2 text-[12px] font-medium text-white/60">
              নিশি যা মনে রাখবে
            </p>
            <div className="mb-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newMemory}
                onChange={(e) => setNewMemory(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddMemory()}
                placeholder="যেমন: আমি কফি ভালোবাসি"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12.5px] text-white placeholder:text-white/30 focus:border-pink-400/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddMemory}
                aria-label="মেমোরি যোগ করো"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-pink-200 transition-colors hover:bg-pink-500/25"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {prefs.memories.length === 0 ? (
              <p className="text-[11.5px] text-white/35">
                এখনো কিছু যোগ করোনি — তোমার পছন্দ বা লক্ষ্য লিখে রাখলে নিশি মনে রাখবে।
              </p>
            ) : (
              <div className="space-y-1.5">
                {prefs.memories.map((mem) => (
                  <div
                    key={mem}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.035] px-2.5 py-1.5 text-[12px] text-white/80"
                  >
                    <span className="truncate">{mem}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMemory(mem)}
                      aria-label="মুছে ফেলো"
                      className="shrink-0 text-white/35 hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PWA / APK Install */}
          {!isInstalled && (isInstallable || isIOS) && (
            <div className="border-t border-white/[0.06] pt-4">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600/90 to-violet-600/90 px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_6px_22px_-8px_rgba(236,72,153,0.6)] transition-all hover:brightness-110"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>অ্যাপ হিসেবে ইনস্টল করো</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2.5 text-[13px] font-medium text-white/90 hover:bg-white/[0.09]"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>হোম স্ক্রিনে যুক্ত করো (iOS)</span>
                </button>
              )}
            </div>
          )}

          {/* Chat Actions */}
          <div className="space-y-2 border-t border-white/[0.06] pt-4">
            <button
              type="button"
              onClick={onExportChat}
              className="flex w-full items-center gap-2.5 rounded-xl bg-white/[0.03] px-3 py-2 text-[13px] text-white/80 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <Download className="h-4 w-4 text-white/55" />
              <span>চ্যাট ব্যাকআপ ডাউনলোড</span>
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearChat();
                    setConfirmClear(false);
                  }}
                  className="flex-1 rounded-xl bg-rose-500/25 px-3 py-2 text-[12.5px] font-medium text-rose-200 hover:bg-rose-500/35"
                >
                  হ্যাঁ, মুছে ফেলো
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-xl bg-white/[0.06] px-3 py-2 text-[12.5px] text-white/70 hover:bg-white/10"
                >
                  না
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center gap-2.5 rounded-xl bg-white/[0.03] px-3 py-2 text-[13px] text-rose-300/85 transition-colors hover:bg-rose-500/12"
              >
                <Trash2 className="h-4 w-4" />
                <span>চ্যাট হিস্ট্রি পরিষ্কার করো</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Credit Footer */}
      <div className="border-t border-white/[0.06] px-4 py-3 text-center">
        <p className="text-[11px] tracking-wide text-white/40">
          Created &amp; Designed by
        </p>
        <p className="mt-0.5 font-display text-[13.5px] font-semibold tracking-wide text-pink-300">
          zarif ayman siam
        </p>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#140f22] p-5 text-white shadow-2xl">
            <h3 className="text-base font-semibold">iPhone / iPad এ ইনস্টল</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              ১. Safari এর নিচে <strong>Share</strong> আইকনে ট্যাপ করো।
              <br />
              ২. একটু নিচে গিয়ে <strong>Add to Home Screen</strong> নির্বাচন করো।
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-xl bg-pink-600/80 py-2 text-sm font-medium text-white hover:bg-pink-600"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop persistent right panel (xl+) */}
      <aside className="hidden h-full w-[320px] shrink-0 border-l border-white/[0.07] xl:block">
        {panelContent}
      </aside>

      {/* Slide-over drawer for mobile / tablet / laptop */}
      {open && (
        <div className="fixed inset-0 z-40 flex justify-end xl:hidden">
          <div
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[88%] max-w-[336px] border-l border-white/10 shadow-2xl">
            {panelContent}
          </aside>
        </div>
      )}
    </>
  );
}

function SwitchVisual({
  active,
  accent,
}: {
  active: boolean;
  accent: 'cyan' | 'violet';
}) {
  return (
    <span
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        active
          ? accent === 'cyan'
            ? 'bg-cyan-500/80'
            : 'bg-violet-500/85'
          : 'bg-white/15'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          active ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </span>
  );
}
