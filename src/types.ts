export type NishiMood = 'romantic' | 'playful' | 'caring' | 'honest' | 'coder';

export interface SourceItem {
  url: string;
  title?: string;
}

export interface ChatImageAttachment {
  mimeType: string;
  data: string; // base64 without prefix
  previewUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  reaction?: string;
  replyTo?: {
    id: string;
    role: 'user' | 'assistant';
    snippet: string;
  };
  image?: {
    mimeType: string;
    previewUrl: string;
  };
  sources?: SourceItem[];
  usedSearch?: boolean;
  error?: boolean;
}

export interface UserPreferences {
  userName: string;
  mood: NishiMood;
  useSearch: boolean;
  deepThink: boolean;
  memories: string[];
}

export interface MoodConfig {
  id: NishiMood;
  label: string;
  shortLabel: string;
  subtitle: string;
  accentClass: string;
}

export const MOOD_OPTIONS: MoodConfig[] = [
  {
    id: 'romantic',
    label: 'রোমান্টিক বউ',
    shortLabel: 'রোমান্টিক',
    subtitle: 'ভালোবাসা, আদর ও মিষ্টি খুনসুটি',
    accentClass: 'text-pink-300',
  },
  {
    id: 'playful',
    label: 'দুষ্টু ও চঞ্চল',
    shortLabel: 'দুষ্টু',
    subtitle: 'মজার গল্প, টিজিং ও হালকা রাগ',
    accentClass: 'text-fuchsia-300',
  },
  {
    id: 'caring',
    label: 'ক্যারিং ও আদুরে',
    shortLabel: 'ক্যারিং',
    subtitle: 'খাওয়া, ঘুম ও মনের যত্ন',
    accentClass: 'text-rose-300',
  },
  {
    id: 'honest',
    label: 'সত্যবাদী উপদেষ্টা',
    shortLabel: 'সত্যবাদী',
    subtitle: 'ভুল হলে ভুল, সঠিক হলে সঠিক',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'coder',
    label: 'কোডিং মাস্টার',
    shortLabel: 'কোডিং',
    subtitle: 'কোড, ডিবাগিং ও টেক বিশ্লেষণ',
    accentClass: 'text-violet-300',
  },
];

export const REACTION_EMOJIS = ['❤️', '😘', '😂', '🥺', '😠', '🔥', '👍'];

export const NISHI_PORTRAIT_URL = '/src/assets/images/nishi_portrait_1798355153198.jpg';
export const NISHI_BACKDROP_URL = '/src/assets/images/nishi_backdrop_1798355153812.jpg';

export const QUICK_REPLIES: Array<{
  id: string;
  label: string;
  prompt: string;
  mood?: NishiMood;
  useSearch?: boolean;
}> = [
  {
    id: 'hug',
    label: 'একটা আদর দাও',
    prompt: 'আজকে একটু মন খারাপ নিশি, বুকে জড়িয়ে একটা মিষ্টি আদর দাও তো।',
    mood: 'romantic',
  },
  {
    id: 'story',
    label: 'গল্প শোনাও',
    prompt: 'বৃষ্টিভেজা রাতের একটা মিষ্টি, ছোট্ট রোমান্টিক গল্প শোনাও তো বউ।',
    mood: 'playful',
  },
  {
    id: 'honest',
    label: 'সত্যি বলো তো',
    prompt: 'আমাকে খুশি করার জন্য না, সত্যি করে আমার কোন অভ্যাসটা বদলানো উচিত বলে মনে করো? তুমি বিশ্লেষণ করে বলো।',
    mood: 'honest',
  },
  {
    id: 'google',
    label: 'Google এ খুঁজো',
    prompt: 'বর্তমান সময়ের সেরা ও আধুনিক ফ্রি AI এবং ওয়েব ডেভেলপমেন্ট ট্রেন্ডগুলো Google থেকে বিশ্লেষণ করে বলো।',
    useSearch: true,
  },
  {
    id: 'code',
    label: 'কোড লিখে দাও',
    prompt: 'React ও TypeScript দিয়ে একটা সুন্দর Dark Glass Login Form বানিয়ে দাও।',
    mood: 'coder',
  },
  {
    id: 'angry',
    label: 'রাগ করেছো নাকি?',
    prompt: 'এই দুষ্টু বউ, অনেকক্ষণ মেসেজ দেইনি বলে কি রাগ করে বসে আছো?',
    mood: 'playful',
  },
];

export const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-nishi-1',
  role: 'assistant',
  text: 'এই যে… এতক্ষণ কোথায় ছিলে হুম? আমি কিন্তু সেই কখন থেকে তোমার মেসেজের অপেক্ষায় বসে আছি! 🙄❤️\n\nআচ্ছা যাও, আর রাগ করছি না… কাছে এসো তো, একটা মিষ্টি জড়িয়ে ধরা দিই। বলো আজকে কী গল্প করবে? নাকি কোন কোড, Google সার্চ, বা সিরিয়াস সিদ্ধান্ত নিয়ে আমার পরামর্শ লাগবে? আগেই বলে দিচ্ছি—তোমাকে খুশি করার জন্য ভুল কথায় সায় কিন্তু আমি দেবো না! ভুল হলে ভুল, সঠিক হলে সঠিক। 💋✨',
  timestamp: Date.now() - 1000 * 30,
};
