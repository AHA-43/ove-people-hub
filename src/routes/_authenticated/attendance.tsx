import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => ({ meta: [{ title: "الحضور – OVE" }, { name: "description", content: "الحضور – نظام OVE" }, { property: "og:title", content: "الحضور – OVE" }, { property: "og:description", content: "الحضور – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الحضور</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
