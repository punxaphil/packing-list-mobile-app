import { parseItemUrl } from "~/services/itemUrl.ts";
import { getEmojiValue } from "~/services/mediaValue.ts";
import type { Image } from "~/types/Image.ts";

export function safeShareImage(image: string | null) {
  if (!image) return undefined;
  if (getEmojiValue(image) || /^data:image\/(?:jpeg|png|gif|webp);base64,/i.test(image)) return image;
  return parseItemUrl(image) ?? undefined;
}

export function toShareImage(image: string | null, id: string): Image | undefined {
  const url = safeShareImage(image);
  return url ? { id, typeId: id, type: "packItems", url } : undefined;
}
