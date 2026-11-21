import { createFileRoute } from "@tanstack/react-router";
import { Attendance } from "@/components/ove/screens/attendance";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => ({ meta: [{ title: "الحضور – OVE" }, { name: "description", content: "الحضور – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "الحضور – OVE" }, { property: "og:description", content: "الحضور – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Attendance,
});
