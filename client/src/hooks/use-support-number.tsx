import { supportUrl } from '../suporte.js'
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function useSupportNumber() {
  const { data: supportSetting, isLoading } = useQuery({
    queryKey: ["/api/settings/numero_suporte"],
    queryFn: async () => {
      try {
        const response = await apiRequest("GET", "/api/settings/numero_suporte");
        return await response.json();
      } catch (error) {
        return null;
      }
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  return {
    supportNumber: supportSetting?.value || null,
    whatsappUrl: supportUrl(supportSetting?.value),
    isLoading,
  };
}
