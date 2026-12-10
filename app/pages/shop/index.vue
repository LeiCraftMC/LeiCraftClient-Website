<script setup lang="ts">
import type { Category, FeedItem, Product, ProductOrder } from "~/utils/types";

usePageSeo({
	title: "Shop — LeiCraftClient",
	description:
		"Browse free capes and cosmetics for Minecraft: official LeiCraftClient items, partner collections and community creations.",
});

const route = useRoute();
const router = useRouter();
const signedIn = !!useAppCookies().sessionToken.get().value;

const ROW_SIZE = 12;

// Started together, awaited together: one round trip on the server instead of five.
const [
	{ data: categories },
	{ data: recommended },
	{ data: trending },
	{ data: newest },
	{ data: feed },
] = await Promise.all([
	useAPIAsyncData<Category[]>("shop-categories", async () => {
		const res = await useAPI((api) => api.getCatalogCategories({}), true);
		return res.success ? res.data : [];
	}),
	// personal with a session (followed pages first, wardrobe items left out)
	useAPIAsyncData<Product[]>("shop-row-recommended", async () => {
		const res = await useAPI(
			(api) => api.getCatalogRecommendations({ query: { limit: ROW_SIZE } }),
			true,
		);
		return res.success ? res.data : [];
	}),
	useAPIAsyncData<Product[]>("shop-row-trending", async () => {
		const res = await useAPI(
			(api) => api.getCatalogProducts({ query: { order: "trending", limit: ROW_SIZE } }),
			true,
		);
		return res.success ? res.data : [];
	}),
	useAPIAsyncData<Product[]>("shop-row-newest", async () => {
		const res = await useAPI(
			(api) => api.getCatalogProducts({ query: { order: "newest", limit: ROW_SIZE } }),
			true,
		);
		return res.success ? res.data : [];
	}),
	useAPIAsyncData<FeedItem[]>("shop-row-following", async () => {
		if (!signedIn) return [];
		const res = await useAPI(
			(api) => api.getAccountFollowsFeed({ query: { limit: ROW_SIZE } }),
			true,
		);
		return res.success ? res.data : [];
	}),
]);

const asItems = (products: Product[] | null | undefined) =>
	(products ?? []).map((product) => ({ product }));

// "See all" links and the sort select share `?sort=`, so a sorted grid can be linked. Only the
// orders the select offers (ProductBrowser).
const ORDERS: ProductOrder[] = ["featured", "trending", "likes", "uses", "newest", "name"];
function parseOrder(value: unknown): ProductOrder {
	return ORDERS.includes(value as ProductOrder) ? (value as ProductOrder) : "featured";
}

const sort = ref<ProductOrder>(parseOrder(route.query.sort));
watch(
	() => route.query.sort,
	(value) => {
		sort.value = parseOrder(value);
	},
);
watch(sort, (value) => {
	if (parseOrder(route.query.sort) === value) return;
	router.replace({
		query: { ...route.query, sort: value === "featured" ? undefined : value },
		hash: route.hash,
	});
});
</script>

<template>
	<UContainer class="space-y-12 py-10">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="text-3xl font-bold text-white md:text-4xl">Shop</h1>
				<p class="mt-2 text-slate-400">
					Everything is free to wear. Exclusives are handed out with redeem codes and giveaways.
				</p>
			</div>
			<UButton v-if="signedIn" to="/shop/following" color="neutral" variant="outline" icon="i-lucide-bell">
				Following &amp; likes
			</UButton>
		</div>

		<div class="grid gap-4 md:grid-cols-3">
			<NuxtLink
				v-for="category in categories ?? []"
				:key="category.id"
				:to="`/shop/${category.id}`"
				class="group flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4 transition hover:border-primary-400/50"
			>
				<div class="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-500/10">
					<UIcon :name="CATEGORY_INFO[category.id].icon" class="text-2xl text-primary-400" />
				</div>
				<div class="min-w-0">
					<h2 class="font-semibold text-white group-hover:text-primary-300">{{ category.name }}</h2>
					<p class="text-sm text-slate-400">{{ categoryCount(category) }}</p>
				</div>
				<UIcon name="i-lucide-chevron-right" class="ml-auto text-slate-500" />
			</NuxtLink>
		</div>

		<CatalogProductRow
			:title="signedIn ? 'Recommended for you' : 'Recommended'"
			icon="i-lucide-sparkles"
			:items="asItems(recommended)"
			:to="signedIn ? undefined : '/shop?sort=featured#all-items'"
		/>

		<CatalogProductRow
			title="Trending this week"
			icon="i-lucide-flame"
			:items="asItems(trending)"
			to="/shop?sort=trending#all-items"
		/>

		<CatalogProductRow
			title="New"
			icon="i-lucide-clock"
			:items="asItems(newest)"
			to="/shop?sort=newest#all-items"
		/>

		<CatalogProductRow
			title="From pages you follow"
			icon="i-lucide-bell"
			:items="(feed ?? []).map((item) => ({ product: item.product, subtitle: item.page.name }))"
			to="/shop/following"
		/>

		<section id="all-items" class="scroll-mt-24 space-y-4">
			<h2 class="text-xl font-semibold text-white">All items</h2>
			<CatalogProductBrowser v-model:order="sort" cache-key="shop-all-products" show-category-filter />
		</section>
	</UContainer>
</template>
