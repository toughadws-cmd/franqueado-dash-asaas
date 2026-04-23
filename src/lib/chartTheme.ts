export type CollectionKey = 'kids' | 'adventure' | 'connect' | 'discover' | 'explore' | 'infinity' | 'default';

export const collectionColorMap: Record<CollectionKey, { start: string; end: string; glow: string }> = {
  kids: {
    start: 'hsl(var(--chart-kids))',
    end: 'hsl(var(--chart-kids-soft))',
    glow: 'hsl(var(--chart-kids-glow))',
  },
  adventure: {
    start: 'hsl(var(--chart-adventure))',
    end: 'hsl(var(--chart-adventure-soft))',
    glow: 'hsl(var(--chart-adventure-glow))',
  },
  connect: {
    start: 'hsl(var(--chart-connect))',
    end: 'hsl(var(--chart-connect-soft))',
    glow: 'hsl(var(--chart-connect-glow))',
  },
  discover: {
    start: 'hsl(var(--chart-discover))',
    end: 'hsl(var(--chart-discover-soft))',
    glow: 'hsl(var(--chart-discover-glow))',
  },
  explore: {
    start: 'hsl(var(--chart-explore))',
    end: 'hsl(var(--chart-explore-soft))',
    glow: 'hsl(var(--chart-explore-glow))',
  },
  infinity: {
    start: 'hsl(var(--chart-infinity))',
    end: 'hsl(var(--chart-infinity-soft))',
    glow: 'hsl(var(--chart-infinity-glow))',
  },
  default: {
    start: 'hsl(var(--chart-default))',
    end: 'hsl(var(--chart-default-soft))',
    glow: 'hsl(var(--chart-default-glow))',
  },
};

const collectionMatchers: Array<{ key: CollectionKey; terms: string[] }> = [
  { key: 'kids', terms: ['kids'] },
  { key: 'adventure', terms: ['adventure'] },
  { key: 'connect', terms: ['connect'] },
  { key: 'discover', terms: ['discover'] },
  { key: 'explore', terms: ['explore'] },
  { key: 'infinity', terms: ['infinity'] },
];

export function getCollectionKey(name: string): CollectionKey {
  const normalized = name.trim().toLowerCase();

  const match = collectionMatchers.find(({ terms }) =>
    terms.some((term) => normalized.includes(term))
  );

  return match?.key ?? 'default';
}

export function getCollectionColors(name: string) {
  return collectionColorMap[getCollectionKey(name)];
}

export function getProgressToneColors() {
  return {
    start: 'hsl(var(--progress-fill-start))',
    end: 'hsl(var(--progress-fill-end))',
    glow: 'hsl(var(--progress-glow))',
  };
}

export function getModernSeriesColors(index: number) {
  const palette: CollectionKey[] = ['discover', 'connect', 'adventure', 'explore', 'kids', 'infinity'];
  return collectionColorMap[palette[index % palette.length]];
}

export function createAnimatedGradientId(prefix: string, key: string, index: number) {
  return `${prefix}-${key}-${index}`.replace(/[^a-zA-Z0-9-_]/g, '');
}
