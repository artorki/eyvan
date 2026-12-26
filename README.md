<div align="center">

<img src="./public/favicon.svg" alt="نشان ایوان" width="88" height="88" />

# ایوان — Eyvan

**تالار مطالعه، جست‌وجو و پژوهش در میراث ۲۸۰ سخنور در ادبیات فارسی**

*یک وب‌اپلیکیشن ویراسته، آفلاین‌محور (Offline-First) و نصب‌پذیر (PWA) با الهام از کاغذ آهارمهره، برای خوانش دقیق، تقطیع عروضی، مشاعره و کاوش در بیش از ۱٫۶ میلیون بیت شعر و نثر فارسی*

<p>
  <a href="https://artorki.github.io/eyvan/"><img src="https://img.shields.io/badge/Live%20Demo-artorki.github.io%2Feyvan-732229?style=flat-square" alt="Live Demo" /></a>
  <img src="https://img.shields.io/badge/Poets-280-2e4e43?style=flat-square" alt="280 Poets" />
  <img src="https://img.shields.io/badge/Poems-142%2C534-2e4e43?style=flat-square" alt="142,534 Poems" />
  <img src="https://img.shields.io/badge/Couplets-1%2C621%2C701-732229?style=flat-square" alt="1,621,701 Couplets" />
  <img src="https://img.shields.io/badge/React-18-1e1b18?style=flat-square&logo=react&logoColor=61dafb" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-1e1b18?style=flat-square&logo=typescript&logoColor=3178c6" alt="TypeScript 5.6" />
  <img src="https://img.shields.io/badge/Vite-5.4-1e1b18?style=flat-square&logo=vite&logoColor=ffd62e" alt="Vite 5.4" />
  <img src="https://img.shields.io/badge/PWA-Offline%20First-2e4e43?style=flat-square" alt="Offline-First PWA" />
</p>

<p>
  <a href="https://artorki.github.io/eyvan/"><strong>مشاهدهٔ نسخهٔ زنده</strong></a> ·
  <a href="#intro">معرفی</a> ·
  <a href="#stats">آمار گنجینه</a> ·
  <a href="#features">امکانات</a> ·
  <a href="#design">هویت بصری</a> ·
  <a href="#architecture">معماری فنی</a> ·
  <a href="#quickstart">راه‌اندازی</a> ·
  <a href="#etl">خط لولهٔ داده</a> ·
  <a href="#deploy">سرور و استقرار</a>
</p>

</div>

---

<div dir="rtl">

<a id="intro"></a>

## معرفی و فلسفهٔ طراحی

**ایوان** برای آن ساخته شده است که مطالعهٔ ادبیات فارسی در وب، آرامش و دقت یک نسخهٔ ویراستهٔ کاغذی را در کنار سرعت و توان یک ابزار پژوهشی مدرن داشته باشد.

- **بدون اتکا به CDN خارجی:** تمامی قلم‌های فارسی (`Vazirmatn` و `Samim`)، شاردهای دادهٔ متنی و تصاویر نسخه‌های خطی به‌صورت محلی میزبانی می‌شوند تا برنامه به‌طور کامل در حالت **PWA آفلاین** کار کند و خروجی تصویر کارت‌ساز HTML5 Canvas بدون خطای CORS تولید شود.
- **آفلاین کامل در امکانات پایه + هوش مصنوعی اختیاری:** مطالعه، جست‌وجوی پیشرفته، جریان «برای شما»، تقطیع عروضی پایه، **لغت‌نامهٔ آفلاین فوری**، تفأل، مشاعره، اطلس موضوعی، کشکول و کارت‌ساز همگی **۱۰۰٪ در مرورگر و بدون سرور** اجرا می‌شوند. در صورت اتصال بک‌اند اختیاری **Google Apps Script (GAS)**، شرح و آرایه‌های عمیق ابیات، معنی و شرح کامل شعر، تعبیر تفصیلی فال حافظ، ویراستاری نگارشی، دستیار شخصی ادب پارسی و بررسی هوشمند مشارکت‌ها نیز فعال می‌شود.
- **حریم خصوصی در سمت کاربر:** کشکول، تاریخچهٔ گفت‌وگوهای دستیار، تنظیمات صفحه‌آرایی، قلم سفارشی و ذائقهٔ مطالعه به‌صورت محلی در `IndexedDB` و `localStorage` مرورگر کاربر نگهداری می‌شوند.

---

<a id="stats"></a>

## گنجینه در یک نگاه

داده‌های استاتیک `./public/data/` از خط لولهٔ بازپردازش و تقطیع عروضی تولید شده‌اند و مستقیماً توسط مرورگر و Web Workerها بارگذاری می‌شوند:

| شاخص گنجینه | مقدار | توضیحات |
| :--- | :---: | :--- |
| **سخنوران** | **۲۸۰** | از سدهٔ چهارم هجری تا شاعران معاصر، شعر نو و سپید |
| **آثار ادبی** | **۱۴۲٬۵۳۴** | غزل (`۷۳٬۲۴۰`) · رباعی (`۲۹٬۳۵۶`) · قطعه (`۱۳٬۹۹۸`) · مثنوی (`۱۰٬۲۴۵`) · قصیده (`۷٬۲۳۶`) · نثر (`۶٬۸۱۲`) · شعر نو (`۱٬۶۴۷`) |
| **ابیات و سطرها** | **۱٬۶۲۱٬۷۰۱** | نمای دوستونی برای شعر کلاسیک و پیوسته برای شعر نو و نثر |
| **برچسب وزن عروضی** | **۱۳۳٬۵۶۱** | شناسایی خودکار بحور کلاسیک با موتور عروضی (`prosody_engine.py`) |
| **تشخیص ردیف** | **۷۲٬۴۲۹** | تفکیک دقیق قافیه و ردیف در ساختار آثار |
| **نسخه‌های خطی** | **۴٬۹۰۲** برگ | پیوندخورده به **۳٬۵۱۲** اثر با بزرگ‌نمایی دقیق و مشخصات کتابخانه |
| **تصنیف‌ها و موسیقی** | **۳٬۸۰۴** اجرا | پیوندخورده به **۱٬۵۲۵** اثر با نام خواننده، آلبوم، سال و پیوند شنیدن |
| **نمایه‌های ساختاریافته** | **۱۰۴** شارد · **۳۲** حرف · **۸** موضوع | ۱۰۴ شارد جست‌وجوی سراسری، نمایهٔ کامل مشاعره (`الف` تا `ی`) و اطلس هشت‌گانهٔ موضوعی |

---

<a id="features"></a>

## امکانات و بخش‌های کلیدی

### پیشخان و راهنمای جامع امکانات (`#/` · `#/guide`)

- **بیت برگزیدهٔ روز:** نمایش روزانهٔ یک بیت تازه در پیشخان همراه با دکمهٔ رفتن مستقیم به مطالعهٔ کامل همان شعر.
- **صفحهٔ معرفی امکانات (`#/guide`):** راهنمای دسته‌بندی‌شدهٔ تمام قابلیت‌های ایوان برای چهار گروه مخاطب: *علاقه‌مندان و عموم*، *شاعران، نویسندگان و ویراستاران*، *دانش‌آموزان، دبیران و پژوهشگران* و *موسیقی‌دوستان، طراحان و مشارکت‌کنندگان*، به‌همراه تب «همهٔ امکانات یک‌جا».

---

### ۱. دفتر سخنوران و مرور کتاب‌به‌کتاب (`#/poets`)

- **فیلتر ۶ دورهٔ ادبی:** مرور ۲۸۰ سخنور در گروه‌های *همه*، *سخنوران شاخص*، *قرن ۴ تا ۶*، *قرن ۷ تا ۹ (عراقی)*، *قرن ۱۰ تا ۱۳ (هندی و بازگشت)* و *قرن ۱۴ (معاصر)*.
- **مرتب‌سازی هوشمند فارسی:** چیدمان الفبایی با `Intl.Collator('fa')` در نمای «همه» و مرتب‌سازی زمانی بر اساس بازهٔ قرن در تب‌های دوره‌ای.
- **جست‌وجوی زنده و مرور ساختاریافته:** فیلتر سریع بر اساس نام، دوره و معرفی کوتاه، صفحهٔ زندگی‌نامه و فهرست کتاب‌ها برای هر سخنور و فیلتر آثار درون هر کتاب.

---

### ۲. تالار مطالعهٔ ویراسته و حاشیه‌نویسی تعاملی (`#/poet/...` · `#/poem/...`)

- **چیدمان متناسب با قالب:** نمایش دوستونی (`1fr 3rem 1fr`) با شماره‌گذاری حاشیه‌ای ابیات (`۱، ۲، ۳...`) و نشانهٔ میانی مصرع‌ها (`❖`) در دسکتاپ، نمای پلکانی در موبایل و نمای پیوسته برای شعر نو و نثر.
- **حالت خلوت (`Z` / `ظ`) و شب‌خوانی:** حذف حواس‌پرتی‌های بصری در حالت خلوت و تغییر آنی میان زمینهٔ «کاغذ آهارمهره» و «شب‌خوانی».
- **تفکیک رنگی قافیه و ردیف:** رنگ‌آمیزی متمایز قافیه (`#2e4e43`) و ردیف (`#732229`) در سراسر غزل یا قصیده برای خوانش و آموزش کلاسی.
- **ویرایش نگارشی نمایشی:** اصلاح رسم‌الخط (`ي/ك`، نیم‌فاصله و علائم) تنها در لایهٔ نمایش، بدون دست‌کاری متن اصلی اثر.
- **پنل حاشیه (Marginalia):**
  - **لغت‌نامهٔ آفلاین فوری:** با کلیک روی هر واژه یا جست‌وجوی مستقیم در کادر بالای پنل حاشیه، معنی لغوی و کاربرد ادبی/عرفانی آن به‌صورت آنی از فرهنگ محلی (`glossary_core.json`) بدون انتظار شبکه نمایش داده می‌شود. برای فهم معنی واژه در بافت بیت نیز می‌توان از بخش «عروض و شرح» همان بیت استفاده کرد.
  - **عروض و شرح هر بیت:** نمایش تقطیع هجایی بصری (`—` / `U`) و افاعیل در حالت آفلاین، و آرایه‌ها و تحلیل عمیق در صورت اتصال GAS.
  - **معنی و شرح کل شعر:** درون‌مایه، چکیدهٔ پیام، شرح ابیات کلیدی، تصاویر ادبی و واژگان مهم اثر (با کش خودکار در سرور).
- **آثار مشابه (`poemSimilarity`):** پیشنهاد خودکار شعرهای هم‌وزن، هم‌قافیه و هم‌مضمون در پایین هر اثر با ذکر دلیل شباهت.
- **کپی بیت، کپی کل شعر و پیوند مستقیم به بیت:** دکمهٔ «کپی بیت» و «کپی کل شعر» (در نوار بالای شعر و پایین صفحه) متن را همراه با هشتگ نام سخنور (`#نام_سخنور`)، عنوان اثر و نشانی `artorki.github.io/eyvan` کپی می‌کنند؛ همچنین پیوندهای مستقیم (`#/poem/{poet}/{id}?b={index}`) هنگام گشوده شدن، صفحه را مستقیم روی همان بیت اسکرول و برجسته می‌سازند.

<details>
<summary>⌨️ میانبرهای صفحه‌کلید در سامانه و تالار مطالعه</summary>

| کلید | عملکرد |
| :--- | :--- |
| `/` یا `Ctrl + K` | گشودن جستجوی سریع سراسری (`Command Palette`) |
| `→` / `←` | رفتن به شعر پیشین / شعر پسین در همان کتاب |
| `Z` یا `ظ` | ورود / خروج از حالت خلوت (`Zen Mode`) |
| `R` یا `ق` | گشودن یک شعر تصادفی از گنجینه |
| `Esc` | بستن پنل‌های باز یا خروج از حالت خلوت |

</details>

---

### ۳. جستجوی سریع و موتور جستجوی عمیق (`#/search`)

- **جستجوی سریع (`CommandPalette`):** جست‌وجوی آنی در میان نام و دورهٔ ۲۸۰ سخنور، عنوان آثار و مطلع شعرها از هر نقطهٔ برنامه.
- **موتور جستجوی پس‌زمینه‌ای (Web Worker):** کاوش روان در ۱٬۶۲۱٬۷۰۱ بیت بدون قفل‌کردن رابط کاربری، با چهار حالت:
  1. هم‌نشینی واژگان در **یک بیت**
  2. هم‌نشینی واژگان در **یک اثر**
  3. **عبارت دقیق** (درون گیومه `"..."`)
  4. جست‌وجوی اختصاصی **قافیه و ردیف**
- **فیلتر ترکیبی و اولویت‌بندی:** محدودسازی هم‌زمان بر اساس سخنور، کتاب، ۷ قالب ادبی، بیش از ۳۰ بحر عروضی کلاسیک و ۸ موضوع؛ همراه با اولویت‌بندی سخنوران شاخص و کش مدیریت‌شده در Workerها.
- **صفحه‌بندی ۱۵ نتیجه‌ای (`SearchPagination`) و کپی مستقیم:** نمایش ۱۵ نتیجه در هر صفحه با بارگذاری تدریجی و دکمه‌های قبل/بعد در هر دو بخش `SearchStudio` و `CommandPalette`، به‌همراه دکمهٔ «کپی بیت / کپی بند» روی هر نتیجه در جست‌وجوی پیشرفته.
- **نرمال‌سازی پیشرفتهٔ فارسی:** پاک‌سازی اعراب، تشدید، تطویل، علائم تکریم (`U+0610–U+0617`) و نشانه‌های ترکیبی (`fastStripSearchMarks`) همراه با یکسان‌سازی `ي/ی`، `ك/ک` و نیم‌فاصله.

---

### ۴. جریان هوشمند «برای شما» و اطلس کشف (`#/for-you` · `#/discover`)

- **جریان «برای شما» (کاملاً آفلاین):** تولید جریان پیوستهٔ ابیات بر پایهٔ رفتار مطالعه در مرورگر (مدت مطالعه، کشکول، کپی، کارت‌سازی و بازخورد «بیشتر از این حال‌وهوا / کمتر نشان بده») با ترکیب **۸۰٪ هم‌راستا با ذائقه + ۲۰٪ کشف سخنوران تازه**، به همراه پنل تنظیم و بازنشانی ذائقهٔ مطالعه.
- **اطلس موضوعی هشت‌گانه:** مرور و مقایسهٔ آثار میان دیوان شاعران در هشت قلمرو **عشق و وصال**، **فراق و حسرت**، **عرفان و سلوک**، **می و ساقی**، **طبیعت و بهار**، **پند و حکمت**، **حماسه و پهلوانی** و **شکایت از روزگار**.
- **بیت اتفاقی:** انتخاب بیت تصادفی از کل گنجینه یا از دیوان یک سخنور دلخواه.

---

### ۵. تالار مشاعره و تفأل به دیوان حافظ (`#/moshaereh` · `#/fal`)

- **تالار مشاعره:** جدول ۳۲ حرفی (`ا` تا `ی`) برای یافتن ابیات بر پایهٔ حرف آغازین، حرف پایانی یا هر دو هم‌زمان (با فیلتر سخنور)، کلید **قاعدهٔ آوایی «ه» غیرملفوظ** (با رعایت استثناهایی مانند *ماه*، *شاه* و *راه*) و حالت **تمرین مشاعره** زنده با پاسخ فوری سامانه.
- **تفأل به دیوان حافظ:** آیین فشردن و نگه‌داشتن **مهر تفأل** (یا گشودن تک‌کلیکی) پس از نیت، نمایش غزل همراه با برجسته‌سازی **شاهد فال**، وزن و موضوع، و بخش «تعبیر و شرح فال».

---

### ۶. دستیار شخصی ادب پارسی (`#/assistant`)

- **گفت‌وگوی چندنوبتی مستند:** بازیابی خودکار شواهد از گنجینه (`assistantCorpusRetrieval`) و ارائهٔ پیوند مستقیم به آثار داخل برنامه.
- **۵ نقش تخصصی و ۳ سطح عمق:** انتخاب نقش از میان *علاقه‌مند مطالعه*، *دانش‌آموز*، *دبیر ادبیات و علوم و فنون*، *پژوهشگر* و *شاعر و ویراستار* در سه سطح *کوتاه و روان*، *متعادل* و *عمیق و پژوهشی* همراه با یادداشت شخصی.
- **پیوست زمینه و ویراستاری:** ارسال مستقیم هر شعر، بیت یا کارت «برای شما» به گفت‌وگو + ابزار **بررسی نگارشی با نگهبان واژه** (اصلاح خودکار `ي/ك`، نیم‌فاصله و علائم پیش از ارسال با محافظت از واژگان اصیل و قابلیت بازگردانی آنی).

---

### ۷. کشکول شخصی، کارت‌ساز تایپوگرافیک و تایپوگرافی (`#/kashkool`)

- **کشکول شخصی (`IndexedDB`):** ذخیرهٔ ابیات برگزیده با یادداشت اختصاصی، برچسب‌گذاری، جست‌وجو و خروجی/ورودی پشتیبان در قالب `JSON`.
- **استودیوی کارت‌ساز PNG (HTML5 Canvas):**
  - تولید تصویر باکیفیت در سه نسبت **استوری ۹:۱۶** (`1080×1920`)، **مربع ۱:۱** (`1080×1080`) و **تصویر زمینه ۱۶:۹** (`1920×1080`).
  - سه رنگ‌آمیزی (کاغذی، سرو، اناری)، مقیاس قلم قابل‌تنظیم و پشتیبانی ویژه از نمایش چهار مصراع رباعی و دوبیتی.
- **سفارشی‌سازی قلم و صفحه‌آرایی:** قلم‌های داخلی `Vazirmatn` و `Samim`، امکان بارگذاری فایل فونت دلخواه (`.ttf`, `.otf`, `.woff`, `.woff2`) یا انتخاب فونت نصب‌شده در سیستم، تنظیم اندازهٔ قلم (`۱۴` تا `۲۶` پیکسل) و فاصلهٔ سطرها (`1.70` تا `2.60`).

---

### ۸. بایگانی نسخ خطی، موسیقی‌ها و مشارکت همگانی (`#/resources`)

- **نمای یکپارچهٔ منابع تکمیلی:** جست‌وجو و فیلتر **۴٬۹۰۲** برگ نسخهٔ خطی (با نمایشگر بزرگ‌نمایی و نام کتابخانه) و **۳٬۸۰۴** تصنیف و آهنگ اجراشده (با نام خواننده، آلبوم، سال و پیوند شنیدن).
- **مشارکت همگانی:** فرم‌های داخلی برای *پیشنهاد افزودن آهنگ*، *ارسال نسخهٔ خطی* و *ثبت اصلاحیه* (در ۵ دستهٔ معنی، عروض، قافیه و ردیف، تصحیح متن و نکتهٔ تحلیلی) با ارزیابی و ثبت در سرور GAS.

---

<a id="design"></a>

## هویت بصری و تجربهٔ لمسی

سیستم طراحی ایوان بر پایهٔ پالت سه‌رنگ ویراسته (`src/styles/tokens.css`) و قلم‌های خودمیزبان (`src/styles/fonts.css`) بنا شده است:

| توکن | حالت روز (کاغذ آهارمهره) | حالت شب‌خوانی (سرو و ابسیدین) | کاربرد |
| :--- | :--- | :--- | :--- |
| `--bg-paper` | `#d9d2c2` | `#141d19` | سطح اصلی کاغذ و پس‌زمینه |
| `--bg-elevated` | `#e6e0d4` | `#1d2923` | کارت‌ها، پنل‌ها و منوها |
| `--ink-primary` | `#1e1b18` | `#d9d2c2` | متن اصلی و ابیات (کنتراست بالا) |
| `--accent-jade` | `#2e4e43` | `#6fa38f` | عناصر ساختاری و برجسته‌سازی **قافیه** |
| `--accent-ruby` | `#732229` | `#d9757d` | تاکید شاعرانه و برجسته‌سازی **ردیف** |

- **بازخورد لمسی هوشمند (`touchFeedback.ts`):** قواعد `:hover` تنها به دستگاه‌های دارای نشانگر دقیق (`@media (hover: hover) and (pointer: fine)`) محدود شده‌اند تا در موبایل و قلم لمسی هایلایت ناخواسته هنگام اسکرول رخ ندهد و بازخورد `data-pressed` فقط با لمس یا نگه‌داشتن هدفمند اعمال شود.

---

<a id="architecture"></a>

## معماری فنی

### پشتهٔ فناوری

| لایه | فناوری‌ها و ابزارها |
| :--- | :--- |
| **رابط کاربری** | `React 18.3` · `TypeScript 5.6` · `Vite 5.4` · `lucide-react` · CSS Tokens اختصاصی |
| **پردازش پس‌زمینه** | `Web Workers` (`searchWorker.ts` و `deepSearchWorker.ts`) با صفحه‌بندی ۱۵ نتیجه‌ای و کش محدود |
| **ذخیره‌سازی محلی** | `IndexedDB` (کشکول و فایل قلم سفارشی) · `localStorage` (ذائقه، تنظیمات مطالعه و تاریخچه) |
| **گرافیک و خروجی** | `HTML5 Canvas` (`shareCardCanvas.ts`) با قلم‌ها و نشان‌وارهٔ داخلی بدون CORS |
| **قابلیت PWA** | `vite-plugin-pwa` + Workbox (`NetworkFirst` برای HTML، `StaleWhileRevalidate` برای متادیتا، `CacheFirst` برای شاردهای دیده‌شده تا ۲٬۵۰۰ ورودی) |
| **مسیریابی و استقرار** | Hash Router (`useHashRouter.ts`) + `base: './'` برای سازگاری کامل با GitHub Pages |
| **خط لولهٔ داده (ETL)** | `Python 3.10+` · `BeautifulSoup4` · `lxml` · پردازش موازی `ProcessPoolExecutor` |
| **سرور هوشمند (اختیاری)** | `Google Apps Script` (`Code.gs`) + `Gemini API` + کش دولایه (`CacheService` + `Google Sheets`) |

### معماری شاردبندی استاتیک (`./public/data/`)

برای آنکه بارگذاری روی میزبانی استاتیک و GitHub Pages سریع و بی‌نیاز از پایگاه‌دادهٔ سمت سرور باشد، کل گنجینه به قطعات JSON کوچک‌تر از **۴۰۰ کیلوبایت** (`MAX_CHUNK_BYTES = 370_000`) تقسیم شده است:

- `manifest.json`: فرادادهٔ ۲۸۰ سخنور، فهرست کتاب‌ها، آمار کلی و نقشهٔ شاردها
- `poets/{slug}/{book}[_partN].json` و `poets/{slug}/bio.json`: متن اشعار (همراه با نرمال‌سازی جست‌وجو، وزن و ردیف) و زندگی‌نامهٔ شاعر
- `search/global_index_part{1..104}.json` و `search/{slug}[_partN].json`: نمایه‌های جست‌وجوی سراسری و تک‌شاعری
- `moshaereh/{letter}.json`: ۳۲ فایل نمایهٔ حرف آغازین و پایانی ابیات برای مشاعره
- `themes.json` و `glossary_core.json`: داده‌های اطلس موضوعی و فرهنگ لغات آفلاین پایه
- `enrichment_registry.json` و `enrichment_poems.json`: فهرست نسخ خطی، آثار موسیقایی و نگاشت ۴٬۴۶۱ اثر غنی‌شده

### ساختار پوشه‌های پروژه

</div>

```text
.
├── .github/workflows/deploy.yml   # پایپ‌لاین ساخت و انتشار خودکار در GitHub Pages
├── gas/
│   ├── Code.gs                    # وب‌اپ Google Apps Script (پروکسی Gemini، کش دولایه و مشارکت)
│   └── SETUP.md                   # راهنمای گام‌به‌گام راه‌اندازی GAS
├── public/
│   ├── data/                      # گنجینهٔ استاتیک شاردبندی‌شده (manifest، poets، search، moshaereh)
│   ├── fonts/                     # قلم‌های خودمیزبان Vazirmatn (100–900) و Samim (400/500/700)
│   ├── manuscripts/               # تصاویر نسخه‌های خطی میزبانی‌شدهٔ محلی
│   └── *.svg / *.png              # آیکون‌ها و دارایی‌های PWA
├── scripts/
│   ├── build_corpus.py            # خط لولهٔ ETL تبدیل EPUB به شاردهای JSON زیر 400KB
│   ├── prosody_engine.py          # موتور عروض الگوریتمی و تشخیص بحور کلاسیک
│   ├── reclassify_themes.py       # دسته‌بندی وزن‌دار هشت‌گانهٔ موضوعی
│   ├── normalize_corpus_typography.py  # نرمال‌سازی رسم‌الخط و نیم‌فاصله با حفظ واژگان
│   ├── enrich_poet_bios.py        # تکمیل و پیرایش زندگی‌نامهٔ ۲۸۰ سخنور
│   └── requirements.txt           # وابستگی‌های پایتون (beautifulsoup4, lxml)
├── src/
│   ├── components/                # نماها و استودیوها (Reader، Search، SearchPagination، Assistant، Moshaereh، Fal، Kashkool، Guide، ...)
│   ├── hooks/                     # مسیریاب Hash و مدیریت تنظیمات مطالعه
│   ├── services/                  # سرویس‌های گنجینه، IndexedDB، دستیار، تحلیل زبانی و مشارکت
│   ├── workers/                   # Web Workerهای جست‌وجوی سریع و جست‌وجوی عمیق
│   ├── utils/                     # عروض سمت کلاینت، کارت‌ساز Canvas، ویراستار، بازخورد لمسی و شباهت‌سنجی
│   ├── styles/                    # توکن‌های طراحی، فونت‌ها و شیوه‌نامه‌های بخش‌ها
│   └── types/                     # تعاریف TypeScript ساختار گنجینه
├── .env.example                   # نمونه متغیر محیطی VITE_GAS_ENDPOINT
├── index.html                     # سند پایه (RTL، متادیتای PWA و پیش‌رنگ کاغذ)
├── package.json                   # اسکریپت‌ها و وابستگی‌های فرانت‌اند
└── vite.config.ts                 # پیکربندی Vite و Workbox PWA
```

<div dir="rtl">

---

<a id="quickstart"></a>

## راه‌اندازی محلی

### پیش‌نیازها

- **Node.js** نسخهٔ `18+` (نسخهٔ `20` پیشنهاد می‌شود)
- **Python** نسخهٔ `3.10+` *(فقط در صورتی که بخواهید گنجینه را از فایل‌های `.epub` بازسازی کنید)*

### ۱. نصب وابستگی‌ها و اجرای محیط توسعه

</div>

```bash
npm install
npm run dev
```

<div dir="rtl">

### ۲. بررسی تایپ‌ها، ساخت نسخهٔ نهایی و پیش‌نمایش

</div>

```bash
npm run typecheck
npm run build
npm run preview
```

<div dir="rtl">

---

<a id="etl"></a>

## خط لولهٔ داده و بازسازی گنجینه

فایل‌های خام `.epub` (سازگار با ساختار گنجور) در پوشهٔ `./raw_epubs/` قرار می‌گیرند (این پوشه در `.gitignore` است تا مخزن سبک بماند و تنها خروجی بهینه‌شدهٔ `./public/data/` منتشر شود).

۱. فایل‌های `.epub` را در `./raw_epubs/` قرار دهید و محیط مجازی پایتون را آماده کنید:

</div>

```bash
python -m venv .venv
# در لینوکس/مک: source .venv/bin/activate
# در ویندوز (PowerShell): .venv\Scripts\Activate.ps1
pip install -r scripts/requirements.txt
```

<div dir="rtl">

۲. خط لولهٔ قطعی ETL و تحلیل عروضی را اجرا کنید:

</div>

```bash
python scripts/build_corpus.py
```

<div dir="rtl">

این اسکریپت فایل‌های `manifest.json`، `poets/...`، `moshaereh/...`، `themes.json` و `search/...` را بازتولید می‌کند (در حالی که `glossary_core.json` حفظ می‌شود). در صورت نیاز می‌توانید اسکریپت‌های تکمیلی را نیز به‌ترتیب اجرا کنید:

- `python scripts/reclassify_themes.py` — بازطبقه‌بندی موضوعی دقیق با وزن‌دهی سه‌سطحی واژگان
- `python scripts/normalize_corpus_typography.py` — یکسان‌سازی رسم‌الخط فارسی و نیم‌فاصله با بررسی خط‌به‌خط حفظ واژگان
- `python scripts/enrich_poet_bios.py` — تولید و تکمیل زندگی‌نامهٔ سخنوران (`poets/{slug}/bio.json`)

---

<a id="deploy"></a>

## سرور هوشمند اختیاری و استقرار

### اتصال بک‌اند Google Apps Script (اختیاری)

برنامه بدون هیچ سروری و کاملاً آفلاین کار می‌کند. برای فعال‌سازی تحلیل عمیق عروض و آرایهٔ ابیات، معنی و شرح کل شعر، تعبیر هوشمند فال حافظ، ویراستاری نگارشی، دستیار شخصی ادب پارسی و ثبت مشارکت‌های عمومی:

1. مراحل گام‌به‌گام [`./gas/SETUP.md`](./gas/SETUP.md) را دنبال کنید و `./gas/Code.gs` را به‌صورت Web App منتشر نمایید.
2. آدرس Web App (`/exec`) را در متغیر `VITE_GAS_ENDPOINT` داخل فایل `.env` (مطابق [`.env.example`](./.env.example)) یا در متغیرهای مخزن گیت‌هاب قرار دهید، یا مستقیماً در ثابت `FIXED_GAS_ENDPOINT` در [`src/services/linguisticService.ts`](./src/services/linguisticService.ts) تنظیم کنید.
3. کلید `GEMINI_API_KEY` تنها در **Script Properties** گوگل اپس‌اسکریپت ذخیره می‌شود و هرگز در کد کلاینت قرار نمی‌گیرد.

ویژگی‌های فنی بک‌اند `gas/Code.gs`:

- **اکشن‌های پشتیبانی‌شده:** `health`، `word_meaning` *(در رابط کاربری پیش‌فرض آفلاین غیرفعال است)*، `couplet_analysis`، `poem_meaning`، `fal_interpretation`، `proofread_orthography`، `assistant_chat`، `get_public_contributions` و `submit_contribution` / `submit_enrichment`.
- **کش دولایه (L1 + L2):** لایهٔ سریع `CacheService.getScriptCache()` (۶ ساعته برای پاسخ‌های زیر ۹۰ کیلوبایت) در کنار ایجاد خودکار جدول‌های `Cache_Glossary`، `Cache_Analyses`، `Cache_Poems`، `Cache_Fal` و `Community_Contributions` در Google Sheets.
- **زنجیرهٔ مدل و تنظیم تفکر (`thinkingLevel`):** پیش‌فرض `gemini-4-hydrogen` با fallback خودکار به `gemini-3.8-flash` (قابل اولویت‌دهی با `GEMINI_MODEL`)، استفاده از `thinkingLevel: LOW` برای خروجی‌های JSON و `MEDIUM` برای گفت‌وگوی دستیار (با retry خودکار بدون `thinkingConfig` در صورت خطای HTTP `400`).
- **محدودیت نرخ و زمان انتظار:** اعمال سقف ۱۵ درخواست در ۱۰ دقیقه برای گفت‌وگوی دستیار (`assistant_chat`) و مهلت انتظار ۴۵ ثانیه‌ای در کلاینت برای تحلیل‌های هوش مصنوعی (`linguisticService.ts`).

### استقرار خودکار در GitHub Pages

1. مخزن را روی شاخهٔ `main` به GitHub ارسال (Push) کنید.
2. در تنظیمات مخزن به **Settings → Pages** بروید و **Source** را روی **GitHub Actions** بگذارید.
3. *(اختیاری)* متغیر `VITE_GAS_ENDPOINT` را در **Settings → Secrets and variables → Actions → Variables** ثبت کنید.
4. با هر Push به `main`، گردش‌کار [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) اجرا شده، `npm run build` را با پیکربندی `base: './'` اجرا می‌کند و پوشهٔ `./dist` را روی GitHub Pages منتشر می‌سازد.

</div>

---

<details>
<summary>🇬🇧 English Technical Overview (Click to expand)</summary>

**Eyvan (ایوان)** — Live at [artorki.github.io/eyvan](https://artorki.github.io/eyvan/) — is an offline-first, zero-CDN Persian poetry reading and research PWA built with **React 18**, **TypeScript**, and **Vite 5**.

- **Corpus Scale:** 280 poets · 142,534 works across 7 literary forms · 1,621,701 couplets · 133,561 meter-tagged poems · 72,429 radif-tagged poems · 104 global search shards · 32 Mosha'ereh letters · 8 themes · 4,902 manuscript leaves (3,512 poems) · 3,804 musical adaptations (1,525 poems) · 4,461 enriched poems.
- **Zero-CDN & Offline PWA:** Self-hosted `Vazirmatn` & `Samim` `.ttf` fonts, local manuscript images, and `< 400 KB` sharded static JSON data under `./public/data/` cached via Workbox (`vite-plugin-pwa`).
- **Studios & Engines:**
  - **Home & Features Guide (`#/` · `#/guide`):** Daily featured couplet and audience-tailored interactive features guide.
  - **Poets Directory (`#/poets`):** 6 literary era filters, Persian alphabetical sorting (`Intl.Collator('fa')`) in All view and century-range chronological sorting inside era tabs, biographies, and book-level filtering.
  - **Critical Edition Reader (`#/poet/...` · `#/poem/...`):** Desktop 3-column layout, Zen mode (`Z`), Qafieh/Radif color highlighter, instant **offline-only word dictionary** lookup (`glossary_core.json`), offline algorithmic scansion (`clientProsody.ts`), display-only orthography cleanup, similar poems recommender, couplet & full-poem copy (`#Poet_Name (Title)` + `artorki.github.io/eyvan`), and deep-link routing (`?b=N`).
  - **Web Worker Search (`#/search`):** Multi-mode search across 1.62M+ couplets with **15-item pagination** (`SearchPagination`) in both `SearchStudio` and `CommandPalette`, direct verse/paragraph copy from hits, enhanced diacritics/honorific-mark stripping (`fastStripSearchMarks`), priority poet ordering, and bounded worker caches.
  - **Discovery, Mosha'ereh & Fal:** Offline "For You" feed (`forYouEngine.ts`), 8-theme Discovery Atlas, 32-letter Mosha'ereh studio with silent-`ه` phonetics, and Fal-e Hafez ritual studio.
  - **Kashkool, Cards & Mobile UX:** Personal Kashkool (`IndexedDB` + JSON backup), HTML5 Canvas PNG Share Card generator (`9:16`, `1:1`, `16:9`), custom font uploader, and intentional touch feedback (`touchFeedback.ts` with hover rules scoped to `@media (hover: hover) and (pointer: fine)`).
  - **Optional Google Apps Script + Gemini Backend (`./gas/Code.gs`):** Two-tier caching (L1 `CacheService` 6h + L2 Google Sheets: `Cache_Glossary`, `Cache_Analyses`, `Cache_Poems`, `Cache_Fal`, `Community_Contributions`), `gemini-4-hydrogen` → `gemini-3.8-flash` fallback with `thinkingLevel` tuning (`LOW`/`MEDIUM`) and HTTP 400 retry without `thinkingConfig`, `proofread_orthography`, community moderation, and a 5-role Personal Literary Assistant (`assistant_chat`, rate-limited 15 req / 10 min).

</details>
