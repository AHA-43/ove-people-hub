import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/employees")({
  head: () => ({ meta: [{ title: "الموظفون – OVE" }, { name: "description", content: "الموظفون – نظام OVE" }, { property: "og:title", content: "الموظفون – OVE" }, { property: "og:description", content: "الموظفون – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>الموظفون</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
