/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useState } from "react";
import { FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { needsHC, needsIQ, dstat, g2h } from "@/lib/engine";
import { change } from "@/lib/hr";
import { Modal, Inp, Tag } from "../ui";
import { Table } from "./shared";

type Draft = Record<string, { hcNo: string; hcEnd: string; iqNo: string; iqEnd: string }>;

/** One table to fill every missing / expiring health-certificate and iqama date, instead of opening each employee. */
export function DocsFill() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [draft, setDraft] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const all = s.emps.filter((e: any) => needsHC(e) || needsIQ(e));

  const missingCount = all.filter(
    (e: any) => (needsHC(e) && !e.hcEnd) || (needsIQ(e) && !e.iqEnd),
  ).length;
  const list = onlyMissing
    ? all.filter(
        (e: any) =>
          (needsHC(e) && (!e.hcEnd || dstat(e.hcEnd).d <= 30)) ||
          (needsIQ(e) && (!e.iqEnd || dstat(e.iqEnd).d <= 30)),
      )
    : all;
  const val = (e: any, k: "hcNo" | "hcEnd" | "iqNo" | "iqEnd") => draft[e.id]?.[k] ?? e[k] ?? "";
  const set = (e: any, k: "hcNo" | "hcEnd" | "iqNo" | "iqEnd", v: string) =>
    setDraft((d) => ({
      ...d,
      [e.id]: {
        hcNo: val(e, "hcNo"),
        hcEnd: val(e, "hcEnd"),
        iqNo: val(e, "iqNo"),
        iqEnd: val(e, "iqEnd"),
        ...d[e.id],
        [k]: v,
      },
    }));
  const changed = Object.keys(draft).length;

  async function saveAll() {
    setBusy(true);
    try {
      const ok = await change("تحديث الوثائق", `${changed} موظف`, () => {
        for (const id of Object.keys(draft)) {
          const e = s.emps.find((x: any) => x.id === id);
          if (!e) continue;
          Object.assign(e, draft[id]);
        }
      });
      if (ok) {
        setDraft({});
        setOpen(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FileCheck2 />
        تعبئة الوثائق{missingCount ? ` (${missingCount} ناقص)` : ""}
      </Button>
      <Modal wide title="الشهادات الصحية والإقامات" open={open} onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={onlyMissing}
              onChange={(e) => setOnlyMissing(e.target.checked)}
            />
            اعرض الناقص وما ينتهي خلال 30 يوماً فقط
          </label>
          <Table
            heads={[
              "الموظف",
              "رقم الشهادة الصحية",
              "نهاية الشهادة",
              "رقم الإقامة",
              "نهاية الإقامة",
            ]}
            empty={!list.length}
          >
            {list.map((e: any) => (
              <tr key={e.id} className={draft[e.id] ? "bg-primary/5" : undefined}>
                <td className="whitespace-nowrap">
                  <div className="font-semibold">{e.name}</div>
                  <div className="text-xs text-muted-foreground">{e.branch}</div>
                </td>
                <td>
                  {needsHC(e) ? (
                    <Inp
                      aria-label={`رقم الشهادة الصحية لـ ${e.name}`}
                      value={val(e, "hcNo")}
                      onChange={(x) => set(e, "hcNo", x.target.value)}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="min-w-40">
                  {needsHC(e) ? (
                    <>
                      <Inp
                        aria-label={`نهاية الشهادة الصحية لـ ${e.name}`}
                        type="date"
                        value={val(e, "hcEnd")}
                        onChange={(x) => set(e, "hcEnd", x.target.value)}
                      />
                      {val(e, "hcEnd") ? (
                        <div className="mt-1 text-xs">
                          <Tag c={dstat(val(e, "hcEnd")).c}>{dstat(val(e, "hcEnd")).t}</Tag>{" "}
                          {g2h(val(e, "hcEnd"))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  {needsIQ(e) ? (
                    <Inp
                      aria-label={`رقم الإقامة لـ ${e.name}`}
                      value={val(e, "iqNo")}
                      onChange={(x) => set(e, "iqNo", x.target.value)}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="min-w-40">
                  {needsIQ(e) ? (
                    <>
                      <Inp
                        aria-label={`نهاية الإقامة لـ ${e.name}`}
                        type="date"
                        value={val(e, "iqEnd")}
                        onChange={(x) => set(e, "iqEnd", x.target.value)}
                      />
                      {val(e, "iqEnd") ? (
                        <div className="mt-1 text-xs">
                          <Tag c={dstat(val(e, "iqEnd")).c}>{dstat(val(e, "iqEnd")).t}</Tag>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Button disabled={!changed || busy} onClick={saveAll}>
            {busy ? "جاري الحفظ…" : changed ? `حفظ (${changed})` : "لا توجد تغييرات"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
