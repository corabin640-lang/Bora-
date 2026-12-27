# Nishi AI — Render Deploy (বাংলা)

## 1) API Key
`config/api-key.js` খুলে `PASTE_GEMINI_API_KEY_HERE`-এর জায়গায় নিজের Gemini API Key বসান। এই ফাইলটি কেবল server.ts থেকে import হয়; frontend bundle-এ import করবেন না। বিকল্পভাবে Render → Service → Environment-এ `GEMINI_API_KEY` যোগ করুন। Environment variable থাকলে সেটিই অগ্রাধিকার পাবে।

**সতর্কতা:** GitHub repository Public হলে `config/api-key.js`-এর Key যে কেউ দেখতে পারবে। Private repository ব্যবহার করুন, অথবা Render Environment variable ব্যবহার করুন। Key কখনো chat বা screenshot-এ পাঠাবেন না।

## 2) Render Web Service
- Root Directory: repository root (যে ফোল্ডারে package.json আছে)
- Runtime: Node 22.16.x (`.node-version` এবং package.json engines সেট করা)
- Build Command: `npm install --include=dev && npm run build`
- Start Command: `npm start`
- Environment: `NODE_ENV=production`

## 3) Deploy
GitHub-এ সব ফাইল commit/push করুন। Render-এ Manual Deploy → Clear build cache & deploy দিন।

## 4) Health check
Deploy হলে `https://YOUR-SERVICE.onrender.com/api/health` খুলুন। JSON-এ `ok: true` থাকলে server চালু আছে। এরপর মূল URL খুলে chat পরীক্ষা করুন।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- এই সংস্করণে chat/preferences browser-এর localStorage-এ থাকে; অন্য ডিভাইসে স্বয়ংক্রিয়ভাবে sync হয় না।
- Public direct-chat URL হলে যে কেউ AI endpoint ব্যবহার করতে পারে; provider quota/usage limit সেট করুন।
- কোনো সফটওয়্যারকে পরীক্ষা ছাড়া bug-free নিশ্চিত করা যায় না। Render-এর actual deployment log-ই চূড়ান্ত যাচাই।
