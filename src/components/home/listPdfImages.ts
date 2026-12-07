import { parseItemUrl } from "~/services/itemUrl.ts";
import { getEmojiValue } from "~/services/mediaValue.ts";
import type { Image } from "~/types/Image.ts";
import type { PackItem } from "~/types/PackItem.ts";

type ImageGroup = "list" | "categories" | "items";
export type ListPdfImages = Partial<Record<ImageGroup, ReadonlyMap<string, string>>> & { avatar?: string };

const IMAGE_GROUPS = new Map<string, ImageGroup>([
  ["packinglist", "list"],
  ["packinglists", "list"],
  ["category", "categories"],
  ["categories", "categories"],
  ["packitem", "items"],
  ["packitems", "items"],
]);
const THUMBNAIL_PIXELS = 128;
const THUMBNAIL_RADIUS = 20;
const IMAGE_DATA_URL = /^data:image\/(?:avif|gif|jpeg|png|webp);base64,/i;

async function decodePhoto(url: string) {
  const src = IMAGE_DATA_URL.test(url) ? url : parseItemUrl(url);
  if (!src) throw new Error("Unsupported packing list image");
  const image = new window.Image();
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  image.src = src;
  await image.decode();
  return image;
}

function drawPhoto(ctx: CanvasRenderingContext2D, image: HTMLImageElement, round: boolean) {
  const size = Math.min(image.naturalWidth, image.naturalHeight);
  const x = (image.naturalWidth - size) / 2;
  const y = (image.naturalHeight - size) / 2;
  ctx.beginPath();
  ctx.roundRect(0, 0, THUMBNAIL_PIXELS, THUMBNAIL_PIXELS, round ? THUMBNAIL_PIXELS / 2 : THUMBNAIL_RADIUS);
  ctx.clip();
  ctx.drawImage(image, x, y, size, size, 0, 0, THUMBNAIL_PIXELS, THUMBNAIL_PIXELS);
}

async function thumbnail(url: string, round: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = THUMBNAIL_PIXELS;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create a packing list thumbnail");
  const emoji = getEmojiValue(url);
  if (emoji) {
    ctx.font = `${THUMBNAIL_PIXELS * 0.7}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, THUMBNAIL_PIXELS / 2, THUMBNAIL_PIXELS / 2, THUMBNAIL_PIXELS);
  } else drawPhoto(ctx, await decodePhoto(url), round);
  return canvas.toDataURL("image/png");
}

export async function prepareListPdfImages(listId: string, items: PackItem[], images: Image[], avatarUrl?: string) {
  const ids = {
    list: new Set([listId]),
    categories: new Set(items.map(({ category }) => category).filter(Boolean)),
    items: new Set(items.map(({ id }) => id)),
  };
  const imageGroups = {
    list: new Map<string, string>(),
    categories: new Map<string, string>(),
    items: new Map<string, string>(),
  };
  const groups: ListPdfImages = { ...imageGroups };
  const pending = new Map<string, Promise<string>>();
  const selected = new Set<string>();
  const results = await Promise.allSettled([
    ...(avatarUrl
      ? [
          thumbnail(avatarUrl, true).then((avatar) => {
            groups.avatar = avatar;
          }),
        ]
      : []),
    ...images.flatMap(({ type, typeId, url }) => {
      const group = IMAGE_GROUPS.get(type.toLowerCase());
      const key = `${group}:${typeId}`;
      if (!group || !ids[group].has(typeId) || selected.has(key)) return [];
      selected.add(key);
      const round = group === "list";
      const thumbnailKey = `${round}:${url}`;
      const image = pending.get(thumbnailKey) ?? thumbnail(url, round);
      pending.set(thumbnailKey, image);
      return [image.then((data) => imageGroups[group].set(typeId, data))];
    }),
  ]);
  const failures = results.filter((result) => result.status === "rejected");
  for (const { reason } of failures) console.warn("Could not embed a packing list PDF image", reason);
  return { images: groups, missingImages: failures.length > 0 };
}
