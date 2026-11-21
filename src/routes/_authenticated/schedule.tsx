import { createFileRoute } from "@tanstack/react-router";
import { Schedule } from "@/components/ove/screens/schedule";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({
    meta: [
      { title: "الجدول – OVE" },
      { name: "description", content: "الجدول – نظام الموارد البشرية في OVE" },
      { property: "og:title", content: "الجدول – OVE" },
      { property: "og:description", content: "الجدول – نظام الموارد البشرية في OVE" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Schedule,
});
