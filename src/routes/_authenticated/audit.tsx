import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({ meta: [{ title: "سجل التتبع – OVE" }, { name: "description", content: "سجل التتبع – نظام OVE" }, { property: "og:title", content: "سجل التتبع – OVE" }, { property: "og:description", content: "سجل التتبع – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>سجل التتبع</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
