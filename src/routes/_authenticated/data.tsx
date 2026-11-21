import { createFileRoute } from "@tanstack/react-router";
import { DataSettings } from "@/components/ove/screens/data";

export const Route = createFileRoute("/_authenticated/data")({
  head: () => ({ meta: [{ title: "البيانات والإعدادات – OVE" }, { name: "description", content: "البيانات والإعدادات – نظام الموارد البشرية في OVE" }, { property: "og:title", content: "البيانات والإعدادات – OVE" }, { property: "og:description", content: "البيانات والإعدادات – نظام الموارد البشرية في OVE" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DataSettings,
});
