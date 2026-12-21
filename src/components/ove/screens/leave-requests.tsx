import { useCallback, useEffect, useState } from "react";
import { askNote } from "../note-dialog";
import { Check, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { uid, addD } from "@/lib/engine";
import { change, guardDates, leaveDays } from "@/lib/hr";
import { Card, Tag } from "../ui";
import { Table } from "./shared";
import { MGR_COLS, MgrOpinion, type MgrFields } from "./mgr-opinion";

type Req = {
  id: string;
  emp_id: string;
  type: string;
  from_d: string;
  to_d: string;
  reason: string;
  created_at: string;
} & MgrFields;

type DocRow = {
  emp_id: string;
  path: string;
  file_name: string;
  doc_no: string;
  created_at: string;
};

// leave_requests & emp_documents are created by the employee-app SQL and are not in the generated types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase.from as any)("leave_requests");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const docsTable = () => (supabase.from as any)("emp_documents");

const BUCKET = "emp-docs";

function extractGslCode(text: string): string {
  const m = String(text || "").match(/\b((?:GSL|PSL|SL)\d{5,})\b/i);
  return m?.[1] ? m[1].toUpperCase() : "";
}

function extractAttachedName(reason: string): string {
  const m = String(reason || "").match(/مرفق:\s*(.+)/);
  return m?.[1] ? m[1].trim() : "";
}

async function openAttachment(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) {
    toast.error("تعذّر فتح المرفق");
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

/** Pending leave requests sent from the employee mobile app. */
export function LeaveRequests() {
  const s = useStore();
  const [rows, setRows] = useState<Req[] | null>(null);
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    // Manager opinion columns come from 017; fall back silently if they are not there yet.
    let res = await table()
      .select(`id,emp_id,type,from_d,to_d,reason,created_at,${MGR_COLS}`)
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (res.error)
      res = await table()
        .select("id,emp_id,type,from_d,to_d,reason,created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: true });
    const { data, error } = res;
    if (error) {
      // Table not created yet: hide the panel instead of showing an error.
      setMissing(true);
      return;
    }
    const list = (data || []) as Req[];
    setRows(list);

    // Fetch matching leave attachments uploaded by employees so HR can open them directly from the inbox.
    const empIds = [...new Set(list.map((r) => r.emp_id))];
    if (empIds.length) {
      const dRes = await docsTable()
        .select("emp_id,path,file_name,doc_no,created_at")
        .in("emp_id", empIds)
        .eq("kind", "other")
        .order("created_at", { ascending: false })
        .limit(200);
      if (!dRes.error && dRes.data) setDocs(dRes.data as DocRow[]);
    } else {
      setDocs([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (missing || !rows || !rows.length) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;

  function findDoc(r: Req): DocRow | undefined {
    const fileName = extractAttachedName(r.reason);
    const code = extractGslCode(r.reason);
    const candidates = docs.filter((d) => d.emp_id === r.emp_id);
    if (code) {
      const byCode = candidates.find((d) => String(d.doc_no || "").toUpperCase() === code);
      if (byCode) return byCode;
    }
    const byDateTag = candidates.find((d) => d.doc_no === `إجازة-${r.from_d}`);
    if (byDateTag) return byDateTag;
    if (fileName) {
      const byName = candidates.find((d) => d.file_name === fileName);
      if (byName) return byName;
    }
    return undefined;
  }

  async function decide(r: Req, approve: boolean) {
    const note = await askNote({ title: approve ? "اعتماد طلب الإجازة" : "رفض طلب الإجازة", approve });
    if (note === null) return;
    setBusy(r.id);
    try {
      if (approve) {
        const n = leaveDays(r.from_d, r.to_d);
        const ds = Array.from({ length: Math.max(0, n) }, (_, i) => addD(r.from_d, i));
        if (!guardDates(ds)) return;
        if (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          s.leaves.some((l: any) => l.emp === r.emp_id && l.from <= r.to_d && l.to >= r.from_d)
        ) {
          toast.error("يوجد تداخل مع إجازة مسجلة لهذا الموظف");
          return;
        }
        const doc = findDoc(r);
        const gslCode = extractGslCode(r.reason) || extractGslCode(doc?.doc_no || "");
        const ok = await change(
          "اعتماد طلب إجازة",
          `${nameOf(r.emp_id)} · ${r.from_d} — ${r.to_d}`,
          () => {
            s.leaves.push({
              id: uid(),
              emp: r.emp_id,
              from: r.from_d,
              to: r.to_d,
              type: r.type,
              days: n,
              note: r.reason,
              req: r.id,
              gsl_code: gslCode,
              doc_path: doc?.path || "",
              doc_name: doc?.file_name || extractAttachedName(r.reason),
            });
          },
        );
        if (!ok) return;
      }
      const { error } = await table()
        .update({ status: approve ? "approved" : "rejected", decision_note: note })
        .eq("id", r.id);
      if (error) {
        toast.error("تعذّر تحديث حالة الطلب");
        return;
      }
      toast.success(approve ? "تم اعتماد الطلب وإشعار الموظف" : "تم رفض الطلب وإشعار الموظف");
      await load();
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title={`طلبات إجازة من تطبيق الموظفين · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "النوع", "من", "إلى", "الأيام", "السبب والمرفق", "رأي المدير", ""]}>
        {rows.map((r) => {
          const doc = findDoc(r);
          const code = extractGslCode(r.reason) || extractGslCode(doc?.doc_no || "");
          return (
            <tr key={r.id}>
              <td className="font-semibold">{nameOf(r.emp_id)}</td>
              <td>
                <Tag c="t-o">{r.type}</Tag>
              </td>
              <td>{r.from_d}</td>
              <td>{r.to_d}</td>
              <td>{leaveDays(r.from_d, r.to_d)}</td>
              <td className="max-w-56 whitespace-normal text-sm">
                <div className="space-y-1">
                  {r.reason ? <div className="whitespace-pre-line">{r.reason}</div> : null}
                  {code ? (
                    <span dir="ltr" className="inline-block rounded-full bg-sage/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                      {code}
                    </span>
                  ) : null}
                  {doc ? (
                    <div>
                      <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => openAttachment(doc.path)}>
                        <Paperclip className="size-3.5" />
                        عرض المرفق
                      </Button>
                    </div>
                  ) : null}
                </div>
              </td>
              <td>
                <MgrOpinion r={r} />
              </td>
              <td>
                <div className="flex gap-2">
                  <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                    <Check />
                    موافقة
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === r.id}
                    onClick={() => decide(r, false)}
                  >
                    <X />
                    رفض
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
    </Card>
  );
}
