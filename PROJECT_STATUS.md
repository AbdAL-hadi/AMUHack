# QudsPath | Project status

## Project Overview

QudsPath is a bilingual Jerusalem visitor guide for a hackathon. Development belongs in [AMUHack](https://github.com/AbdAL-hadi/AMUHack) only. [Alquds-Hackathon](https://github.com/AbdAL-hadi/Alquds-Hackathon) is a read-only reference.

Baseline on main at [AMUHack a89c908](https://github.com/AbdAL-hadi/AMUHack/tree/a89c908938b3600cb4f2bc76d2b2f2a6397242e9) and [reference cbd14b7](https://github.com/AbdAL-hadi/Alquds-Hackathon/tree/cbd14b72edbf4ca971f86901a8249b3c97b0892f). The comparison uses source code, manifests and Git file hashes. A route or screen alone does not establish end-to-end functionality.

## Current Phase

### Independent synchronization audit - 2026-12-28

Local `feature/ai-voice-guide` points to `8c1723a`, exactly the GitHub `final-integration` commit. Local `main` equals remote `main`. Direct Git fetch failed twice (DNS). Two GitHub API inventories confirmed the same eight heads. Each full SHA matched the existing origin tracking ref, passed git merge-base --is-ancestor against HEAD and was compared by git diff. No fast-forward needed. No merge, commit or push performed.

| Remote branch | SHA | Remote commits missing | Local HEAD ahead | Changed paths to HEAD |
| --- | --- | ---: | ---: | ---: |
| main | d658bd3 | 0 | 3 | 3 |
| Backend | f4b10d8 | 0 | 12 | 47 |
| feature/auth-profile-integration | eb9f777 | 0 | 10 | 40 |
| feature/ai-voice-guide | 6903b06 | 0 | 9 | 24 |
| feature/connected-ai-features | d1cd152 | 0 | 4 | 3 |
| feature/hospitality-fair-price-data | a94c1b6 | 0 | 16 | 158 |
| tourism-dataset | 3d45185 | 0 | 10 | 46 |
| final-integration | 8c1723a | 0 | 0 | 0 |

All five PRs merged into main. Verified each PR head in its merge and each merge in local main. #1 hospitality bf3d4c6, #2 landmarks 16a2c71, #3 auth fdf6f0f, #4 voice a27d4f6, #5 AI d658bd3. None open or closed unmerged. Beyond main are d2abb9a, 497bbca and 8c1723a adding server/src/scripts/liveSmoke.js, server/test/smokeWorkflow.test.js and FINAL_INTEGRATION.md. No local-only commits. All 191 tracked paths present, no unresolved merges or missing tracked videos. Only this tracked status file differs. Untracked review copy matches the 200-row raw dataset after line-ending normalization.

Verified auth.ts, liveGuide.js (Jerusalem pronunciation prompt), guideCall.ts (four-frame interruption), voiceRelay.js, liveAi.ts, api.ts, teamPriceMatching.js, InteractiveMap.tsx and Mongoose wiring. The day/trip planners support remote preview, but saves are local and the separate walking adapter still returns null. No claim of end-to-end live service coverage.

Both manifest/lock pairs match the latest integration. All 13 frontend and 8 server direct dependencies match installed lock versions. Both offline npm ls checks and git fsck passed. Raw and voice datasets each have 200 unique matching IDs, no orphan raw parents, 32 coordinate pairs and zero routing permissions. Hospitality/price files have 10/20/15/30 unique IDs respectively for hotels, restaurants, shops and prices.

Node 24.24.0 passed TypeScript and Vite production build (large bundle warnings). Server tests passed 100/100 serially after a port-conflict test timed out in parallel. MongoDB integration passed 68/68 in isolated temporary databases including auth/authorization/profile 14/14. Re-runs of those 14 and the seven voice tests plus isolated smoke passed. Frontend AI adapters passed 4/4. Provider responses simulated. No paid calls or live microphone tests. Edge exited during Playwright launch before auth and voice browser assertions (Crashpad pipe error). Recheck both in a working desktop browser.

Local server/.env remains ignored, with a nonempty Gemini key. No credentials printed or sent for testing. No team or persistent DB writes requested. The phase15 database directory retained 108 WiredTiger .wt files with the same total size. Read-only connection to loopback port 27175 timed out, so existing account and record counts remain unconfirmed. Recheck local DB connectivity before the next live demo. Earlier notes below describe prior snapshots.

### Team synchronization after Phase 2A

- Fetched all remote branches on 2026-12-27. `origin/main` advanced from `a89c908` to `d658bd3` through PR #5, `feature/connected-ai-features`. The update is now fast-forwarded into the local `feature/ai-voice-guide` branch.
- `feature/connected-ai-features` connected the inherited journey/trip planners and heritage/fair-price scanners to the TypeScript UI. It added `src/lib/liveAi.ts`, conservative team price matching, related API route changes, UI updates, and regression tests. Its merge commit is `d658bd3`.
- `final-integration` was also fast-forwarded locally from `d658bd3` to `8c1723a`. It adds `FINAL_INTEGRATION.md`, `server/src/scripts/liveSmoke.js`, and `server/test/smokeWorkflow.test.js`. The smoke workflow covers catalog, both planners, image upload, and the voice relay.
- The local branch is now at `8c1723a`, nine commits ahead of the remote `origin/feature/ai-voice-guide`. These fetched changes have not been pushed to that feature branch in this synchronization step. The untracked local review folder remains untouched.
- Production build passed after synchronization. Server tests passed `100/100`, including the new smoke workflow. The existing ThreeScene bundle-size warning remains.

[تقرير عمل 27 كانون الأول 2026 بالعربية](docs/QudsPath-2026-12-27.md) يوثّق الحسابات وتشغيل المشروع ومراجعة البيانات والمكالمات واختبارات اللهجة والمقاطعة.

فرع التسليم [feature/ai-voice-guide](https://github.com/AbdAL-hadi/AMUHack/tree/feature/ai-voice-guide) مبني على eb9f777. يشمل ملفات التطبيق والاختبارات ونسخة المعرفة والتوثيق. تبقى نسخة المراجعة الخام وملفات البيئة وبيانات التشغيل محلية. تشير ملاحظات المراحل السابقة إلى حالة Git وقت كل مرحلة.

### تحسين اللهجة المقدسية والمقاطعة بعد 2A

- عُدّلت تعليمات Gemini لإيقاع مقدسي مدني ونطق القاف همزة خفيفة في «القدس». سُمعت تحيتان فعليتان من Puck وKore بالنطق المطلوب في العينتين، مع إبقاء الرسم «القدس» في النص. اللفظ قد يختلف في الإجابات المرتجلة.
- رُفعت حساسية بداية الكلام، وأُضيف كشف محلي لصوت مستمر فوق عتبة متكيّفة لأربعة إطارات متتابعة (نحو 80 مللي ثانية من الإشارة، وليس زمن استجابة مضمونًا). يوقف المتصفح التشغيل ويتجاهل بقية الرد حتى إشارة المقاطعة أو نهاية الدور. الضغط على الكرة أثناء كلام المرشد يوقف الرد محليًا دون إنهاء المكالمة. الاستماع للميكروفون يستمر ما لم يُكتم.
- نجح فحص TypeScript والبناء و7 اختبارات للخادم واختبار Edge بقناة وهمية، بما في ذلك إيقاف الرد محليًا قبل وصول تأكيد Gemini وتجاهل المقاطع المتأخرة واستمرار الإرسال والمقاطعة بالضغط وتطبيع النص المجزأ. في اختبار Gemini حي بمقطع اصطناعي فقط وصلت إشارة المقاطعة بعد 728 مللي ثانية في تجربة واحدة. لم يُستخدم ميكروفون المستخدم. الضوضاء والصدى والكلام الخافت تحتاج تجربة على جهاز المستخدم.
- الملفات المعدلة في هذه الجولة server/src/services/liveGuide.js وsrc/lib/guideCall.ts وsrc/features/VoiceAssistant.tsx وsrc/features/guide.css وtests/voice-browser.mjs وملف الحالة. أُعيد تشغيل الخادم المحلي على 3001 (PID 5956).

### المرحلة 2A — مرشد القدس الصوتي

تم التنفيذ على feature/ai-voice-guide من eb9f777، آخر نسخة للمصادقة عند جلب الفروع. لم يتم دمج طلبات الفريق أو تعديل الداتا الأصلية. تكامل تخطيط الرحلات المؤجل لا يزال خارج النطاق.

- [افتح المرشد مباشرة](http://localhost:5174/?guide=1). لا يطلب الميكروفون عند الفتح. اختر اللغة وصوت Kore الواضح أو Puck الحيوي، ثم الموقع التقريبي اختياريًا، واضغط بدء المكالمة واسمح بالميكروفون. يمكن مقاطعة الرد والكتم وإظهار النص والمصادر. الدردشة خارج المكالمة ما زالت محلية وتجريبية.
- يعمل Vite على localhost:5174 مع وكيل WebSocket، والخادم على 127.0.0.1:3001 (PID 33644 قبل تحديث اللهجة)، وقاعدة المراجعة على 127.0.0.1:27175. لم تُعد تهيئة القاعدة. التشغيل المحلي ضبط CLIENT_ORIGIN على http://localhost:5174، فاستخدم هذا العنوان تحديدًا. عند النشر يلزم أصل موثوق وHTTPS وWSS.
- متطلبات الفريق Node 24 وnpm ci في الجذر وserver، وضبط MONGODB_URI وGEMINI_API_KEY في بيئة الخادم فقط. ملف server/.env غير متتبع. لا تستخدم VITE للمفتاح. الخادم يستخدم @google/genai مع gemini-live-1 وws. تم تأكيد المشروع المجاني من المستخدم ولم يتم تغيير الفوترة. لا تستطيع حدود التطبيق ضمان المجانية إذا تغيّرت خطة المشروع لاحقًا.
- الصوت أحادي PCM16 بمعدل 16 kHz وإطارات 20 ms عبر AudioWorklet، والتشغيل بمعدل 24 kHz. كشف الكلام والمقاطعة من Gemini، مع إلغاء المقاطع المجدولة محليًا وتنظيف الموارد عند الإنهاء أو الإخفاء أو الخروج. استئناف واحد عند انقطاع اتصال المزوّد أثناء جلسة قائمة مع استخدام مقبض الاستئناف عند توفره. فقدان قناة المتصفح يتطلب بدء مكالمة جديدة.
- تذكرة لمرة واحدة لمدة 20 ثانية مرتبطة بالأصل والعميل وملف تعريف ارتباط HttpOnly. حد محلي خمس تذاكر في الدقيقة لكل IP، مكالمتان متزامنتان للخادم كحد أقصى، واحدة لكل هوية أو IP ضيف، 5 دقائق و60 استدعاء أداة للمكالمة. القيود في ذاكرة عملية واحدة. لا تخزين دائم للتسجيلات أو النصوص في التطبيق. Google تعالج الصوت والنص وسياق الرحلة وقد تستعمل محتوى الخطة المجانية لتحسين منتجاتها. لا تنطق معلومات خاصة. الموقع يقرّب محليًا ويستخدم لحساب القرب على الخادم دون إدخاله في سياق النموذج.
- يحتوي server/src/data/voiceLandmarks.json على إسقاط ثنائي اللغة للمعالم الـ200 من ملف الفريق 3d45185 دون إحداثيات ودون اعتماد تشغيلي على مجلد review. لا استيراد لقاعدة البيانات. تُرسل نتائج محدودة فقط. يحتفظ الملف بمعرّفات المعالم وعلاقاتها ومستوى التوثيق والمصادر وحظر التوجيه. يستعمل البحث أيضًا الأماكن المنشورة والمحتوى والمصادر من MongoDB وبيانات الضيافة والمحلات والأسعار الإقليمية. لا تعتبر الأسعار محلية مؤكدة. تستبعد الأدوات الفعاليات التجريبية.
- الأدوات التسع هي searchLandmarks وgetLandmarkDetails وsearchRestaurants وsearchHotels وsearchShops وgetReferencePrices وgetEvents وgetCurrentJourney وgetNearbyPlaces. سياق الرحلة للقراءة فقط، ويقتصر على أسماء أماكن معروفة والميزانية والاهتمامات والمحطة الحالية والمتبقي. البحث القريب ضمن 3 كم تقريبًا من سجلات الأماكن الموثقة في الخادم فقط، بلا ملاحة.

#### نتائج التحقق

- تأكد وجود النموذج والصوتين عبر Google. اختبارات حية محدودة بنصوص عامة فقط، دون تسجيل المستخدم. استقبلنا PCM من كلا الصوتين. استخدم النموذج searchLandmarks لباب العامود. مرّ اختبار كامل عبر Vite والخادم من تحية عربية إلى سؤال بالإنجليزية عن كنيسة القيامة نتج عنه صوت إنجليزي وروابط. في اختبار Edge الحقيقي لصوت Puck مُنع إرسال الصوت واستخدم مصدر صامت. سُمعت تحية مفهومة مع نطق غير متسق للقاف في القدس. لم تُختبر لهجة المستخدم أو الصدى الفعلي أو مقاطعته للمرشد بميكروفون حقيقي.
- نجح TypeScript وبناء الإنتاج. اختبارات الخادم 92/92 (بما فيها 7 جديدة)، واختبارات auth وauthorization وprofile المعزولة 14/14. نجح tests/auth-profile.mjs. اختبرت سيناريوهات الأسئلة الثمانية بين اختبارات البحث والقواعد والاتصال الحي، وليست ثماني محادثات صوتية حية.
- node tests/voice-browser.mjs يتطلب Vite على 5174 وEdge أو BROWSER_CHANNEL=chrome. محاكاة الميكروفون وقناة Gemini مع معالجة إطارات حقيقية واختبار الكتم والمقاطعة والمصادر والتنظيف عند الإنهاء وEscape وpagehide والواجهة العربية والإنجليزية بعرض 390. اختبارات انتهاء المهلة والحصة والاستعادة تستخدم مزوّدًا وهميًا. تحذيرات حجم ThreeScene وMongoose السابقة مستمرة.
- الملفات الرئيسية الجديدة public/guide-input.js وsrc/lib/guideCall.ts وsrc/features/guide.css وخدمات liveGuide وvoiceKnowledge وvoiceRelay وملف المعرفة واختبارات الصوت. عُدّلت VoiceAssistant.tsx وapi وhttp وstate وtypes وإعداد Vite ونقطتا app وindex وحزم الخادم.
- [دليل Google Live](https://ai.google.dev/gemini-api/docs/live) و[SDK](https://ai.google.dev/gemini-api/docs/live-api/get-started-sdk) و[الأدوات](https://ai.google.dev/gemini-api/docs/live-tools) و[التسعير](https://ai.google.dev/gemini-api/docs/pricing#gemini-live-1).

## Phase 1.5 history

Phase 1.5 completed. Phase 2 is postponed. Voice is assessment only. No new feature code, commit, push or merge.

### تقرير التشغيل والمزامنة

- تطابقت شجرة الملفات المجهزة وملفات العمل مع eb9f777104487b034f6a6974fec38ddf00b66680. حُدّث مؤشر الفرع المحلي feature/auth-profile-integration بأمان لمتابعة نظيره على origin. لم يتغير main عند a89c908. طلب المصادقة [#3](https://github.com/AbdAL-hadi/AMUHack/pull/3) وطلب المعالم [#2](https://github.com/AbdAL-hadi/AMUHack/pull/2) مفتوحان. فرعا الخادم والضيافة مدمجان في main.
- [الواجهة](http://localhost:5174/) تعمل عبر Vite وNode 24.24.0. المنفذ 5173 لتطبيق آخر. وكيل /api يتصل بـ [الخادم](http://127.0.0.1:3001/api/health). فحص [الاتصال من الواجهة](http://localhost:5174/api/health) أعاد ready. فتح التطبيق في Firefox. لا حاجة إلى مفاتيح لهذا التشغيل.
- لم يوجد إعداد تطوير لقاعدة الفريق. تعمل MongoDB 8.2.6 محليًا على 127.0.0.1:27175 باسم AMUHack وبملفات على القرص في `.npm-cache/phase15/db` خارج تتبع Git. يبقى المحتوى بعد توقف العمليات ما دام المجلد محفوظًا. لا تشغيل تلقائي بعد إعادة تشغيل الجهاز. لا تنظف هذا المجلد إذا أردت الاحتفاظ بالحسابات. معرّفات عمليات الإطلاق الأولية Mongo 13372 وExpress 21176 وVite 31360.
- أُجري seed.js ثم seedTeamCatalog.js للقاعدة المعزولة فقط. أنشأ seed.js المجتمع قبل الفعاليات، فأعيد تشغيل seedCommunityGuidesData محليًا بعد التحقق من هوية القاعدة وربط الفعاليات الأربع. لا حاجة لإعادة التهيئة عند إعادة التشغيل.
- في Edge بعرض 390 بكسل تحققت من الرئيسية بالعربية والإنجليزية، الاستكشاف والخريطة (34 علامة و9 بلاطات)، فتح المخطط والمساعد، وأقسام الكتالوج الأربعة. نجح تسجيل حساب اختبار محلي والدخول وإعادة التحميل وعرض الملف والخروج. 401 من auth/me متوقع للضيف. ظهر 404 لأيقونة favicon.ico وأُلغي تحميل صورتين من Wikimedia أثناء التنقل. لم يظهر خطأ JavaScript أو فشل آخر في API خلال الفحص. لم يُختبر إنشاء رحلة كاملة أو بث الصوت.

### تدقيق ملف المعالم

نسخة مراجعة غير متتبعة [palestine-tourism-landmarks.json](https://github.com/AbdAL-hadi/AMUHack/blob/3d45185e7408fdcf257b861321896d78a878147e/palestine-tourism-landmarks.json) من 3d45185e7408fdcf257b861321896d78a878147e. تطابقت البصمة 4c206bcfb6aa6642e447063e16ad93b917d17206 مع Git. لا استيراد في أي قاعدة.

- 200 معرّف فريد و200 اسم فريد بكل لغة بعد تطبيع بسيط. لا تكرار حرفي ظاهر، والتكرار الدلالي يحتاج مراجعة. 15 علاقة parentPlaceId سليمة. لا تدمج المصلّى القبلي أو قبة الصخرة مع مجمّع الأقصى.
- 16 محافظة و64 قيمة مدينة أو منطقة غير فارغة. 32 بلا مدينة. القدس 36 منها 34 في المدينة والعيزرية والنبي صموئيل. بقية المحافظات نابلس 22، رام الله والبيرة 18، بيت لحم 17، غزة 16، جنين 15، قلقيلية وسلفيت 13 لكل منهما، أريحا وطولكرم 12 لكل منهما، طوباس 8، الخليل 6، دير البلح 4، شمال غزة وخان يونس 3 لكل منهما ورفح 2.
- 21 فئة تشمل 45 موقعًا أثريًا، 21 كنيسة، 18 مسجدًا، 14 موقعًا طبيعيًا، 13 بلدة تاريخية، 13 موقعًا دينيًا، 11 قصرًا، 9 مبان تاريخية، 8 تحصينات، 7 أحياء تاريخية، 7 متاحف، 6 مشاهد تراثية، 6 مزارات، 5 أديرة، 5 مواقع تراث صناعي، 3 أسواق، 3 مسارات تراثية، نصبين، موقعين ثقافيين، بوابة وحديقة.
- أسماء وأوصاف ثنائية اللغة لكل السجلات. 241 إحالة إلى 157 عنوانًا مختلفًا سليمة الصياغة. من الناشرين Travel Palestine وUNESCO وWikidata وWikimedia Commons وPalestinian Heritage Trail. لم يُتحقق خارجيًا من كل صفحة أو صحة كل ادعاء. 147 سجلًا له إحالة تغطي التاريخ و148 تغطي الوصف. تغطية خاصة بالمعلم في 118، كتالوج فقط في 41، إقليمية أو موضوعية في 24، جرد أضرار في 17. في محافظة القدس 24 خاصة بالموقع و8 كتالوج و4 عامة. تاريخ المراجعة المسجل 2026-12-27.
- 32 زوج إحداثيات فقط، منها 12 نقطة مرجعية رسمية و20 تقريبية، و168 مفقودة. للقدس 7 منها 6 تقريبية وواحدة مرجعية. لا تمثل مداخل مؤكدة. جميع السجلات تحمل routePlanningAllowed=false وliveVisitorInfoVerified=false. لا توجيه ولا تقدير مسافة وصول ولا افتراض فتح أو إغلاق.
- ساعات العمل والرسوم والإتاحة ومدة الزيارة مفقودة بالكامل. الوصول غير مؤكد في 172 سجلًا و28 مخصصة للتوثيق التراثي فقط مع وصول غير مؤكد. حالة 178 غير مؤكدة و22 تحمل وسم ضرر موثّق. سبعة من الـ22 تفتقر إلى وسم documented_damage في نطاق الإحالات، وتحتاج مراجعة قبل نسبة تفاصيل الضرر لمصدر.

### التكامل والتعارضات

- قاعدة المراجعة تضم 34 مكانًا (5 تجريبية و13 من real و2 من home و14 ضيافة)، و63 سجل محتوى و24 مصدرًا ومجتمعًا ومرشدًا و4 فعاليات تجريبية متغيرة التاريخ. وسم verified في 29 مكانًا وصف من البيانات، وليس تحققًا ميدانيًا. الضيافة المقدسية تشمل 8 مطاعم و6 فنادق دون سعر منظّم.
- الكتالوج المستقل في data/ يضم hotels.json (10، بإحداثيات 9)، restaurants.json (20، بإحداثيات 9 وساعات 4)، local_shops.json (15، بإحداثيات واحد وساعات اثنين). عناوينها خارج مدينة القدس. لا نطاقات سعرية رقمية للفنادق والمطاعم. لا تعتبر أسماء الطرق المحتوية على القدس دليلًا على المدينة. fair_prices.json يحوي 30 عرضًا إلكترونيًا منخفض الثقة من منطقتي نابلس والخليل. server/src/data/fairPrices.json يحوي 50 منتجًا و10 نطاقات فئوية بمخطط مختلف. لا تستنتج أسعار سوق القدس أو تطابق المنتجات دون فحص الوزن والوحدة والمصدر والتاريخ.
- لا يتطابق أي id جديد حرفيًا مع slug للأماكن. تطابق الاسم بإحدى اللغتين يقترح مراجعة الروابط التالية، ولا يجيز الدمج التلقائي.

| Dataset ID | Place slug | UI identifier |
| --- | --- | --- |
| damascus-gate | damascus-gate-bab-al-amud | gate |
| dome-of-rock | dome-of-the-rock | dome |
| holy-sepulchre | church-of-the-holy-sepulchre | church |
| via-dolorosa | via-dolorosa-jerusalem | via |
| qattanin-market | souq-al-qattanin-cotton-merchants-market | market |
| cardo | jerusalem-cardo | jerusalem-cardo |
| mount-of-olives | mount-of-olives-viewpoint | lookout (نقطة مشاهدة فقط) |

- راجع أيضًا al-aqsa مع al-aqsa-mosque-al-haram-al-sharif وjerusalem-citadel مع tower-of-david. استبعد demo-damascus-gate من المطابقة. استخدم معرفات الكتالوج مع نوع المجموعة. لا تعتمد على Mongo ObjectId بين قواعد مختلفة.
- نموذج Place يتطلب GeoJSON Point وفئة محددة وvisitMinutes وslug. تتقاطع فئتا market وmuseum فقط حرفيًا مع القائمة المسموحة. واجهة الاكتشاف تستخدم backendId وslug وأسماء مختصرة. الحل المقترح مجموعة معرفية مستقلة مع روابط مراجعة، تحفظ المصادر والقيود والعلاقات والإصدار، ولا تغذي مخطط الرحلات تلقائيًا.
- في public ثماني صور وثلاثة فيديوهات. خمسة سجلات تشير إلى MP3 غير موجودة محليًا. المرجع الأصلي cbd14b7 يتضمن خمسة ملفات صوتية ومكتبة فيديو ونماذج ثلاثية الأبعاد ومعالجة لأخطاء الموقع. لم يُنسخ منه شيء.

### جاهزية المرشد الصوتي

- VoiceAssistant.tsx يتضمن حالات الحوار والكتم والإيقاف وتنظيف الموارد وتسجيل MediaRecorder كل 300 مللي ثانية واتصال WebSocket وتشغيل الصوت. يحجب demo هذا المسار، وapi.voice.connect لا ينشئ جلسة. الردود النصية قواعد محلية. Translation.tsx يستخدم تعرف المتصفح ar-PS وen-US والنطق عند الدعم، والترجمة محدودة بعبارات جاهزة. لم تُختبر جودة اللهجة أو الميكروفون.
- VoiceContext يقبل الموقع ومعرف الرحلة والتوقف والمعلم. يمكن قراءة الخطة المحلية بعد الإذن. لا تفترض أن معرفها موجود بالخادم. لا ترسل الموقع تلقائيًا ولا تحفظ الصوت افتراضيًا.
- خادم التوصيات يستخدم قواعد أو Gemini مع GEMINI_API_KEY. الرؤية تدعم مزودًا متوافقًا مع OpenAI عبر HERITAGE_VISION_ENDPOINT وHERITAGE_VISION_MODEL وHERITAGE_VISION_API_KEY. ORS_API_KEY للمسارات وCloudinary للوسائط اختياريان. لا يوجد مزود صوت حي أو مفتاح صوت مطلوب حاليًا. لا تضع مفاتيح في الواجهة.
- المرحلة المقترحة تبدأ باسترجاع نصي ثنائي اللغة من مصادر مراجعة مع إسناد كل إجابة، ومنع حقائق الزيارة غير المؤكدة وفصل أداة الأسعار والضيافة عن التاريخ. يمكن استخدام فهرس محلي وأسماء بديلة وبحث نصي أولًا ثم تضمينات متعددة اللغات عند الحاجة. لا حاجة لخدمة مدفوعة لهذا الاختبار.
- لاحقًا جلسة خلفية قصيرة العمر مع حدود استخدام وذاكرة للمكالمة فقط، كشف الكلام والصمت وإلغاء الرد والصوت المتبقي عند المقاطعة، معالجة الصدى وترتيب المقاطع وإعادة الاتصال. اختبر اللهجة الفلسطينية والأسماء والمزج اللغوي وزمن الاستجابة. يمكن تجربة نماذج محلية حسب العتاد. خدمات المتصفح قد تتطلب الشبكة. إنشاء الرحلات وتعديلها مؤجلان.

## Phase 1 history

Phase 1 completed locally on `feature/auth-profile-integration`. Read this file before each phase and update afterwards. No commit, push or merge.

### Team changes

Fetched origin. Local main already matched origin/main at a89c908. Backend f4b10d8 and hospitality data [PR #1](https://github.com/AbdAL-hadi/AMUHack/pull/1) were already merged. No open PR appeared. Preserved the catalog, models, guest features and team datasets.

### Phase 1 implementation

- Server cookie sessions replace demo identity and role selection. POST /api/auth/register and /api/auth/login establish the session. POST /api/auth/logout handles 204. GET /api/auth/me restores identity on load, focus and every minute for visible signed-in tabs. A 401 clears stale identity. Outages expose retry. The frontend never persists passwords or tokens.
- GET /api/profile supplies user and journey totals. PATCH /api/profile saves displayName and preferredLanguage. PATCH /api/auth/me exists but duplicates this update. Local bookmarks are labeled. Missing journey totals display a dash.
- Map user to tourist, tour_guide to guide and admin to admin. Guide workspace requires verified status. No privileged fields in registration or edit payloads.
- Added src/lib/auth.ts and tests/auth-profile.mjs. Updated src/lib/{api.ts,http.ts,state.tsx,types.ts}, src/components/AppShell.tsx, src/features/{Guide,Profile}.tsx, package.json, package-lock.json and this file. No server source changes.

### Environment

Use Node 24 or Node 22.12+ within 22.x. Install dependencies separately at root and server. No local .env files were present. Normal operation requires MONGODB_URI in server/.env. The server selects AMUHack. Keep VITE_API_URL=/api and the default Vite proxy http://127.0.0.1:3001 or set QUDSPATH_API_PROXY_TARGET. Configure CORS_ORIGIN or CLIENT_ORIGIN for direct cross-origin clients and AUTH_COOKIE_SECURE for HTTPS. No AI keys required.

## Current Architecture

- AMUHack has separate npm installs and lockfiles at the root and in `server/`. The original uses npm workspaces for `client/` and `server/`, with screen selection largely managed in `client/src/main.jsx` and separate API clients.
- `src/main.tsx` mounts React Router, LanguageProvider, AppStateProvider and AppShell. Screens live in `src/features/`, shared UI and maps in `src/components/`. `src/lib/i18n.tsx` sets document language and direction. Styles are in `src/styles.css`.
- `src/lib/api.ts` composes local services with selected remote reads. `src/lib/http.ts` implements GET, POST and PATCH requests with credentials, timeouts and pagination. `src/lib/discovery.ts` maps server records to UI types. Vite proxies /api to 127.0.0.1 port 3001 by default. An empty VITE_API_URL disables selected remote reads. Public guides and catalog are wired separately.
- `server/src/app.js` mounts Express routers. Routes use services and repositories backed by Mongoose models. `server/src/config.js` requires MONGODB_URI and selects the AMUHack database. Root `data/` contains catalog JSON. Inspect seed scripts before use.
- 88 of the original 96 tracked server files have identical paths and Git blob hashes in AMUHack. Differences include startup, configuration, database selection and app wiring. AMUHack adds catalog API, import and check scripts, and catalog tests. The reference contains a tracked server/.env path. Its contents were neither read nor copied.

## Technology Stack

| Layer | AMUHack | Reference |
| --- | --- | --- |
| Client | React 19, TypeScript 5.9, Vite 7, React Router 7, Lucide, CSS | React 19, JavaScript/JSX, Vite 8, React plugin |
| Maps and 3D | Leaflet 1.9, Three.js 0.181, GLTFLoader | Leaflet, React Leaflet, Three.js 0.184, three-mesh-bvh |
| API and data | Node.js ESM, Express 5, Mongoose 9, MongoDB, Multer, dotenv | Same core stack |
| Tests | node:test, Supertest, mongodb-memory-server, TypeScript checks | Server and client node:test suites, Supertest, mongodb-memory-server |

## Completed Features

Capabilities through Phase 1 are classified below by their actual wiring. Remote means a client request exists. Live service availability remains unverified.

| Area | AMUHack today | Reference and remaining gap |
| --- | --- | --- |
| Explore and maps | Remote place list and details, Leaflet, browser geolocation. Saved places are local. Walking adapter returns null. | Original routes client requests walking geometry. New UI still needs route integration. |
| Personalized journeys and multi-day trips | Local planning and revision in `src/lib/planner.ts`, local persistence and progress. | Original journeyApi and tripApi use server previews, saves and lifecycle actions. Server planners and optional Gemini recommendations exist in AMUHack. |
| Assistant and translation | Rule-based text replies and predefined phrase translations. Voice now uses Gemini Live as described in Phase 2A. | No general live voice/chat service identified in the reference. Planning recommendations have a separate purpose. |
| Landmark recognition and fair prices | Sample responses in localApi. Uploaded photos do not reach the analysis APIs. | Original discoveryApi and fairPriceApi target /discovery/analyze and /vision/fair-price under /api. Corresponding backend routes exist. |
| Authentication and profile | Cookie sessions, profile read and edit and role mapping verified on isolated MongoDB. | Existing backend reused. |
| Digital passport | Derived from locally visited stops and completed journeys. | Original passportApi reads progress, challenges and recalculation from the server. |
| Guide dashboard | Local tour drafts. Public guide directory uses the API. | Original guide route editor supports server save and preview. Server checks verified guide status. |
| Admin dashboard | Demo collection edits in browser storage. | Original has dedicated events and communities management screens and admin API calls. |
| Events, communities and feed | Remote event list/details and community directory by default. Attendance and feed operations are local. | Original eventsApi and feedApi support server attendance and post operations. |
| Tourism catalog | Dedicated catalog screens, read endpoints and team dataset tooling. | Additional catalog implementation in AMUHack. Preserve it. |
| Stories and virtual tour | Local video assets and Three.js viewer. Full scene requires VITE_TOUR_MODEL_URL. | Original includes a video library, navigation and collision modules, and two tracked glTF scene paths. AMUHack has no tracked glTF or GLB scene. |

## Pending Tasks

- Await planning scope for journey integration. Verify deployed cookie and origin settings when available.

## Known Issues

- Local Node 22.11.0 is below the server requirement of >=22.12.0 and <25 and below Vite's minimum on Node 22.
- Node 24 is available separately. The default shell version was unchanged.
- Profile counts use server journeys while the planner still writes locally. Dashboard and feed edits remain local.
- Mongoose warns about the existing new option on profile update.
- Provider configuration for ORS, Gemini, vision and media storage was not verified. No credentials were provisioned.
- Vite warned about ignored React Router use-client directives and the approximately 615 kB minified ThreeScene chunk.

## Technical Decisions

Preserve the new UI, Arabic/English, RTL/LTR, mobile-first layout and modular structure. Use the original as a behavior and API reference. Review contracts before adapting services. Discuss major architectural changes first. Keep secrets outside source control. No commit or push without explicit instruction.

## Testing Results

### Phase 1

- TypeScript no-emit and Vite production build passed. Large ThreeScene chunk warning remains.
- Server unit tests passed 85/85. Auth, authorization and profile integration tests passed 14/14 using MongoMemoryServer. Other integration suites were outside this phase.
- Headless Edge at 390 × 844 passed against the production build and Express with isolated MongoDB. Covered guest discovery, ignored legacy demo session, signup, HttpOnly cookie, refresh, edit persistence, English/LTR and Arabic/RTL, logout, invalid password, duplicate email, login, tourist denials, pending and verified guides, admin navigation, session expiry, blocked guest access and simulated 503 with retry.
- Repeat with `npm run build` then `npm run test:auth-browser` from the root. Requires Edge or BROWSER_CHANNEL=chrome, default /api and both dependency sets. MongoMemoryServer downloads MongoDB on first run. MONGOMS_DOWNLOAD_DIR can point to a writable cache. No team database or deployed environment was used.

### Phase 0 history

- Git integrity check passed. All 98 tracked server JavaScript files passed node --check and all 10 tracked JSON files parsed.
- Installed locked dependencies in both packages with npm ci --ignore-scripts. Initial missing Supertest dependency resolved. No lockfile edits.
- TypeScript no-emit check passed. Vite production build passed with the warnings above.
- Server npm test passed 85 of 85, zero skipped. The 13 integration test files were not run. No database seed or external provider calls were performed.
- No browser, mobile layout, RTL/LTR runtime checks or reference build performed. No end-to-end claims.

## Next Steps

User microphone test for Palestinian Arabic, latency and interruption. Review historical sources before wider deployment. No journey writes in this phase.

### Gemini translation and speech
- /translate now uses server-side Gemini 3.1 Flash-Lite for free-form Arabic/English text and microphone transcription plus translation. Gemini 3.1 Flash TTS Preview reads translations with the guide's shared Kore/Puck choice. Uses GEMINI_API_KEY. Inputs sent to Google on submission. Limits: 4,000 characters, 30 seconds per recording, 20 requests/minute per server.
- TypeScript passed. Edge mobile viewport passed typed Palestinian Arabic to English, simulated mic with a real English Kore recording to Arabic, and Arabic TTS playback flow. Physical microphone, Puck playback and listening quality pending manual verification.

### Render integration
- Integrated Gemini translation, speech playback, product and landmark recognition with the Render voice ticket fixes. Configure GEMINI_API_KEY as a server secret. Explicit AI and vision provider settings take precedence.
- Node 24 passed TypeScript, production build, 113 server tests in sequence and the local Render production smoke test. Hosted credentials and deployment require verification in Render.
