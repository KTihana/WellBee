/** Public API of the DNA engine. The pure core (parsers, packing, rules) has no DOM/Node dependencies and runs in a Web Worker and in Node. */
export { parseRawDna, detectFormat, unwrapArchive } from './formats.ts';
export { PackedGenotypes, GenotypeBuilder } from './packed.ts';
export { buildDnaProfile, ENGINE_VERSION } from './profile.ts';
export { NOT_TESTED_CATALOGUE } from './notTested.ts';
export { parseWhen, evalWhen } from './when.ts';
export { makeDnaPackage, openDnaPackage } from './pack.ts';
export { getDnaClient, createInlineClient } from './client.ts';
export { useDna } from './dnaStore.ts';
export { useDnaProfile } from './useDnaProfile.ts';
export { DnaParseError } from './types.ts';
export type { DnaProfile, ProfileCtx, MarkerResult, Contribution, DnaTrace, NotTestedEntry, ParseSummary, PregnancyMode, Sex } from './types.ts';
