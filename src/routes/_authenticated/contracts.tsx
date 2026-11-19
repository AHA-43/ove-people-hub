import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/contracts")({
  head: () => ({ meta: [{ title: "العقود – OVE" }, { name: "description", content: "العقود – نظام OVE" }, { property: "og:title", content: "العقود – OVE" }, { property: "og:description", content: "العقود – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>العقود</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
