/** Invitation message for the employee app, in the employee's language plus Arabic/English. */
export const APP_URL = "https://ove-hr.alhssn1422.workers.dev";

type Lang = "ar" | "en" | "bn" | "ne";

const MSG: Record<Lang, (name: string, email: string) => string> = {
  ar: (n, e) =>
    `مرحباً ${n}\nصار عندك تطبيق OVE للموظفين: جدولك، إجازاتك، حضورك، والإشعارات.\n\n1) افتح الرابط: ${APP_URL}\n2) اضغط «أول مرة؟ أنشئ حسابك»\n3) سجّل بهذا الإيميل: ${e}\n4) أكّد الإيميل من الرسالة اللي توصلك\n\nنصيحة: أضف التطبيق للشاشة الرئيسية عشان يفتح مثل أي تطبيق.`,
  en: (n, e) =>
    `Hi ${n}\nYou now have the OVE employee app: your schedule, leave, attendance and notifications.\n\n1) Open: ${APP_URL}\n2) Tap "First time? Create your account"\n3) Sign up with this email: ${e}\n4) Confirm the email from the message you receive\n\nTip: add it to your home screen so it opens like an app.`,
  bn: (n, e) =>
    `হ্যালো ${n}\nএখন আপনার জন্য OVE কর্মী অ্যাপ: আপনার সময়সূচি, ছুটি, হাজিরা ও নোটিফিকেশন।\n\n১) লিংক খুলুন: ${APP_URL}\n২) ভাষা “বাংলা” বেছে নিন\n৩) “প্রথমবার? অ্যাকাউন্ট তৈরি করুন” চাপুন\n৪) এই ইমেইল দিয়ে নিবন্ধন করুন: ${e}\n৫) যে ইমেইল আসবে সেখান থেকে নিশ্চিত করুন\n\nপরামর্শ: অ্যাপটি হোম স্ক্রিনে যোগ করুন।`,
  ne: (n, e) =>
    `नमस्ते ${n}\nअब तपाईंको लागि OVE कर्मचारी एप: तपाईंको तालिका, बिदा, हाजिरी र सूचनाहरू।\n\n१) लिंक खोल्नुहोस्: ${APP_URL}\n२) भाषा “नेपाली” छान्नुहोस्\n३) “पहिलो पटक? खाता बनाउनुहोस्” थिच्नुहोस्\n४) यो इमेलबाट दर्ता गर्नुहोस्: ${e}\n५) आएको इमेलबाट पुष्टि गर्नुहोस्\n\nसुझाव: एपलाई होम स्क्रिनमा थप्नुहोस्।`,
};

export function langOf(nat: string): Lang {
  if (/بنغ|بنج|bang|beng/i.test(nat || "")) return "bn";
  if (/نيب|nep/i.test(nat || "")) return "ne";
  if (/غير/.test(nat || "")) return "en";
  if (/سعود|saudi/i.test(nat || "")) return "ar";
  return "en";
}

const PHONE: Record<Lang, (name: string, phone: string, code: string) => string> = {
  ar: (n, p, c) =>
    `مرحباً ${n}\nصار عندك تطبيق OVE للموظفين: جدولك، إجازاتك، حضورك، والإشعارات.\n\n1) افتح الرابط: ${APP_URL}\n2) اضغط «أول مرة؟ سجّل برمز الدعوة»\n3) رقم الجوال: ${p}\n4) رمز الدعوة: *${c}*\n5) اختر كلمة مرور (8 أحرف أو أكثر) واضغط «إنشاء الحساب»\n\n(الرمز صالح 7 أيام ولمرة واحدة)`,
  en: (n, p, c) =>
    `Hi ${n}\nYou now have the OVE employee app: your schedule, leave, attendance and notifications.\n\n1) Open: ${APP_URL}\n2) Tap “First time? Sign up with your invite code”\n3) Mobile number: ${p}\n4) Invite code: *${c}*\n5) Choose a password (8+ characters) and tap “Create account”\n\n(The code works once, for 7 days)`,
  bn: (n, p, c) =>
    `হ্যালো ${n}\nএখন আপনার জন্য OVE কর্মী অ্যাপ: সময়সূচি, ছুটি, হাজিরা ও নোটিফিকেশন।\n\n১) লিংক খুলুন: ${APP_URL}\n২) ভাষা “বাংলা” বেছে নিন\n৩) “প্রথমবার? আমন্ত্রণ কোড দিয়ে নিবন্ধন করুন” চাপুন\n৪) মোবাইল নম্বর: ${p}\n৫) আমন্ত্রণ কোড: *${c}*\n৬) পাসওয়ার্ড দিন (৮ অক্ষর বা বেশি) এবং “অ্যাকাউন্ট তৈরি করুন” চাপুন\n\n(কোডটি ৭ দিন, একবার ব্যবহারযোগ্য)`,
  ne: (n, p, c) =>
    `नमस्ते ${n}\nअब तपाईंको लागि OVE कर्मचारी एप: तालिका, बिदा, हाजिरी र सूचनाहरू।\n\n१) लिंक खोल्नुहोस्: ${APP_URL}\n२) भाषा “नेपाली” छान्नुहोस्\n३) “पहिलो पटक? निमन्त्रणा कोडबाट दर्ता गर्नुहोस्” थिच्नुहोस्\n४) मोबाइल नम्बर: ${p}\n५) निमन्त्रणा कोड: *${c}*\n६) पासवर्ड छान्नुहोस् (८ अक्षर वा बढी) र “खाता बनाउनुहोस्” थिच्नुहोस्\n\n(कोड ७ दिन, एक पटक मात्र)`,
};

const SIGNUP: Record<Lang, string> = {
  ar: "شرح التسجيل بالصور",
  en: "Sign-up steps with pictures",
  bn: "ছবিসহ নিবন্ধনের নিয়ম",
  ne: "तस्बिरसहित दर्ता गर्ने तरिका",
};
const GUIDE: Record<Lang, string> = {
  ar: "طريقة إضافة التطبيق للشاشة الرئيسية",
  en: "How to add the app to your Home Screen",
  bn: "অ্যাপটি হোম স্ক্রিনে যোগ করার নিয়ম",
  ne: "एपलाई होम स्क्रिनमा थप्ने तरिका",
};

/** Invite in the employee's language plus Arabic. With a code, the mobile sign-up steps are added (or used alone if there is no email). */
export function inviteText(
  e: { name: string; nat?: string; email?: string; nameEn?: string; phone?: string },
  code?: string,
): string {
  const lang = langOf(e.nat || "");
  // With a code, only the mobile sign-up steps are sent (simpler than email + phone together).
  const one = (l: Lang, name: string) =>
    code && e.phone ? PHONE[l](name, e.phone, code) : e.email ? MSG[l](name, e.email) : "";
  const main = one(lang, lang === "ar" ? e.name : e.nameEn || e.name) + `\n\n${SIGNUP[lang]}: ${APP_URL}/signup/${lang}.pdf\n${GUIDE[lang]}: ${APP_URL}/guide/${lang}.pdf`;
  return lang === "ar" ? main : `${main}\n\n— — —\n\n${one("ar", e.name)}`;
}

/** 6-digit invite code and its hash (only the hash is stored; the code goes to the employee). */
export async function newInviteCode(empId: string) {
  const n = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1000000;
  const code = String(n).padStart(6, "0");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${empId}:${code}`));
  const hash = Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { code, hash };
}

/** wa.me needs international digits only; Saudi local numbers (05…) become 9665…. */
export function waLink(phone: string | undefined, text: string): string {
  let d = (phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("05")) d = "966" + d.slice(1);
  if (d.startsWith("9660")) d = "966" + d.slice(4);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export type InviteResult = "whatsapp" | "copied" | "no-contact" | "failed";

/**
 * Sends one invite: opens WhatsApp (phone) with a fresh sign-up code, or copies the message (email only).
 * Must be called straight from a click: the WhatsApp tab is opened before any await so phones don't block it.
 */
export async function sendInvite(
  e: { id: string; name: string; nat?: string; email?: string; nameEn?: string; phone?: string },
  db: { upsertInvite: (row: Record<string, unknown>) => Promise<{ error: unknown }> },
): Promise<InviteResult> {
  const digits = String(e.phone || "").replace(/\D/g, "");
  const hasPhone = digits.length >= 9;
  if (!e.email && !hasPhone) return "no-contact";
  const win = hasPhone ? window.open("", "_blank") : null;
  let code: string | undefined;
  if (hasPhone) {
    const inv = await newInviteCode(e.id);
    const { error } = await db.upsertInvite({
      emp_id: e.id,
      code_hash: inv.hash,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      used_at: null,
      fails: 0,
    });
    if (error) {
      // Never send a phone invite without its code: the employee could not sign up with it.
      win?.close();
      return "failed";
    }
    code = inv.code;
  }
  const text = inviteText(e, code);
  if (hasPhone) {
    if (win) win.location.href = waLink(e.phone, text);
    else window.open(waLink(e.phone, text), "_blank", "noopener");
    return "whatsapp";
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
