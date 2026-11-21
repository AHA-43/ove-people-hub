import { createFileRoute } from "@tanstack/react-router";
import { Organization } from "@/components/ove/screens/overview";

export const Route = createFileRoute("/_authenticated/org")({
  head: () => ({ meta: [{ title: "الهيكل التنظيمي – OVE" }, { name: "description", content: "الهيكل التنظيمي – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "الهيكل التنظيمي – OVE" }, { property: "og:description", content: "الهيكل التنظيمي – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Organization,
});
