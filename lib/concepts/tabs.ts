/** The tabs of a concept's page, by their place in collections/ProductConcepts.ts. */
export const TABS = { conversation: 0, details: 1, record: 2, specification: 3, factory: 4 } as const;
export type ConceptTab = keyof typeof TABS;

/** Payload's name for the tabs field: the second of the collection's fields. */
export const TABS_PATH = "_index-1";
