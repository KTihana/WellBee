import type { DateKey } from '../../lib/db/entities.ts';
import type { HairProduct } from '../../lib/db/hair-entities.ts';
import { paoOf } from '../../lib/hair/catalog.ts';
import { expiryOf, type Expiry } from '../../lib/skin/expiry.ts';

/** Opened date + period after opening -> good / soon / expired (the same rule as Skin care). Not opened = no clock yet. */
export const hairExpiry = (p: Pick<HairProduct, 'type' | 'openedOn' | 'paoMonths'>, today: DateKey): Expiry => expiryOf({ type: 'other', openedOn: p.openedOn, paoMonths: paoOf(p) }, today);
