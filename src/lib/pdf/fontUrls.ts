import latinR from '@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff?url';
import latinB from '@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff?url';
import extR from '@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff?url';
import extB from '@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff?url';

/** Split out so tests (no bundler) never import the `?url` files. */
export default { 'latin-r': latinR, 'latin-b': latinB, 'ext-r': extR, 'ext-b': extB } as const;
