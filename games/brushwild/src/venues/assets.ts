const covers = import.meta.glob('../../../../covers/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string,string>;
import red from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-red.png?url';
import green from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-green.png?url';
import blue from '../../../bubbo-bubbo/raw-assets/images/preload{m}{tps}/bubble-blue.png?url';

export const postcard = (id: string) => covers['../../../../covers/' + id + '.webp'];
export const bubbles = [red, green, blue];

export function preloadWorldArt(): void {
  for (const url of [...Object.values(covers), ...bubbles]) {
    if (!url) continue;
    const image = new Image();
    image.src = url;
    void image.decode().catch(() => {});
  }
}
