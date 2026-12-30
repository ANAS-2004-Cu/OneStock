# دليل المطور

اقرا دا لو نسيت المشروع ورجعتله. الرسمة العامة في [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. الخدمات الخارجية

| الخدمة | بتعمل إيه | لوحة التحكم | الربط متسجل فين |
|---|---|---|---|
| Firebase (`onestock-69dc0`) | تسجيل الدخول + قاعدة البيانات | console.firebase.google.com | `src/services/firebase/config.ts`، `.firebaserc`، `server/wrangler.toml` |
| Cloudflare Workers | السيرفر (`onestock-api`) | dash.cloudflare.com | `src/config.ts` (أو `.env`)، `server/wrangler.toml` |
| Gemini | الشات بوت | aistudio.google.com/apikey | secret على السيرفر + `server/wrangler.toml` (الموديل) |
| ImgBB | استضافة الصور | api.imgbb.com | `src/config.ts` (أو `.env`) |
| Expo / EAS | الموقع الأساسي (onestock-store--anous.expo.app) وبناء الأندرويد | expo.dev | `app.json`، `eas.json`، `.eas/workflows/` |
| Vercel | الموقع البديل (one-stock.vercel.app) | vercel.com | `vercel.json` |
| GitHub | الكود وملفات الـAPK (Releases) | github.com/ANAS-2004-Cu/OneStock | secret `GITHUB_TOKEN` على expo.dev |

## 2. المفاتيح

### مفاتيح التطبيق (`.env` في أول الريبو، انسخ من `.env.example`)
**كلها بتبان لأي حد معاه التطبيق. ممنوع تحط فيها سر.**

| المتغير | معناه | لو فاضي |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | لينك السيرفر | اللي في `src/config.ts` |
| `EXPO_PUBLIC_IMGBB_API_KEY` | مفتاح رفع الصور | اللي في `src/config.ts` |
| `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` | للتجربة المحلية بس | Firebase الحقيقي |

### أسرار السيرفر (مش موجودة في أي ملف)
| السر | معناه | بتحطه إزاي (من فولدر `server`) |
|---|---|---|
| `SERVICE_ACCOUNT` | ملف مفتاح Firebase كامل (JSON) | `type "C:\path\key.json" \| npx.cmd wrangler secret put SERVICE_ACCOUNT` (في CMD) |
| `GEMINI_API_KEY` | مفتاح الشات | `npx.cmd wrangler secret put GEMINI_API_KEY` |

اعرض أسماء الأسرار المتسجلة: `npx.cmd wrangler secret list`

### إعدادات السيرفر العادية (`server/wrangler.toml`)
`FIREBASE_PROJECT_ID`، `GEMINI_MODEL`، `GEMINI_FALLBACK_MODEL`، `GEMINI_THINKING` (سرعة الرد)، `SUPPORT_PHONE`. بعد أي تعديل: `npx.cmd wrangler deploy`.

`apiKey` بتاع Firebase اللي في `config.ts` **مش سر**؛ الحماية من `firestore.rules`.

## 3. عاوز أغير ربط معين؟

### مشروع Firebase تاني
1. اعمل المشروع، وفعّل Authentication (Email/Password) وFirestore.
2. غيّر `firebaseConfig` في `src/services/firebase/config.ts`.
3. غيّر `.firebaserc` و`FIREBASE_PROJECT_ID` في `server/wrangler.toml`.
4. حط `SERVICE_ACCOUNT` بتاع المشروع الجديد، وانشر السيرفر.
5. انشر القواعد والـindexes (شوف [DEPLOYMENT.md](DEPLOYMENT.md)).
6. لنقل البيانات: `scripts/migrate-firestore.js`. الحسابات بتتنقل بـ`firebase auth:export` / `auth:import`.
7. في حسابك الجديد خلي `isAdmin: true` في `Users/{uid}`.

### سيرفر تاني (أو حساب Cloudflare تاني)
`npx.cmd wrangler login` ثم `deploy`، وحط الأسرار، وغيّر `API_URL` في `src/config.ts`.
لو هتنقله لمنصة غير Cloudflare: الدخول من `server/src/index.js` (دالة `fetch` عادية).

### موديل الشات
غيّر `GEMINI_MODEL` في `wrangler.toml`. لتغيير شركة الذكاء الاصطناعي نفسها: دالة `ask` في `server/src/chat.js`.
شخصية الرد والمعلومات الثابتة: `RULES` في نفس الملف.

### استضافة الصور
دالة `uploadImage` في `src/services/images.ts`. **ولازم** تغير الدومين المسموح لسكرين شوت التحويل في
`server/src/orders.js` (بيقبل `i.ibb.co` بس).

### رقم الدعم والإيميل
`src/config.ts`، و`SUPPORT_PHONE` في `server/wrangler.toml`.

### حسابات التحويل والمدن وأسعار الشحن
من لوحة الأدمن (Store)، مش من الكود. وفيها كمان حد الشحن المجاني (Shipping، و0 يعني مقفول).

### المقاسات والألوان وصور المنتج
من صفحة المنتج في الأدمن: اكتب المقاسات والألوان بينهم فاصلة، وضيف الصور من **Add photos**.
المخزون رقم واحد للمنتج كله، مش لكل مقاس لوحده.

## 4. عاوز أضيف حاجة

| عاوز | ابدأ من |
|---|---|
| زرار بيتحرك مع الضغط أو حاجة "تنط" | `PressableScale` و`Pop` في `src/components/ui/motion.tsx` |
| Bottom sheet | `Sheet` من `src/components/ui` (بيتسحب لتحت باللمس) |
| شكل تحميل | `Skeleton` و`SkeletonList` من `src/components/ui` |
| تعديل يظهر فوراً (Optimistic) | غيّر الشاشة الأول، احفظ بعدها، ورجّع القديم لو الحفظ فشل (زي `saveField` في `src/features/shop/cart.ts`). الفلوس والأوردر الجديد يستنوا السيرفر |
| نص جديد يظهر للعميل | اكتبه `t('English text')` وضيف العربي بتاعه في `src/i18n/ar.ts` (لوحة الأدمن إنجليزي بس) |
| بوابة دفع بالكارت | زرار "Bank card" (قريباً) في `src/app/(User)/(Cart)/CheckOut.tsx`، والدفع نفسه لازم يتأكد في `server/src/orders.js` |
| صفحة جديدة | ملف في `src/app/` (اسم الملف هو المسار) |
| زرار أو شكل مشترك | `src/components/ui` والألوان في `src/theme` |
| قراءة من قاعدة البيانات | `src/services/firebase/` (وللأدمن `src/services/admin/`) |
| حاجة فيها فلوس أو صلاحيات | `server/src/`، **مش** التطبيق |
| collection جديدة | ضيف لها قاعدة في `firestore.rules`، وindex لو الـquery محتاج |
| نوع كوبون جديد | `shared/coupons.ts` ثم شاشة `src/app/admin/(tabs)/coupons.tsx` |

## 5. التجربة محلياً (من غير ما تلمس البيانات الحقيقية)

محتاج Java. ثلاث شاشات terminal:

```bash
npx firebase-tools emulators:start --project demo-onestock --only auth,firestore
```

```bash
cd server
npx wrangler dev
```

```bash
npx expo start --web
```

ملف `server/.dev.vars`:
```
FIREBASE_PROJECT_ID=demo-onestock
EMULATOR_HOST=127.0.0.1
```
وملف `.env`:
```
EXPO_PUBLIC_API_URL=http://127.0.0.1:8787
EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1
```
**امسح السطرين دول من `.env` قبل ما تبني أو تنشر.**

## 6. لو حاجة باظت

| العرض | السبب غالباً |
|---|---|
| الأوردر: `Something went wrong` | السيرفر؛ شغّل `npx.cmd wrangler tail` وجرب تاني |
| `We do not deliver to …` | المدينة مالهاش سعر في Store ثم Shipping |
| صفحة أدمن فاضية أو `requires an index` | انشر الـindexes، واستنى دقايق تتبني |
| `Missing or insufficient permissions` | القواعد مش منشورة أو الحساب مش أدمن |
| الشات: `not configured` | `GEMINI_API_KEY` مش متحط |
| الشات: `Could not reach` | اسم الموديل أو المفتاح؛ `wrangler tail` هيطبع السبب |
| أوردرات قديمة مش في الإحصائيات | Dashboard ثم Repair data مرة واحدة |
| Expo: `GitHub repository ... could not be found` | github.com/settings/installations ثم Expo ثم Configure: ادّيله ريبو OneStock، وبعدين Disconnect وConnect في إعدادات GitHub على expo.dev |
