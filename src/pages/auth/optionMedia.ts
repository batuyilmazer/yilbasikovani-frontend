/**
 * Pictures and clips on registration answer tiles.
 *
 * Images: png, jpg/jpeg, gif (animated too), webp, avif, apng. Videos: mp4, webm, mov. Videos
 * play muted, looped and inline (iOS needs all three to autoplay); with "reduce motion" on they
 * stay on their first frame. For a video that plays on every browser use mp4 with H.264;
 * .mov plays where the browser supports its codec (Safari always, others for H.264 only).
 */
export type MediaKind = 'image' | 'video';

const VIDEO_EXTENSIONS = /\.(mp4|webm|mov)$/i;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|avif|apng)$/i;

/** Image or video, from the file extension (or the type of a `data:` URL). Undefined if unknown. */
export function mediaKind(src: string): MediaKind | undefined {
  if (src.startsWith('data:')) {
    if (src.startsWith('data:video/')) return 'video';
    if (src.startsWith('data:image/')) return 'image';
    return undefined;
  }
  const path = src.split(/[?#]/)[0];
  if (VIDEO_EXTENSIONS.test(path)) return 'video';
  if (IMAGE_EXTENSIONS.test(path)) return 'image';
  return undefined;
}

/**
 * Files of `src/assets/hamamBocegi/`, named after the option number: `1.gif`, `2.mp4`, `3.png`…
 * Any supported format works; Vite gives each a content-hashed URL.
 */
const HAMAM_BOCEGI_FILES: Record<string, string> = import.meta.glob<string>(
  '../../assets/hamamBocegi/*.{png,jpg,jpeg,gif,webp,avif,apng,mp4,webm,mov,PNG,JPG,JPEG,GIF,WEBP,MP4,WEBM,MOV}',
  { eager: true, query: '?url', import: 'default' }
);

/** The URL of the file for option `number` (1-based) in a glob result, by file name. */
export function findOptionFile(files: Record<string, string>, number: number): string | undefined {
  const entry = Object.entries(files).find(([path]) => {
    const name = path.split('/').pop() ?? '';
    return name.slice(0, name.lastIndexOf('.')) === String(number);
  });
  return entry?.[1];
}

/** Options of a media question: a file per option when there is one, its label otherwise. */
export function mediaOptions(
  labels: readonly string[],
  files: Record<string, string> = HAMAM_BOCEGI_FILES
): ({ media: string; label: string } | string)[] {
  return labels.map((label, index) => {
    const media = findOptionFile(files, index + 1);
    return media && mediaKind(media) ? { media, label } : label;
  });
}
