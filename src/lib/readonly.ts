import { supabase } from "@/integrations/supabase/client";

/** "Viewer" accounts (e.g. the executive manager) can see everything but change nothing. The database enforces it;
 *  this only tidies the UI by hiding the controls that would fail. */
export let readOnly = false;

const EDIT_WORDS = /^(\s*(\+|＋)?\s*)(إضافة|اضافة|أضف|اضف|جديد|حذف|احذف|تعديل|عدّل|حفظ|إرسال|ارسال|دعوة|أرسل|اعتماد|اعتمد|قبول|موافقة|وافق|رفض|ارفض|إلغاء الاعتماد|صرف|إغلاق|أغلق|استيراد|استرجاع|رفع|ارفع|نشر|انشر|مسح|إنهاء|انهاء|تفعيل|إيقاف|توقيف|نسخ احتياطي|سجّل|تسجيل|بصمة يدوية|تحويل|استبدال)/;
const KEEP = /(تصدير|طباعة|بحث|تسجيل الخروج|تغيير كلمة المرور|تحديث كلمة المرور|إغلاق نافذة|إلغاء$|رجوع|السابق|التالي)/;

function sweep(root: ParentNode) {
  root.querySelectorAll<HTMLElement>("button, [role=button], a[role=button]").forEach((b) => {
    if (b.dataset["roChecked"]) return;
    b.dataset["roChecked"] = "1";
    if (b.closest("aside, nav, [role=tablist], [data-ro-keep]")) return;
    const label = (b.getAttribute("aria-label") || b.getAttribute("title") || b.textContent || "").trim();
    const hide = (b as HTMLButtonElement).type === "submit" && !b.closest("form[role=search]")
      ? !/تسجيل الدخول/.test(label)
      : EDIT_WORDS.test(label) && !KEEP.test(label);
    if (hide) b.style.display = "none";
  });
}

export async function initReadOnly(): Promise<boolean> {
  try {
    const { data } = await (supabase as any).rpc("is_hr_viewer");
    readOnly = data === true;
  } catch { readOnly = false; }
  if (!readOnly) return false;
  document.documentElement.dataset["ro"] = "1";
  sweep(document);
  new MutationObserver(() => sweep(document)).observe(document.body, { childList: true, subtree: true });
  return true;
}
