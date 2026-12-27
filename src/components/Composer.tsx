import { useRef, useState, useEffect, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  ImagePlus,
  Mic,
  MicOff,
  Send,
  Square,
  X,
  Globe,
  Heart,
} from 'lucide-react';
import {
  QUICK_REPLIES,
  type ChatImageAttachment,
  type ChatMessage,
  type NishiMood,
} from '../types';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface ComposerProps {
  disabled: boolean;
  isStreaming: boolean;
  useSearch: boolean;
  replyTo: ChatMessage | null;
  onToggleSearch: () => void;
  onCancelReply: () => void;
  onStop: () => void;
  onSend: (text: string, image?: ChatImageAttachment) => void;
  onQuickReply: (prompt: string, mood?: NishiMood, enableSearch?: boolean) => void;
  showQuickReplies: boolean;
}

export function Composer({
  disabled,
  isStreaming,
  useSearch,
  replyTo,
  onToggleSearch,
  onCancelReply,
  onStop,
  onSend,
  onQuickReply,
  showQuickReplies,
}: ComposerProps) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatImageAttachment | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleSubmit = () => {
    if (disabled || isStreaming) return;
    const trimmed = text.trim();
    if (!trimmed && !attachment) {
      // Messenger signature: instant romantic heart when empty!
      onSend('❤️');
      return;
    }
    onSend(trimmed, attachment ?? undefined);
    setText('');
    setAttachment(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setVoiceError('শুধুমাত্র ছবি ফাইল সিলেক্ট করো সোনা।');
      setTimeout(() => setVoiceError(null), 2600);
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setVoiceError('ছবির সাইজ ৬ MB এর মধ্যে রাখো।');
      setTimeout(() => setVoiceError(null), 2600);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) return;
      const base64 = result.slice(commaIdx + 1);
      setAttachment({
        mimeType: file.type,
        data: base64,
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('তোমার ব্রাউজারে ভয়েস টাইপিং সাপোর্ট করছে না।');
      setTimeout(() => setVoiceError(null), 2600);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'bn-BD';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript || '';
      }
      if (transcript.trim()) {
        setText((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError('ভয়েস শুনতে সমস্যা হয়েছে, আবার চেষ্টা করো।');
      setTimeout(() => setVoiceError(null), 2600);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const hasContent = Boolean(text.trim() || attachment);

  return (
    <div className="shrink-0 border-t border-white/[0.06] bg-[#0b0813]/82 px-3 pt-2 pb-2 backdrop-blur-xl sm:px-5">
      <div className="mx-auto w-full max-w-[820px]">
      {/* Fast Reply horizontal strip */}
      {showQuickReplies && (
        <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr.id}
              type="button"
              disabled={disabled || isStreaming}
              onClick={() => onQuickReply(qr.prompt, qr.mood, qr.useSearch)}
              className="whitespace-nowrap shrink-0 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1.5 text-[12px] font-medium text-white/80 transition-all hover:border-pink-400/40 hover:bg-pink-500/12 hover:text-pink-100 active:scale-95 disabled:opacity-40"
            >
              {qr.label}
            </button>
          ))}
        </div>
      )}

      {/* Reply preview */}
      {replyTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-pink-400/20 bg-pink-500/[0.07] px-3 py-1.5 text-[12px]">
          <div className="min-w-0">
            <span className="font-medium text-pink-300">
              {replyTo.role === 'user' ? 'নিজের মেসেজে রিপ্লাই' : 'নিশির মেসেজে রিপ্লাই'}
            </span>
            <p className="truncate text-white/65">{replyTo.text}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="রিপ্লাই বাতিল"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Image attachment preview */}
      {attachment && (
        <div className="mb-2 inline-flex items-start gap-2 rounded-xl border border-white/12 bg-white/[0.04] p-1.5">
          <img
            src={attachment.previewUrl}
            alt="প্রিভিউ"
            className="h-14 w-14 rounded-lg object-cover"
          />
          <button
            type="button"
            onClick={() => setAttachment(null)}
            aria-label="ছবি সরাও"
            className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white/80 hover:bg-rose-500/70 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {voiceError && (
        <p className="mb-1.5 text-center text-[11px] text-rose-300">{voiceError}</p>
      )}

      {/* Messenger Composer Row */}
      <div className="flex items-end gap-1.5 sm:gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          title="ছবি পাঠাও"
          aria-label="ছবি পাঠাও"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-pink-300/85 transition-colors hover:bg-white/[0.08] hover:text-pink-200 disabled:opacity-40"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSearch}
          title={useSearch ? 'Google সার্চ চালু আছে' : 'Google সার্চ চালু করো'}
          aria-label="Google সার্চ টগল"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
            useSearch
              ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/35'
              : 'text-white/50 hover:bg-white/[0.08] hover:text-white/85'
          }`}
        >
          <Globe className="h-5 w-5" />
        </button>

        {/* Pill text box */}
        <div className="composer-shell flex min-h-[42px] flex-1 items-end rounded-[24px] border border-white/[0.1] bg-[#161124]/90 px-3.5 py-1.5 transition-all">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={
              useSearch
                ? 'নিশিকে Google থেকে কিছু খুঁজতে বলো...'
                : 'নিশিকে কিছু লেখো...'
            }
            className="max-h-32 w-full resize-none bg-transparent py-1 text-[15px] leading-snug text-white placeholder:text-white/35 focus:outline-none disabled:opacity-50"
          />

          <button
            type="button"
            onClick={toggleVoice}
            title={listening ? 'ভয়েস বন্ধ করো' : 'ভয়েস মেসেজ টাইপ'}
            aria-label="ভয়েস ইনপুট"
            className={`ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              listening
                ? 'bg-rose-500/30 text-rose-200 ring-1 ring-rose-400/50'
                : 'text-white/45 hover:bg-white/10 hover:text-pink-200'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            title="থামাও"
            aria-label="উত্তর থামাও"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/20 text-rose-200 transition-colors hover:bg-rose-500/30"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled}
            title={hasContent ? 'পাঠাও' : 'ভালোবাসা পাঠাও'}
            aria-label={hasContent ? 'পাঠাও' : 'ভালোবাসা পাঠাও'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 disabled:opacity-40 ${
              hasContent
                ? 'bg-gradient-to-tr from-pink-600 via-fuchsia-500 to-violet-600 text-white shadow-[0_0_20px_-4px_rgba(244,114,182,0.75)] hover:brightness-110'
                : 'text-pink-400 hover:bg-pink-500/15'
            }`}
          >
            {hasContent ? (
              <Send className="h-4.5 w-4.5 translate-x-[1px]" />
            ) : (
              <Heart className="h-5.5 w-5.5 fill-pink-500 text-pink-400" />
            )}
          </button>
        )}
      </div>

      {/* Quiet Footer Credit */}
      <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-white/35">
        <span className="truncate">
          {useSearch ? 'Google Search বিশ্লেষণ চালু' : 'নিশি তোমার কথায় মনোযোগ দিচ্ছে'}
        </span>
        <span className="shrink-0 pl-2 tracking-wide">
          Credit:{' '}
          <span className="font-medium text-pink-300/80">zarif ayman siam</span>
        </span>
      </div>
      </div>
    </div>
  );
}
