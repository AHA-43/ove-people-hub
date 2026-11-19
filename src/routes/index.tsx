import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "OVE – الموارد البشرية" },
      { name: "description", content: "نظام الموارد البشرية لمقاهي OVE: الموظفون، الجدول، الحضور، والوثائق." },
      { property: "og:title", content: "OVE – الموارد البشرية" },
      { property: "og:description", content: "نظام الموارد البشرية لمقاهي OVE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/dashboard" : "/auth" });
  },
  component: () => null,
});
