import { useCallback, useEffect, useRef } from 'react';
import { Dimensions, TextInput, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useKeyboardHeight } from './useKeyboardHeight';

/**
 * Keeps the focused text box visible above the keyboard inside a ScrollView.
 *
 * The app is drawn edge-to-edge, so Android does not resize the screen when the
 * keyboard opens. Spread the returned props onto the ScrollView and add
 * `keyboard` to its bottom padding so the last fields can scroll up too.
 */
export function useKeyboardAwareScroll(gap = 24) {
    const keyboard = useKeyboardHeight();
    const scrollRef = useRef<ScrollViewInstance>(null);
    const scrollY = useRef(0);
    const lastFocused = useRef<unknown>(null);

    const revealFocused = useCallback(() => {
        const input = TextInput.State.currentlyFocusedInput() as any;
        if (!input?.measureInWindow) return;
        input.measureInWindow((_x: number, y: number, _w: number, h: number) => {
            const visibleBottom = Dimensions.get('screen').height - keyboard - gap;
            const overflow = y + h - visibleBottom;
            if (overflow > 0) {
                scrollRef.current?.scrollTo({ y: scrollY.current + overflow, animated: true });
            }
        });
    }, [keyboard, gap]);

    useEffect(() => {
        if (!keyboard) {
            lastFocused.current = null;
            return;
        }
        // Wait a frame for the extra bottom padding to lay out, then scroll.
        const first = setTimeout(revealFocused, 60);
        // Moving to another box keeps the keyboard open (no new event), so
        // watch for focus changes while it is up.
        const watch = setInterval(() => {
            const current = TextInput.State.currentlyFocusedInput();
            if (current && current !== lastFocused.current) {
                lastFocused.current = current;
                revealFocused();
            }
        }, 250);
        return () => {
            clearTimeout(first);
            clearInterval(watch);
        };
    }, [keyboard, revealFocused]);

    const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
    }, []);

    return {
        keyboard,
        scrollProps: {
            ref: scrollRef,
            onScroll,
            scrollEventThrottle: 16,
            keyboardShouldPersistTaps: 'handled' as const,
        },
    };
}
