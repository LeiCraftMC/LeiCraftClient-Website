import { useSocialStore } from "~/composables/stores/useSocialStore";

/**
 * Loads the signed-in user's likes and follows once per page load. Only after hydration: if the
 * ids arrived while hydrating, filled hearts would not match the server's markup and stay wrong.
 */
export default defineNuxtPlugin(() => {
	if (!useAppCookies().sessionToken.get().value) return;
	const store = useSocialStore();
	onNuxtReady(() => {
		void store.refreshIfNeeded();
	});
});
