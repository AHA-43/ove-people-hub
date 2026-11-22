import { createFileRoute } from "@tanstack/react-router";
import { Payroll } from "@/components/ove/screens/payroll";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({
    meta: [
      { title: "الرواتب – OVE" },
      { name: "description", content: "مسيّر الرواتب – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Payroll,
});
