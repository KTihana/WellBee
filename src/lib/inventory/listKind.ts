import type { ShoppingItem } from '../db/entities.ts';

/**
 * The food shopping list (Nutrition > Inventory) holds only food: entries with no `kind`. Skin, hair and supplement lists share the store
 * and are marked by `kind`; low-stock supplement entries made before that mark existed are recognised by their link to a supplement stock item.
 */
export const isFoodListItem = (i: Pick<ShoppingItem, 'kind' | 'inventoryItemId'>, supplementStockIds: ReadonlySet<string>): boolean =>
  !i.kind && !(i.inventoryItemId && supplementStockIds.has(i.inventoryItemId));
