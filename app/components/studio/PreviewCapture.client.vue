<script setup lang="ts">
/**
 * Shop image maker for cosmetics: the cosmetic on a semi-transparent ("ghost") mannequin, turned
 * to an angle the creator picks, captured as a 512×512 PNG with a transparent background and
 * uploaded as an `image` asset. Emits the asset and the camera, which is saved with the product so
 * the image can be shot again from the same angle after a variant changed.
 *
 * The capture is rendered by a second, off-screen viewer at a fixed size, so the output doesn't
 * depend on the screen size or pixel ratio and the visible viewer never flickers.
 */
import { SkinViewer } from "@leicraftmc/skinviewerjs";
import { createGhostSkin } from "~/utils/defaultSkin";
import type { PreviewCamera, Variant } from "~/utils/types";

const props = withDefaults(
	defineProps<{
		variants: Variant[];
		/** The saved camera of the current shop image, if any. */
		camera?: PreviewCamera | null;
		disabled?: boolean;
	}>(),
	{ camera: null, disabled: false },
);

const emit = defineEmits<{
	captured: [asset: { id: string; url: string }, camera: PreviewCamera];
}>();

const OUTPUT_SIZE = 512;
// Zoom 0.8 leaves room above the head for hats, wings and the like.
const DEFAULT_CAMERA: Required<PreviewCamera> = {
	azimuth: 0.6,
	polar: 1.35,
	zoom: 0.8,
	skin_opacity: 0.35,
	target_y: 0,
};

/** Framings: where the camera aims (skin pixels from the waist) and how close it is. */
const FRAMINGS: Array<{ label: string; target_y: number; zoom: number }> = [
	{ label: "Whole body", target_y: 0, zoom: 0.8 },
	{ label: "Upper body", target_y: 6, zoom: 1.2 },
	{ label: "Head", target_y: 14, zoom: 1.5 },
];

const PRESETS: Array<{ label: string; azimuth: number; polar: number }> = [
	{ label: "Front", azimuth: 0, polar: Math.PI / 2 },
	{ label: "Front ¾", azimuth: 0.6, polar: 1.35 },
	{ label: "Side", azimuth: Math.PI / 2, polar: Math.PI / 2 },
	{ label: "Back ¾", azimuth: Math.PI - 0.6, polar: 1.35 },
	{ label: "Back", azimuth: Math.PI, polar: Math.PI / 2 },
	{ label: "Above", azimuth: 0.6, polar: 0.75 },
];

const toast = useToast();

const container = ref<HTMLDivElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
let viewer: SkinViewer | null = null;
let resizeObserver: ResizeObserver | null = null;

const start = { ...DEFAULT_CAMERA, ...(props.camera ?? {}) };
const zoom = ref(start.zoom);
const height = ref(start.target_y);
const opacity = ref(Math.round(start.skin_opacity * 100));
const variantId = ref<number | undefined>(props.variants[0]?.id);
const capturing = ref(false);
const loadError = ref<string | null>(null);

const variant = computed(
	() => props.variants.find((entry) => entry.id === variantId.value) ?? props.variants[0],
);
const variantItems = computed(() =>
	props.variants.map((entry) => ({
		label: `${entry.name} · ${SKIN_MODEL_LABELS[entry.skin_model]}`,
		value: entry.id,
	})),
);
watch(
	() => props.variants,
	(variants) => {
		if (!variants.some((entry) => entry.id === variantId.value)) {
			variantId.value = variants[0]?.id;
		}
	},
);

// ── camera ─────────────────────────────────────────────────────────────────────────────────

/** The viewer's own zoom → distance rule (SkinViewer.adjustCameraDistance), around any target. */
function cameraDistance(target: SkinViewer, zoomValue: number) {
	const distance = 4.5 + 16.5 / Math.tan((target.fov * Math.PI) / 360) / zoomValue;
	return Math.min(256, Math.max(10, distance));
}

function applyCamera(target: SkinViewer, camera: PreviewCamera) {
	const targetY = camera.target_y ?? 0;
	target.zoom = camera.zoom;
	target.controls.target.set(0, targetY, 0);
	target.camera.position.setFromSphericalCoords(
		cameraDistance(target, camera.zoom),
		camera.polar,
		camera.azimuth,
	);
	target.camera.position.y += targetY;
	target.controls.update();
}

function readCamera(): PreviewCamera {
	const current = viewer;
	return {
		azimuth: current ? current.controls.getAzimuthalAngle() : start.azimuth,
		polar: current ? current.controls.getPolarAngle() : start.polar,
		zoom: zoom.value,
		skin_opacity: opacity.value / 100,
		target_y: height.value,
	};
}

function usePreset(preset: { azimuth: number; polar: number }) {
	if (viewer) applyCamera(viewer, { ...readCamera(), ...preset });
}

function useFraming(framing: { target_y: number; zoom: number }) {
	height.value = framing.target_y;
	zoom.value = framing.zoom;
}

function resetToSaved() {
	const saved = { ...DEFAULT_CAMERA, ...(props.camera ?? {}) };
	zoom.value = saved.zoom;
	height.value = saved.target_y;
	opacity.value = Math.round(saved.skin_opacity * 100);
	if (viewer) applyCamera(viewer, saved);
}

// Zoom and height keep the current angle.
watch([zoom, height], () => {
	if (viewer) applyCamera(viewer, readCamera());
});

// ── scene ──────────────────────────────────────────────────────────────────────────────────

function skinModel() {
	return variant.value?.skin_model === "slim" ? "slim" : "default";
}

async function loadScene(target: SkinViewer) {
	target.loadSkin(createGhostSkin(opacity.value / 100), { model: skinModel() });
	target.resetCosmetics();
	if (variant.value) {
		await target.loadCosmetics(variant.value.texture.url, variant.value.model.url);
	}
}

// Loads run one after another: a load resets the cosmetics before awaiting its own, so two
// overlapping loads would both add theirs and show two models on top of each other.
let visibleLoads: Promise<void> = Promise.resolve();

function reloadVisible() {
	visibleLoads = visibleLoads.then(async () => {
		if (!viewer) return;
		loadError.value = null;
		try {
			await loadScene(viewer);
		} catch {
			loadError.value = "The cosmetic could not be loaded.";
		}
	});
	return visibleLoads;
}

// Only when the variant or its files change (a refresh after Save hands in new, equal objects).
watch(
	() =>
		variant.value
			? `${variant.value.id}:${variant.value.model.url}:${variant.value.texture.url}`
			: "",
	reloadVisible,
);
watch(opacity, () => {
	viewer?.loadSkin(createGhostSkin(opacity.value / 100), { model: skinModel() });
});

function resize() {
	if (!viewer || !container.value) return;
	const size = container.value.clientWidth;
	if (size > 0) viewer.setSize(size, size);
}

onMounted(async () => {
	// A `.client` component renders its template only after mounting: wait for the refs.
	await nextTick();
	if (!canvas.value || !container.value) return;

	const size = container.value.clientWidth || 320;
	viewer = new SkinViewer({
		canvas: canvas.value,
		width: size,
		height: size,
		zoom: zoom.value,
		pixelRatio: "match-device",
	});
	// The zoom slider drives the distance, so the saved zoom always matches what is shown.
	viewer.controls.enableZoom = false;
	applyCamera(viewer, start);

	resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(container.value);

	await reloadVisible();
});

/** Disposes a viewer and gives its WebGL context back (browsers allow only ~16 at a time). */
function release(target: SkinViewer | null) {
	if (!target) return;
	target.dispose();
	try {
		target.renderer.forceContextLoss();
	} catch {
		// the context is gone either way
	}
}

// Set when the editor is left; a capture still running stops before it renders or uploads.
let disposed = false;

onBeforeUnmount(() => {
	disposed = true;
	resizeObserver?.disconnect();
	release(viewer);
	viewer = null;
	release(offscreen);
	offscreen = null;
});

// ── capture ────────────────────────────────────────────────────────────────────────────────

// One off-screen viewer for all captures of this editor: a new one per capture would use up a
// WebGL context each time.
let offscreen: SkinViewer | null = null;

async function renderPNG(camera: PreviewCamera): Promise<Blob> {
	offscreen ??= new SkinViewer({
		canvas: document.createElement("canvas"),
		width: OUTPUT_SIZE,
		height: OUTPUT_SIZE,
		pixelRatio: 1,
		preserveDrawingBuffer: true,
		renderPaused: true,
		enableControls: false,
		zoom: camera.zoom,
	});
	const target = offscreen;

	await loadScene(target);
	if (disposed) throw new Error("The editor was closed.");
	applyCamera(target, camera);
	target.render();
	return await new Promise<Blob>((resolve, reject) => {
		target.canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("The image could not be created."))),
			"image/png",
		);
	});
}

async function capture() {
	if (!variant.value || capturing.value) return;
	capturing.value = true;
	try {
		const camera = readCamera();
		const blob = await renderPNG(camera);
		if (disposed) return;
		const file = new File([blob], "preview.png", { type: "image/png" });

		const res = await useAPI((api) => api.postStudioAssets({ body: { file, kind: "image" } }));
		if (!res.success) {
			toast.add({ title: "Upload failed", description: res.message, color: "error" });
			return;
		}
		emit("captured", { id: res.data.asset.id, url: res.data.asset.url }, camera);
	} catch (error) {
		if (disposed) return;
		toast.add({
			title: "Capture failed",
			description: (error as Error).message,
			color: "error",
		});
	} finally {
		capturing.value = false;
	}
}
</script>

<template>
	<div class="grid gap-5 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
		<div class="space-y-2">
			<div
				ref="container"
				class="relative aspect-square w-full touch-none select-none overflow-hidden rounded-xl border border-slate-800 bg-[conic-gradient(#1e293b_25%,#0f172a_0_50%,#1e293b_0_75%,#0f172a_0)] bg-size-[24px_24px]"
			>
				<canvas ref="canvas" class="block cursor-grab active:cursor-grabbing" />
				<div
					v-if="loadError"
					class="absolute inset-x-3 top-3 rounded-lg bg-slate-900/90 px-3 py-2 text-center text-xs text-red-300"
				>
					{{ loadError }}
				</div>
			</div>
			<p class="text-xs text-slate-500">Drag to turn. The checkerboard is transparent in the image.</p>
		</div>

		<div class="space-y-4">
			<UFormField v-if="variants.length > 1" label="Variant">
				<USelect v-model="variantId" :items="variantItems" class="w-full" />
			</UFormField>

			<UFormField label="Angle">
				<div class="flex flex-wrap gap-2">
					<UButton
						v-for="preset in PRESETS"
						:key="preset.label"
						size="xs"
						color="neutral"
						variant="outline"
						@click="usePreset(preset)"
					>
						{{ preset.label }}
					</UButton>
				</div>
			</UFormField>

			<UFormField label="Framing">
				<div class="flex flex-wrap gap-2">
					<UButton
						v-for="framing in FRAMINGS"
						:key="framing.label"
						size="xs"
						color="neutral"
						variant="outline"
						@click="useFraming(framing)"
					>
						{{ framing.label }}
					</UButton>
				</div>
			</UFormField>

			<div class="grid gap-4 sm:grid-cols-2">
				<UFormField label="Zoom">
					<USlider v-model="zoom" :min="0.5" :max="3" :step="0.05" />
				</UFormField>
				<UFormField label="Height" description="Where the camera aims">
					<USlider v-model="height" :min="-16" :max="20" :step="1" />
				</UFormField>
			</div>

			<UFormField label="Mannequin" :description="`${opacity}% visible`">
				<USlider v-model="opacity" :min="0" :max="100" :step="5" />
			</UFormField>

			<div class="flex flex-wrap gap-2">
				<UButton icon="i-lucide-camera" :loading="capturing" :disabled="disabled || !variant" @click="capture">
					Capture shop image
				</UButton>
				<UButton v-if="camera" color="neutral" variant="ghost" icon="i-lucide-rotate-ccw" @click="resetToSaved">
					Angle of the current image
				</UButton>
			</div>
			<p class="text-xs text-slate-500">
				The image replaces the shop image in Details — save to apply it. Changed a variant later? Capture
				again; the angle is saved with the item.
			</p>
		</div>
	</div>
</template>
