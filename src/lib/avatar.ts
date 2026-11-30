// DiceBear avatars (CC0 styles "waves", "blobs" and "moods"), rendered locally as SVG data URIs:
// no request to api.dicebear.com and no hydration mismatch (output is deterministic for a
// style and seed). The lite entry skips schema validation; that is safe here because the
// definitions ship in the package and the only user input is the seed string (PRNG input).
import { Avatar, Style } from "@dicebear/core/lite";
import wavesDefinition from "@dicebear/styles/waves.json";
import blobsDefinition from "@dicebear/styles/blobs.json";
import moodsDefinition from "@dicebear/styles/moods.json";
import type { AvatarStyle } from "@/lib/preferences";

const styles: Record<AvatarStyle, Style<unknown>> = {
  waves: new Style(wavesDefinition as unknown),
  blobs: new Style(blobsDefinition as unknown),
  moods: new Style(moodsDefinition as unknown),
};

const cache = new Map<string, string>();

/** `data:image/svg+xml` URI for an avatar; cached per style and seed. */
export function avatarDataUri(style: AvatarStyle, seed: string): string {
  const key = `${style}:${seed}`;
  let uri = cache.get(key);
  if (!uri) {
    uri = new Avatar(styles[style], { seed }).toDataUri();
    cache.set(key, uri);
  }
  return uri;
}

/** A fresh random seed for "Shuffle". */
export function randomAvatarSeed(): string {
  return Math.random().toString(36).slice(2, 12);
}
