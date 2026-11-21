import { createFileRoute } from "@tanstack/react-router";
import { Employees } from "@/components/ove/screens/employees";

export const Route = createFileRoute("/_authenticated/employees")({
  head: () => ({
    meta: [
      { title: "الموظفون – OVE" },
      { name: "description", content: "الموظفون – نظام الموارد البشرية في OVE" },
      { property: "og:title", content: "الموظفون – OVE" },
      { property: "og:description", content: "الموظفون – نظام الموارد البشرية في OVE" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Employees,
});
