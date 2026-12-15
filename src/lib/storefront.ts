import { queryOptions } from "@tanstack/react-query";
import { getStorefront } from "./storefront.functions";
export const storefrontQuery = () => queryOptions({ queryKey: ["storefront"], queryFn: () => getStorefront(), staleTime: 3000, refetchInterval: 10000, refetchOnWindowFocus: "always", retry: 1 });
