import { createFileRoute } from "@tanstack/react-router";
import { Inbox } from "@/components/ove/screens/inbox";

export const Route = createFileRoute("/_authenticated/inbox")({
  head: () => ({
    meta: [
      { title: "الطلبات – OVE" },
      { name: "description", content: "طلبات الموظفين بانتظار القرار – نظام الموارد البشرية في OVE" },
    ],
  }),
  component: Inbox,
});
