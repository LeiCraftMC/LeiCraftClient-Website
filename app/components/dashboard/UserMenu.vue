<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import { useMinecraftAccountsStore } from "~/composables/stores/useMinecraftAccountsStore";
import { useSocialStore } from "~/composables/stores/useSocialStore";
import { useUserInfoStore } from "~/composables/stores/useUserStore";

defineProps<{
	collapsed?: boolean;
}>();

const toast = useToast();

const userInfoStore = useUserInfoStore();
const userInfo = await userInfoStore.use();

const isAdmin = computed(() => userInfo.value?.role === "admin");

const user = computed(() => {
	const name = userInfo.value?.display_name ?? "Unknown User";
	return {
		name,
		avatar: {
			src: userInfo.value?.avatar_url,
			alt: name,
		},
	};
});

async function logout() {
	const result = await useAPI((api) => api.postAuthLogout({}), true);

	// Clear local state regardless of the API result.
	await userInfoStore.clear();
	await useMinecraftAccountsStore().clear();
	await useSocialStore().clear();
	useAppCookies().sessionToken.set(null);

	if (!result.success) {
		toast.add({
			title: "Logged out",
			description: "Your local session was cleared, but the server logout failed.",
			icon: "i-lucide-alert-circle",
			color: "warning",
		});
	} else {
		toast.add({
			title: "Logged out",
			description: "You have been successfully logged out.",
			icon: "i-lucide-check",
			color: "success",
		});
	}

	await navigateTo("/");
}

const items = computed<DropdownMenuItem[][]>(() => [
	[
		{
			type: "label",
			label: user.value.name,
			avatar: user.value.avatar,
		},
	],
	[
		{
			label: "Settings",
			icon: "i-lucide-settings",
			to: "/dashboard/settings",
		},
		...(isAdmin.value
			? [
					{
						label: "Users & roles",
						icon: "i-lucide-users",
						to: "/dashboard/admin/users",
					},
				]
			: []),
	],
	[
		{
			label: "Log out",
			icon: "i-lucide-log-out",
			onSelect: logout,
		},
	],
]);
</script>

<template>
	<UDropdownMenu
		:items="items"
		:content="{ align: 'center', collisionPadding: 12 }"
		:ui="{
			viewport: 'main-bg-color',
			content: collapsed ? 'w-48' : 'w-(--reka-dropdown-menu-trigger-width)',
		}"
	>
		<UButton
			v-bind="{
				...user,
				label: collapsed ? undefined : user.name,
				trailingIcon: collapsed ? undefined : 'i-lucide-chevrons-up-down',
			}"
			color="neutral"
			variant="ghost"
			block
			:square="collapsed"
			class="data-[state=open]:bg-elevated/50 hover:bg-elevated/50"
			:ui="{
				trailingIcon: 'text-dimmed',
			}"
		/>
	</UDropdownMenu>
</template>
