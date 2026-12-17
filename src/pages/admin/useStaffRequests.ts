import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { StaffRequest } from "../../api/types";

export const requestPath = "/admin/link-requests";
export function useStaffRequests() {
  return useQuery({
    queryKey: [requestPath],
    queryFn: ({ signal }) => api.get<StaffRequest[]>(requestPath, signal),
    refetchInterval: 30000,
  });
}
