import type { TrackCard } from './contract';

const trackFeels: Record<TrackCard['feel'], string> = { Flowing: '流畅', Twisty: '多弯', Wild: '狂野' };
export const trackFeelLabel = (feel: TrackCard['feel']): string => trackFeels[feel];
