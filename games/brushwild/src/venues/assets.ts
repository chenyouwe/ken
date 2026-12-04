const covers = import.meta.glob('../../../../covers/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string,string>;
import red from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-red.png?url';
import green from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-green.png?url';
import blue from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-blue.png?url';

export const postcard = (id: string) => covers['../../../../covers/' + id + '.webp'];
export const bubbles = [red, green, blue];

export function preloadWorldArt(): void {
  const urls = [...Object.values(covers), ...bubbles];
  // Warm the HTTP cache after play starts, without decoding every postcard into memory.
  setTimeout(async () => {
    for (const url of urls) {
      try {
        const response = await fetch(url, { priority: 'low' });
        await response.blob();
      } catch { /* The venue image can retry when opened. */ }
    }
  }, 8000);
}
