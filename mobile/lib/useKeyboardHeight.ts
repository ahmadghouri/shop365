import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Height of the on-screen keyboard (0 when hidden).
 *
 * Popups drawn edge-to-edge (statusBarTranslucent + navigationBarTranslucent)
 * are not resized by Android when the keyboard opens, so bottom sheets use this
 * to lift their content above it.
 */
export function useKeyboardHeight() {
    const [height, setHeight] = useState(0);

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const show = Keyboard.addListener(showEvent, (e) => {
            // Measure from the top of the keyboard to the bottom of the screen, so
            // the result is right whether or not it includes the navigation bar.
            const fromBottom = Dimensions.get('screen').height - e.endCoordinates.screenY;
            setHeight(Math.max(e.endCoordinates.height, fromBottom, 0));
        });
        const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
        return () => {
            show.remove();
            hide.remove();
        };
    }, []);

    return height;
}
