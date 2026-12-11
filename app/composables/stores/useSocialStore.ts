/**
 * useSocialStore — what the signed-in user liked and follows: product ids
 * (`GET /account/likes/ids`) and page ids (`GET /account/follows/ids`), cached in `useState`.
 *
 * Loaded once on the client after hydration (`plugins/social.client.ts`, the Discord callback);
 * like and follow buttons read it without fetching, so a grid of tiles makes no extra requests.
 * Server renders show the signed-out state and fill in afterwards. Clear it on logout.
 *
 * It also remembers the newest like and follower counts the API returned on a toggle, so every
 * tile of the same item (and the product page's stats) shows the same number. Each is kept with
 * the count the page showed before the toggle (`base`): once newer data shows another count, that
 * one wins, so a toggle doesn't freeze the number for the rest of the session.
 */
import { BasicAbstractStore } from "~/utils/abstractStore";

export interface SocialState {
	likes: number[];
	follows: number[];
}

interface ToggledCount {
	count: number;
	base: number;
}

interface SocialCounts {
	products: Record<number, ToggledCount>;
	pages: Record<number, ToggledCount>;
}

function newest(entry: ToggledCount | undefined, fallback: number) {
	return entry && entry.base === fallback ? entry.count : fallback;
}

class SocialStore extends BasicAbstractStore<SocialState> {
	private readonly counts: Ref<SocialCounts>;

	constructor() {
		super("social");
		this.counts = useState<SocialCounts>("social-counts", () => ({ products: {}, pages: {} }));
	}

	protected override async fetchData() {
		if (!useAppCookies().sessionToken.get().value) {
			return null;
		}

		const [likes, follows] = await Promise.all([
			useAPI((api) => api.getAccountLikesIds({}), true),
			useAPI((api) => api.getAccountFollowsIds({}), true),
		]);
		if (!likes.success || !follows.success) {
			return null;
		}

		return { likes: likes.data, follows: follows.data } satisfies SocialState;
	}

	/** The cached ids; `null` while signed out or not loaded yet. */
	get data(): Readonly<Ref<SocialState | null>> {
		return this.useRaw();
	}

	isLiked(productId: number) {
		return this.useRaw().value?.likes.includes(productId) ?? false;
	}

	isFollowing(pageId: number) {
		return this.useRaw().value?.follows.includes(pageId) ?? false;
	}

	/**
	 * The newest known like count of a product: from the last toggle while `fallback` (the count
	 * the caller's data has) is still the one from before it, else `fallback`.
	 */
	likeCount(productId: number, fallback: number) {
		return newest(this.counts.value.products[productId], fallback);
	}

	/** The newest known follower count of a page; see [likeCount]. */
	followerCount(pageId: number, fallback: number) {
		return newest(this.counts.value.pages[pageId], fallback);
	}

	/**
	 * Likes or unlikes a product and returns the API result (with the new like count). `base` is
	 * the count the caller's data has.
	 */
	async setLiked(productId: number, liked: boolean, base: number) {
		const result = await useAPI(
			(api) =>
				liked
					? api.putAccountLikesByProductId({ path: { productId } })
					: api.deleteAccountLikesByProductId({ path: { productId } }),
			true,
		);
		if (result.success) {
			if (result.data.like_count !== null) {
				this.counts.value.products[productId] = { count: result.data.like_count, base };
			}
			await this.patch("likes", productId, result.data.liked);
		}
		return result;
	}

	/** Follows or unfollows a page and returns the API result (with the new follower count). */
	async setFollowing(pageId: number, following: boolean, base: number) {
		const result = await useAPI(
			(api) =>
				following
					? api.putAccountFollowsByPageId({ path: { pageId } })
					: api.deleteAccountFollowsByPageId({ path: { pageId } }),
			true,
		);
		if (result.success) {
			if (result.data.follower_count !== null) {
				this.counts.value.pages[pageId] = { count: result.data.follower_count, base };
			}
			await this.patch("follows", pageId, result.data.following);
		}
		return result;
	}

	private async patch(key: keyof SocialState, id: number, present: boolean) {
		const state = this.useRaw();
		if (state.value === null) {
			// never loaded (or the load failed): fetch the real lists instead of starting a
			// partial one that would hide every other like or follow for the session
			await this.refresh();
			return;
		}
		const ids = state.value[key].filter((existing) => existing !== id);
		state.value = { ...state.value, [key]: present ? [...ids, id] : ids };
	}
}

export function useSocialStore() {
	return new SocialStore();
}
