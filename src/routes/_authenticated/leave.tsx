import { createFileRoute } from "@tanstack/react-router";
import { Leave } from "@/components/ove/screens/leave";

export const Route = createFileRoute("/_authenticated/leave")({
  head: () => ({ meta: [{ title: "الإجازات – OVE" }, { name: "description", content: "الإجازات – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "الإجازات – OVE" }, { property: "og:description", content: "الإجازات – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Leave,
});
