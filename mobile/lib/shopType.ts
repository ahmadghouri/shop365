/**
 * Does this shop cook food (as opposed to packing groceries)?
 * The shop type decides; the name is only a fallback, because grocery shops can
 * have names like "Baby Food". Restaurants are also filed under "Shop 365".
 */
export function isFoodShop(type?: string | null, name?: string | null): boolean {
    return type
        ? /food|restaurant|pakwan|shop ?365/i.test(type)
        : !/grocery|kiryana|supermarket|\bmart\b/i.test(name ?? '');
}
