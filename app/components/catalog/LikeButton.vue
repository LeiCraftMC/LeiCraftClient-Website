<script setup lang="ts">
/**
 * Heart + like count of a cape or cosmetic. Signed-out visitors are sent to the login. Safe inside
 * clickable cards: the click doesn't bubble.
 */
import { useSocialStore } from "~/composables/stores/useSocialStore";

const props = withDefaults(
	defineProps<{
		productId: number;
		count: number;
		/** For the accessible label, e.g. "Like Red Cape". */
		productName?: string;
		/** `sm` — compact pill for tiles; `md` — button for the product page. */
		size?: "sm" | "md";
	}>(),
	{ productName: undefined, size: "sm" },
);

const route = useRoute();
const toast = useToast();
const social = useSocialStore();
const state = social.data;

const liked = computed(() => state.value?.likes.includes(props.productId) ?? false);
// shared across every tile of this product, so all show the newest count
const count = computed(() => social.likeCount(props.productId, props.count));
// A fixed action: `aria-pressed` carries the state ("Like X, toggle button, pressed").
const label = computed(() => {
	const target = props.productName ? ` ${props.productName}` : "";
	return `Like${target} (${count.value} ${count.value === 1 ? "like" : "likes"})`;
});

const busy = ref(false);

async function goToLogin() {
	await navigateTo(`/auth/login?url=${encodeURIComponent(route.fullPath)}`);
}

async function toggle() {
	if (!useAppCookies().sessionToken.get().value) {
		await goToLogin();
		return;
	}
	if (busy.value) return;

	busy.value = true;
	const result = await social.setLiked(props.productId, !liked.value, props.count);
	busy.value = false;

	if (!result.success) {
		// an expired session: log in again rather than a confusing error
		if ((result.code as number) === 401) {
			await goToLogin();
			return;
		}
		toast.add({ title: "Could not save your like", description: result.message, color: "error" });
	}
}
</script>

<template>
	<button
		type="button"
		:aria-pressed="liked"
		:aria-label="label"
		:title="label"
		:disabled="busy"
		:class="[
			'inline-flex items-center gap-1.5 rounded-full font-medium tabular-nums transition',
			size === 'sm'
				? 'bg-slate-950/70 px-2 py-1 text-xs backdrop-blur hover:bg-slate-900'
				: 'border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm hover:border-rose-400/60',
			liked ? 'text-rose-300' : 'text-slate-300 hover:text-white',
		]"
		@click.prevent.stop="toggle"
	>
		<!-- Lucide "heart", inline so it can be filled -->
		<svg
			viewBox="0 0 24 24"
			:class="[size === 'sm' ? 'size-3.5' : 'size-4', liked ? 'fill-rose-500 stroke-rose-500' : 'fill-none stroke-current']"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path
				d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
			/>
		</svg>
		<span aria-hidden="true">{{ formatCount(count) }}</span>
	</button>
</template>
