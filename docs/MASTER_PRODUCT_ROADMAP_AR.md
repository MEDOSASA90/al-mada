# خارطة الطريق الشاملة لمنظومة المدى (Al-Mada Master Roadmap)

**تاريخ التحديث:** 2026-11-26  
**الحالة:** جميع المراحل والبنود الأساسية (1–10) مبنية ومختبرة على بيئة التطوير ومربوطة ببنية Supabase + PWA + Mobile Sync APIs.

---

## أولًا: النواة التأسيسية ومتعددة الكيانات

1. **معمارية تعدد الكيانات (6 كيانات + الطبيب الفردي)** — `0014_multi_entity_ecosystem_and_ads.sql` + `lib/organizations.ts` + `/onboarding`:
   - `clinic` (عيادات ومراكز طبية + طبيب فردي مستقل)، `lab` (`/lab`)، `radiology` (`/radiology`)، `pharmacy` (`/pharmacy`)، `supplies_office` (مكاتب ومحلات المستلزمات الطبية الصغيرة `/supplies`)، و`pharma_company` (شركات الأدوية والتوريد الكبرى `/supplies`).
2. **فصل الشاشات والصلاحيات (Strict RBAC)** — `lib/rbac.ts` + `lib/session.ts` + `lib/supabase/middleware.ts`:
   - توجيه تلقائي وعزل مسارات لكل دور، مع عزل تام للمريض داخل `/portal` فقط.
3. **شبكة الربط B2B والتحويلات والإعلانات** — `lib/ecosystem.ts` + `/network`:
   - سوق توريد B2B، تحويلات عيادة/معمل/أشعة/صيدلية، دليل الأطباء الأفراد بالشهادات والواتساب، العروض، ومنظومة الإعلانات الممولة.

---

## ثانيًا: بنود الخطة الشاملة المنفذة في الكود (الترحيل `0015`)

| # | البند | الحالة في الكود | المسار / الملف |
|---|---|---|---|
| **1** | **الباحث الجغرافي بالمخزون اللحظي (Geo-Stock Finder)** | منفذ ✅ | `lib/geo-finder.ts` + `/api/patient/geo-finder` + `/portal#geo-finder` |
| **2** | **تطبيق الموبايل PWA + المزامنة اللحظية + الساعات الذكية** | منفذ ✅ | `app/manifest.ts` + `/api/patient/sync` + `lib/patient-health-hub.ts` |
| **3** | **التأمين الطبي وإدارة المطالبات (Insurance & Claims)** | منفذ ✅ | `lib/operations-extended.ts` + `/insurance` + `/portal` |
| **4** | **تذكيرات الأدوية وإعادة الصرف التلقائي** | منفذ ✅ | `lib/patient-health-hub.ts` + `/portal#reminders` |
| **5** | **طوارئ SOS ومشاركة كارت السلامة الحيوي** | منفذ ✅ | `lib/patient-health-hub.ts` + `/portal` |
| **6** | **الاستشارات الطبية المرئية عن بُعد (Telemedicine)** | منفذ ✅ | `lib/operations-extended.ts` + `/telemedicine` + `/portal` |
| **7** | **سجلات تطعيمات الأطفال ونموهم (جدول وزارة الصحة)** | منفذ ✅ | `lib/patient-health-hub.ts` + `/portal#vaccinations` |
| **8** | **تنبيهات نواقص الأدوية والصلاحية وصيانة المعدات** | منفذ ✅ | `lib/operations-extended.ts` + `/pharmacy` + `/lab/devices` |
| **9** | **الذكاء الاصطناعي التنبؤي للمخاطر (Predictive Health AI)** | منفذ ✅ | `evaluatePatientRiskTrends` في `lib/patient-health-hub.ts` + `/portal#wearables` |
| **10** | **التقييمات واستطلاعات الرأي ومراقبة الجودة** | منفذ ✅ | `lib/patient-health-hub.ts` + `/portal#reviews` |

---

## ثالثًا: بوابات التفعيل الفعلي قبل الإنتاج الحقيقي

- تطبيق الترحيلات `0001`–`0015` على بيئة Supabase المستهدفة ومراجعة سياسات RLS على بيانات اصطناعية.
- ربط بوابات الدفع المصرية (فوري، إنستاباي، البطاقات) وواتساب الرسمي ومزود مكالمات الفيديو الفعلي خلف محولات البيئة الحية عند الانتقال من وضع المعاينة.
