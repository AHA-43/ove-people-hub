import { createFileRoute } from "@tanstack/react-router";
import { Audit } from "@/components/ove/screens/overview";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({ meta: [{ title: "سجل التتبع – OVE" }, { name: "description", content: "سجل التتبع – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "سجل التتبع – OVE" }, { property: "og:description", content: "سجل التتبع – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Audit,
});
