import { createFileRoute } from "@tanstack/react-router";
import { Insights } from "@/components/ove/screens/insights";

export const Route = createFileRoute("/_authenticated/insights")({
  head: () => ({
    meta: [
      { title: "لوحة المؤشرات – OVE" },
      { name: "description", content: "مؤشرات الحضور والتأخير لكل فرع – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Insights,
});
