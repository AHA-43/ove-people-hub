import { createFileRoute } from "@tanstack/react-router";
import { PageTitle, Card, Empty } from "@/components/ove/ui";

export const Route = createFileRoute("/_authenticated/data")({
  head: () => ({ meta: [{ title: "البيانات والإعدادات – OVE" }, { name: "description", content: "البيانات والإعدادات – نظام OVE" }, { property: "og:title", content: "البيانات والإعدادات – OVE" }, { property: "og:description", content: "البيانات والإعدادات – نظام OVE" }] }),
  component: () => (
    <div>
      <PageTitle>البيانات والإعدادات</PageTitle>
      <Card><Empty>هذه الشاشة قيد البناء.</Empty></Card>
    </div>
  ),
});
