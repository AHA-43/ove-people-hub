import { createFileRoute } from "@tanstack/react-router";
import { AppPunch } from "@/components/ove/screens/app-punch";

export const Route = createFileRoute("/_authenticated/app-punch")({
  head: () => ({ meta: [{ title: "بصمة التطبيق – OVE" }, { name: "description", content: "إعدادات البصمة من تطبيق الموظفين – OVE" }] }),
  component: AppPunch,
});
