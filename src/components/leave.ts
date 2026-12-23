import type { useRouter } from "expo-router";

/**
 * Close a pushed screen. After a reload of the web app there is no history to go
 * back to and router.back() does nothing, so fall back to the Cook tab.
 */
export function leave(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}
