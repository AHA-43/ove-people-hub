import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "الرئيسية – OVE" }, { name: "description", content: "الرئيسية – نظام OVE" }, { property: "og:title", content: "الرئيسية – OVE" }, { property: "og:description", content: "الرئيسية – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الرئيسية</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
