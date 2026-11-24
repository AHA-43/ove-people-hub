/* eslint-disable @typescript-eslint/no-explicit-any -- employee records are untyped (engine port) */
export type Template = { id: string; label: string; title: string; body: string };

/** Starting texts only. The owner edits them before sending; have a labour-law adviser review the wording. */
export const TEMPLATES: Template[] = [
  {
    id: "confidential",
    label: "تعهد سرية وحفاظ على ممتلكات الشركة",
    title: "تعهد السرية والحفاظ على ممتلكات الشركة",
    body: `أنا الموظف/ة {name}، العامل/ة بوظيفة {position} في {company}، أتعهد بما يلي:
1. المحافظة على سرية أي معلومات تخص العمل أو العملاء أو الوصفات أو الأسعار أو بيانات الموظفين، وعدم إفشائها لأي جهة أثناء عملي أو بعد انتهائه.
2. المحافظة على أغراض الشركة وعُهدتها التي تُسلَّم لي، واستخدامها لأغراض العمل فقط، وإعادتها عند طلبها أو عند انتهاء عملي.
3. الالتزام بمواعيد الدوام والبصمة المعتمدة، وعدم البصم عن غيري أو السماح لغيري بالبصم عني.
4. الالتزام بلائحة العمل والجزاءات المعتمدة في الشركة.
وبناءً عليه أوقّع على هذا التعهد.`,
  },
  {
    id: "policy",
    label: "إقرار استلام لائحة العمل",
    title: "إقرار استلام لائحة العمل والجزاءات",
    body: `أقرّ أنا {name} ({position}) بأنني استلمت لائحة العمل والجزاءات الخاصة بـ {company}، وقرأتها وفهمت ما فيها، وأوافق على الالتزام بها اعتباراً من تاريخ توقيعي.`,
  },
  {
    id: "contract_renew",
    label: "تمديد / تجديد عقد",
    title: "تجديد عقد العمل",
    body: `بين {company} (الطرف الأول) والموظف/ة {name} (الطرف الثاني)، بوظيفة {position}.
اتفق الطرفان على تجديد عقد العمل لمدة جديدة تبدأ من {start} وتنتهي في {end}.
الراتب الأساسي: {salary} ريال شهرياً، إضافةً إلى البدلات المعتمدة.
تبقى باقي شروط العقد السابق سارية ما لم يُنص على خلافها، وتُطبّق أحكام نظام العمل السعودي.
يعتبر توقيع الطرف الثاني الإلكتروني موافقةً على ما سبق.`,
  },
  { id: "free", label: "نص حر", title: "", body: "" },
];

export function fill(body: string, e: any, company: string) {
  const rep: Record<string, string> = {
    name: e?.name || "",
    position: e?.position || "",
    company: company || "OVE",
    salary: e?.salary ? String(e.salary) : "—",
    start: e?.start || "—",
    end: e?.end || "—",
  };
  return body.replace(/\{(\w+)\}/g, (_m, k: string) => rep[k] ?? "");
}
