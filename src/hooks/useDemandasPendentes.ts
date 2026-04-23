import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useDemandasPendentes() {
  return useQuery({
    queryKey: ["demandas-pendentes-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("demandas_sistema")
        .select("*", { count: "exact", head: true })
        .eq("concluida", false);
      return count ?? 0;
    },
  });
}
