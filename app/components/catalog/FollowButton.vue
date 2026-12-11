<script setup lang="ts">
/**
 * Follow / unfollow a page, with its follower count. Everyone follows the official page from their
 * first login until they unfollow it. Signed-out visitors are sent to the login.
 */
import { useSocialStore } from "~/composables/stores/useSocialStore";

const props = withDefaults(
	defineProps<{
		pageId: number;
		count: number;
		size?: "sm" | "md";
	}>(),
	{ size: "md" },
);

const route = useRoute();
const toast = useToast();
const social = useSocialStore();
const state = social.data;

const following = computed(() => state.value?.follows.includes(props.pageId) ?? false);
// shared across every place this page shows up, so all show the newest count
const count = computed(() => social.followerCount(props.pageId, props.count));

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
	const result = await social.setFollowing(props.pageId, !following.value, props.count);
	busy.value = false;

	if (!result.success) {
		// an expired session: log in again rather than a confusing error
		if ((result.code as number) === 401) {
			await goToLogin();
			return;
		}
		toast.add({ title: "Could not update the follow", description: result.message, color: "error" });
		return;
	}
	if (result.data.following) {
		toast.add({
			title: "Following",
			description: "New items of this page show up in your feed in the shop.",
			icon: "i-lucide-bell",
			color: "success",
		});
	}
}
</script>

<template>
	<div class="inline-flex items-center gap-2">
		<!-- The label says the state ("Follow" / "Following"); no aria-pressed on top of it. -->
		<UButton
			:size="size"
			:color="following ? 'neutral' : 'primary'"
			:variant="following ? 'soft' : 'solid'"
			:icon="following ? 'i-lucide-user-check' : 'i-lucide-user-plus'"
			:loading="busy"
			@click.prevent.stop="toggle"
		>
			{{ following ? "Following" : "Follow" }}
		</UButton>
		<span class="text-sm tabular-nums text-slate-400">
			{{ formatCount(count) }} {{ count === 1 ? "follower" : "followers" }}
		</span>
	</div>
</template>
