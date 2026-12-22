import { QueryClient } from "@tanstack/react-query";

// Created once at module level, so it is never recreated on a re-render.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
    },
  },
});
