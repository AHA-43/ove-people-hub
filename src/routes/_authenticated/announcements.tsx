import { createFileRoute } from "@tanstack/react-router";
import { Announcements } from "@/components/ove/screens/announcements";

export const Route = createFileRoute("/_authenticated/announcements")({
  head: () => ({
    meta: [
      { title: "الإعلانات – OVE" },
      { name: "description", content: "إعلانات الموظفين – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Announcements,
});
