import { createFileRoute } from "@tanstack/react-router";
import { Contracts } from "@/components/ove/screens/overview";

export const Route = createFileRoute("/_authenticated/contracts")({
  head: () => ({ meta: [{ title: "العقود – OVE" }, { name: "description", content: "العقود – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "العقود – OVE" }, { property: "og:description", content: "العقود – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Contracts,
});
