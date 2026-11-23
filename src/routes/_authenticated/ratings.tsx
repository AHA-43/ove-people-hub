import { createFileRoute } from "@tanstack/react-router";
import { Ratings } from "@/components/ove/screens/ratings";

export const Route = createFileRoute("/_authenticated/ratings")({
  head: () => ({
    meta: [
      { title: "تقييم الأداء – OVE" },
      { name: "description", content: "تقييم أداء الموظفين الشهري – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Ratings,
});
