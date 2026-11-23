import { createFileRoute } from "@tanstack/react-router";
import { Custody } from "@/components/ove/screens/custody";

export const Route = createFileRoute("/_authenticated/custody")({
  head: () => ({
    meta: [
      { title: "العُهد – OVE" },
      { name: "description", content: "عُهد الموظفين – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Custody,
});
