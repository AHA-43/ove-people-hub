import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({ meta: [{ title: "الجدول – OVE" }, { name: "description", content: "الجدول – نظام OVE" }, { property: "og:title", content: "الجدول – OVE" }, { property: "og:description", content: "الجدول – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الجدول</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
