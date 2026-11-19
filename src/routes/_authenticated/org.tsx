import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/org")({
  head: () => ({ meta: [{ title: "الهيكل التنظيمي – OVE" }, { name: "description", content: "الهيكل التنظيمي – نظام OVE" }, { property: "og:title", content: "الهيكل التنظيمي – OVE" }, { property: "og:description", content: "الهيكل التنظيمي – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الهيكل التنظيمي</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
