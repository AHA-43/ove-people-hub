import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "./ui";

type Ask = { title: string; hint?: string; approve?: boolean; confirm?: string; resolve: (v: string | null) => void };
let push: ((a: Ask) => void) | null = null;

/** Asks the owner for a note when deciding a request (a proper dialog: window.prompt does not work in a home-screen web app).
 *  Resolves to the note ("" if left empty) or null when cancelled. */
export function askNote(opts: { title: string; hint?: string; approve?: boolean; confirm?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    if (!push) return resolve(window.prompt(opts.title) ?? null);
    push({ ...opts, resolve });
  });
}

export function NoteHost() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    push = (a) => { setText(""); setAsk(a); };
    return () => { push = null; };
  }, []);
  const close = (v: string | null) => { ask?.resolve(v); setAsk(null); };
  return (
    <Modal title={ask?.title ?? ""} open={!!ask} onClose={() => close(null)}>
      <div className="space-y-4 text-sm">
        {ask?.hint ? <p className="text-muted-foreground">{ask.hint}</p> : null}
        <textarea
          autoFocus
          rows={3}
          maxLength={300}
          aria-label="الملاحظة"
          className="field w-full"
          placeholder="اكتب ملاحظتك للموظف (اختياري)…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex gap-2">
          <Button className="flex-1" variant={ask?.approve === false ? "destructive" : "default"} onClick={() => close(text.trim())}>
            {ask?.approve === false ? <X /> : <Check />}
            {ask?.confirm ?? (ask?.approve === false ? "تأكيد الرفض" : "تأكيد الموافقة")}
          </Button>
          <Button variant="outline" onClick={() => close(null)}>إلغاء</Button>
        </div>
      </div>
    </Modal>
  );
}
