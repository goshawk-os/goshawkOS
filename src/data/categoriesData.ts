import type { CategoryItem } from '../types';

export const CLASSIC_CATEGORIES_TREE: CategoryItem[] = [
  { id: 'nature', name: 'Nature', slug: 'nature', order: 1, children: [] },
  { id: 'abstract', name: 'Abstract', slug: 'abstract', order: 2, children: [] },
  { id: 'minimal', name: 'Minimal', slug: 'minimal', order: 3, children: [] },
  { id: 'scifi', name: 'Sci-Fi & Space', slug: 'scifi', order: 4, children: [] },
];

export const AI_CATEGORIES_TREE: CategoryItem[] = [
  { id: 'ai-art', name: 'AI Art', slug: 'ai-art', order: 1, children: [] },
  { id: 'ai-cyberpunk', name: 'Cyberpunk & Neon', slug: 'ai-cyberpunk', order: 2, children: [] },
];

export const CATEGORIES_TREE: CategoryItem[] = [...CLASSIC_CATEGORIES_TREE, ...AI_CATEGORIES_TREE];

export interface FlatCategoryItem extends CategoryItem {
  path: string[];
}

export const ALL_CATEGORIES_FLAT: FlatCategoryItem[] = CATEGORIES_TREE.flatMap((c) => [
  { ...c, path: [c.name] },
  ...(c.children || []).map((child) => ({ ...child, path: [c.name, child.name] })),
]);
