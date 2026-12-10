<script setup lang="ts">
/**
 * The signed-in user's social side of the shop: the feed of followed pages (newest first), the
 * followed pages and the liked items. Protected route (auth.global.ts).
 */
import type { FeedItem, FollowedPage, LikedItem } from "~/utils/types";

usePageSeo({
	title: "Following — LeiCraftClient Shop",
	description: "New capes and cosmetics from the pages you follow, and the items you liked.",
});

const route = useRoute();
const router = useRouter();
const toast = useToast();

const PAGE_SIZE = 24;

const TABS = ["feed", "pages", "liked"] as const;
type Tab = (typeof TABS)[number];
function parseTab(value: unknown): Tab {
	return TABS.includes(value as Tab) ? (value as Tab) : "feed";
}
const tab = ref<Tab>(parseTab(route.query.tab));
watch(tab, (value) => {
	if (parseTab(route.query.tab) === value) return;
	router.replace({ query: { ...route.query, tab: value === "feed" ? undefined : value } });
});
// back / forward
watch(
	() => route.query.tab,
	(value) => {
		tab.value = parseTab(value);
	},
);
const tabItems = [
	{ label: "Feed", value: "feed", icon: "i-lucide-bell" },
	{ label: "Pages", value: "pages", icon: "i-lucide-store" },
	{ label: "Liked", value: "liked", icon: "i-lucide-heart" },
];

// Feed
const feedType = ref<"all" | "cape" | "cosmetic">("all");
const feed = ref<FeedItem[]>([]);
const feedHasMore = ref(false);
const feedLoading = ref(false);
// the empty state only after the first answer, not while the page is still loading
const feedLoaded = ref(false);

async function loadFeed(reset: boolean) {
	feedLoading.value = true;
	const res = await useAPI((api) =>
		api.getAccountFollowsFeed({
			query: {
				type: feedType.value === "all" ? undefined : feedType.value,
				limit: PAGE_SIZE,
				offset: reset ? 0 : feed.value.length,
			},
		}),
	);
	feedLoading.value = false;
	feedLoaded.value = true;
	if (!res.success) {
		toast.add({ title: "Failed to load your feed", description: res.message, color: "error" });
		return;
	}
	feed.value = reset ? res.data : [...feed.value, ...res.data];
	feedHasMore.value = res.data.length === PAGE_SIZE;
}

// Followed pages
const { data: pages, loading: pagesLoading } = await useAPILazyAsyncData<FollowedPage[]>(
	"following-pages",
	async () => {
		const res = await useAPI((api) => api.getAccountFollows({ query: { limit: 100 } }));
		return res.success ? res.data : [];
	},
);

// Liked items
const liked = ref<LikedItem[]>([]);
const likedHasMore = ref(false);
const likedLoading = ref(false);
const likedLoaded = ref(false);

async function loadLiked(reset: boolean) {
	likedLoading.value = true;
	const res = await useAPI((api) =>
		api.getAccountLikes({ query: { limit: PAGE_SIZE, offset: reset ? 0 : liked.value.length } }),
	);
	likedLoading.value = false;
	likedLoaded.value = true;
	if (!res.success) {
		toast.add({ title: "Failed to load your likes", description: res.message, color: "error" });
		return;
	}
	liked.value = reset ? res.data : [...liked.value, ...res.data];
	likedHasMore.value = res.data.length === PAGE_SIZE;
}

onMounted(() => {
	loadFeed(true);
	if (tab.value === "liked") loadLiked(true);
});
watch(feedType, () => loadFeed(true));
watch(tab, (value) => {
	if (value === "liked" && !likedLoaded.value) loadLiked(true);
});
</script>

<template>
	<UContainer class="space-y-8 py-10">
		<div class="space-y-3">
			<UBreadcrumb :items="[{ label: 'Shop', to: '/shop' }, { label: 'Following' }]" />
			<h1 class="text-3xl font-bold text-white md:text-4xl">Following</h1>
			<p class="text-slate-400">
				New items from the pages you follow, the pages themselves and everything you liked.
			</p>
		</div>

		<UTabs v-model="tab" :items="tabItems" :content="false" color="neutral" variant="pill" />

		<!-- Feed -->
		<section v-if="tab === 'feed'" class="space-y-6">
			<UTabs
				v-model="feedType"
				:items="[
					{ label: 'All items', value: 'all', icon: 'i-lucide-layout-grid' },
					{ label: 'Capes', value: 'cape', icon: 'i-lucide-flag' },
					{ label: 'Cosmetics', value: 'cosmetic', icon: 'i-lucide-sparkles' },
				]"
				:content="false"
				color="neutral"
				variant="pill"
				size="sm"
			/>

			<div v-if="feed.length" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
				<CatalogProductCard
					v-for="item in feed"
					:key="item.product.id"
					:product="item.product"
					:subtitle="item.page.name"
					likes
				/>
			</div>
			<div v-else-if="!feedLoaded" class="flex justify-center py-12">
				<UIcon name="i-lucide-loader-2" class="animate-spin text-2xl text-slate-500" />
			</div>
			<UEmpty
				v-else-if="!feedLoading"
				icon="i-lucide-bell-off"
				title="Nothing here yet"
				description="Follow partner and community pages to see their new capes and cosmetics here."
				:actions="[{ label: 'Browse community pages', to: '/shop/community', icon: 'i-lucide-users' }]"
			/>
			<div v-if="feedLoaded && (feedHasMore || feedLoading)" class="flex justify-center">
				<UButton color="neutral" variant="outline" :loading="feedLoading" @click="loadFeed(false)">
					Load more
				</UButton>
			</div>
		</section>

		<!-- Pages -->
		<section v-else-if="tab === 'pages'" class="space-y-4">
			<div v-if="pages?.length" class="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
				<div v-for="entry in pages" :key="entry.page.id" class="space-y-2">
					<NuxtLink
						:to="shopPagePath(entry.page)"
						class="group flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4 transition hover:border-primary-400/50"
					>
						<div
							class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-800"
						>
							<img
								v-if="entry.page.icon"
								:src="entry.page.icon.url"
								:alt="entry.page.name"
								class="h-full w-full object-cover"
								loading="lazy"
							/>
							<UIcon v-else :name="CATEGORY_INFO[entry.page.category].icon" class="text-xl text-slate-500" />
						</div>
						<div class="min-w-0 flex-1">
							<h3 class="truncate font-medium text-white group-hover:text-primary-300">{{ entry.page.name }}</h3>
							<p class="text-sm text-slate-400">
								{{ CATEGORY_INFO[entry.page.category].short }} · followed {{ formatDate(entry.followed_at) }}
							</p>
						</div>
					</NuxtLink>
					<CatalogFollowButton :page-id="entry.page.id" :count="entry.page.follower_count" size="sm" />
				</div>
			</div>
			<UEmpty
				v-else-if="!pagesLoading"
				icon="i-lucide-store"
				title="You don't follow any pages yet"
				description="Open a partner or community page and click Follow."
				:actions="[{ label: 'Partner pages', to: '/shop/partner', icon: 'i-lucide-handshake' }]"
			/>
		</section>

		<!-- Liked -->
		<section v-else class="space-y-6">
			<div v-if="liked.length" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
				<CatalogProductCard
					v-for="item in liked"
					:key="item.product.id"
					:product="item.product"
					:subtitle="item.page.name"
					likes
				/>
			</div>
			<div v-else-if="!likedLoaded" class="flex justify-center py-12">
				<UIcon name="i-lucide-loader-2" class="animate-spin text-2xl text-slate-500" />
			</div>
			<UEmpty
				v-else-if="!likedLoading"
				icon="i-lucide-heart"
				title="No liked items yet"
				description="Tap the heart on any cape or cosmetic to keep it here."
				:actions="[{ label: 'Browse the shop', to: '/shop', icon: 'i-lucide-shopping-bag' }]"
			/>
			<div v-if="likedLoaded && (likedHasMore || likedLoading)" class="flex justify-center">
				<UButton color="neutral" variant="outline" :loading="likedLoading" @click="loadLiked(false)">
					Load more
				</UButton>
			</div>
		</section>
	</UContainer>
</template>
