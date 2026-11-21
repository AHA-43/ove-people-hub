import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/ove/screens/overview";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "الرئيسية – OVE" }, { name: "description", content: "الرئيسية – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "الرئيسية – OVE" }, { property: "og:description", content: "الرئيسية – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});
