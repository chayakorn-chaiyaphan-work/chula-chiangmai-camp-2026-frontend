import { queryOptions } from "@tanstack/react-query";
import { endpoints } from "./endpoints";

export const adminGroupsQuery = queryOptions({
  queryKey: ["admin", "groups"],
  queryFn: ({ signal }) => endpoints.admin.groups(signal),
});

export const adminSettingsQuery = queryOptions({
  queryKey: ["admin", "settings"],
  queryFn: ({ signal }) => endpoints.admin.settings(signal),
});

export const adminDashboardQuery = queryOptions({
  queryKey: ["admin", "dashboard"],
  queryFn: ({ signal }) => endpoints.admin.dashboard(signal),
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
});

export const adminScheduleQuery = queryOptions({
  queryKey: ["admin", "schedule"],
  queryFn: ({ signal }) => endpoints.admin.activities(undefined, signal),
});

export const scoreboardQuery = queryOptions({
  refetchInterval: 15000, refetchOnWindowFocus: "always",
  queryKey: ["scoreboard"],
  queryFn: ({ signal }) => endpoints.scoreboard(signal),
});

export const myGroupQuery = queryOptions({
  queryKey: ["group", "me"], refetchInterval: 15000, refetchOnWindowFocus: "always",
  queryFn: ({ signal }) => endpoints.myGroup(signal),
});

export const participantSpecialQuery = queryOptions({
  queryKey: ["special", "participant"],
  queryFn: ({ signal }) => endpoints.specialActivities(signal),
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
});
