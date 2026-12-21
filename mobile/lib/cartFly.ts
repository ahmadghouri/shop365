import type { RefObject } from 'react';
import { Dimensions, type ImageSourcePropType, type ViewInstance } from 'react-native';

/** Where a product picture starts from, in window coordinates. */
export type CartFlight = {
    id: number;
    source?: ImageSourcePropType;
    x: number;
    y: number;
    width: number;
    height: number;
};

// Centre of the cart icon, measured from the right and bottom screen edges.
// Kept up to date by FloatingCartBar, also while the empty cart hides the bar.
let anchor = { right: 52, bottom: 54 };
let startFlight: ((flight: CartFlight) => void) | null = null;
const landed = new Set<() => void>();
let flying = 0;
let nextId = 1;

export const setCartAnchor = (next: typeof anchor) => {
    anchor = next;
};
export const getCartAnchor = () => anchor;
/** True while a product is still in the air. */
export const isCartFlying = () => flying > 0;

export function onCartLanded(listener: () => void) {
    landed.add(listener);
    return () => {
        landed.delete(listener);
    };
}

/** Called by CartFlyLayer, the only component that draws flights. */
export function registerFlyLayer(start: (flight: CartFlight) => void) {
    startFlight = start;
    return () => {
        startFlight = null;
        flying = 0;
    };
}
export function finishFlight() {
    flying = Math.max(0, flying - 1);
    landed.forEach((listener) => listener());
}

/** Send a product picture from `from` (its view on screen) into the cart button. */
export function flyToCart(from: RefObject<ViewInstance | null>, source?: ImageSourcePropType) {
    from.current?.measureInWindow((x, y, width, height) => {
        const screen = Dimensions.get('window').height;
        // Scrolled out of sight (long product page): nothing sensible to start from.
        if (!startFlight || !width || !height || y + height < 0 || y > screen) return;
        flying += 1;
        startFlight({ id: nextId++, source, x, y, width, height });
    });
}
