import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';

type ConfirmActionModalProps = {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    /** Optional icon shown in a round red badge above the title. */
    icon?: ReactNode;
    /** Optional extra content between the message and the buttons (e.g. a preview of the item). */
    children?: ReactNode;
    /** Shows a spinner on the confirm button and blocks closing while the action runs. */
    loading?: boolean;
    onClose: () => void;
    onConfirm: () => void;
};

export function ConfirmActionModal({
    visible,
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    icon,
    children,
    loading = false,
    onClose,
    onConfirm,
}: ConfirmActionModalProps) {
    const close = () => {
        if (!loading) onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
            <Pressable className="flex-1 items-center justify-center bg-black/45 px-6" onPress={close}>
                <Pressable
                    className="w-full rounded-3xl bg-white p-6"
                    style={{ shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}
                    onPress={(event) => event.stopPropagation()}
                >
                    {icon ? (
                        <View className="mb-4 h-16 w-16 items-center justify-center self-center rounded-full bg-red-50">
                            <View className="h-12 w-12 items-center justify-center rounded-full bg-red-100">{icon}</View>
                        </View>
                    ) : null}
                    <Text className={`text-xl font-lufga-bold text-slate-950 ${icon ? 'text-center' : ''}`}>{title}</Text>
                    <Text className={`mt-2 text-sm leading-5 font-lufga text-slate-500 ${icon ? 'text-center' : ''}`}>
                        {message}
                    </Text>
                    {children ? <View className="mt-4">{children}</View> : null}
                    <View className="mt-6 flex-row gap-3">
                        <Pressable
                            className="flex-1 items-center justify-center rounded-full border border-slate-200 bg-slate-50 py-3.5 active:opacity-70"
                            onPress={close}
                            disabled={loading}
                        >
                            <Text className="font-lufga-semibold text-slate-700">{cancelLabel}</Text>
                        </Pressable>
                        <Pressable
                            className="flex-1 items-center justify-center rounded-full bg-red-500 py-3.5 active:opacity-80"
                            onPress={onConfirm}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" size="small" />
                            ) : (
                                <Text className="font-lufga-semibold text-white">{confirmLabel}</Text>
                            )}
                        </Pressable>
                    </View>
                </Pressable>
            </Pressable>
        </Modal>
    );
}
