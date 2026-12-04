import { createFileRoute } from "@tanstack/react-router";
import { Candidates } from "@/components/ove/screens/candidates";

export const Route = createFileRoute("/_authenticated/candidates")({
  head: () => ({
    meta: [
      { title: "المرشحون – OVE" },
      { name: "description", content: "متابعة المرشحين للوظائف وتقييمهم – OVE" },
    ],
  }),
  component: Candidates,
});
