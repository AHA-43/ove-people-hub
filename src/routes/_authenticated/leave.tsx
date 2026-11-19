import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/leave")({
  head: () => ({ meta: [{ title: "الإجازات – OVE" }, { name: "description", content: "الإجازات – نظام OVE" }, { property: "og:title", content: "الإجازات – OVE" }, { property: "og:description", content: "الإجازات – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الإجازات</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
