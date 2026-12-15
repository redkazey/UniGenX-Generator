import { createServerFn } from "@tanstack/react-start";
export const getStorefront = createServerFn({ method: "GET" }).handler(async () => {
  const { getStorefrontData } = await import("@/server/storefront.server");
  return getStorefrontData();
});
