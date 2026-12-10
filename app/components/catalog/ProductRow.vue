<script setup lang="ts">
/**
 * A titled, horizontally scrolling row of product tiles for the shop front ("Recommended",
 * "Trending", …) with an optional "See all" link. Renders nothing when empty.
 */
import type { Product } from "~/utils/types";

withDefaults(
	defineProps<{
		title: string;
		icon: string;
		items: Array<{ product: Product; subtitle?: string }>;
		description?: string;
		/** "See all" target. */
		to?: string;
	}>(),
	{ description: undefined, to: undefined },
);
</script>

<template>
	<section v-if="items.length" class="space-y-4">
		<div class="flex items-end justify-between gap-4">
			<div class="min-w-0">
				<h2 class="flex items-center gap-2 text-xl font-semibold text-white">
					<UIcon :name="icon" class="shrink-0 text-primary-400" />
					{{ title }}
				</h2>
				<p v-if="description" class="mt-1 text-sm text-slate-400">{{ description }}</p>
			</div>
			<UButton
				v-if="to"
				:to="to"
				size="sm"
				color="neutral"
				variant="ghost"
				trailing-icon="i-lucide-arrow-right"
				class="shrink-0"
			>
				See all
			</UButton>
		</div>

		<!-- Bleeds into the container's gutter so the row scrolls edge to edge on phones. -->
		<!-- scroll-px keeps snapped tiles inside the gutter instead of flush with the screen edge. -->
		<div
			class="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8"
		>
			<CatalogProductCard
				v-for="item in items"
				:key="item.product.id"
				class="w-40 shrink-0 snap-start sm:w-48"
				:product="item.product"
				:subtitle="item.subtitle"
				likes
			/>
		</div>
	</section>
</template>
