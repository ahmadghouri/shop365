import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, Search, Trash2, X } from 'lucide-react-native';
import { AppBackground } from '@/components/AppBackground';
import { PageHeader } from '@/components/reusable/PageHeader';
import { GlassCard } from '@/components/reusable/GlassCard';
import { GradientPill } from '@/components/reusable/GradientPill';
import { API_BASE_URL } from '@/api/client';
import { useCategoryProducts, useCategories } from '@/api/home/useHomeQueries';
import {
    useAddMonthlyGroceryItem,
    useMonthlyGroceryCard,
    useRemoveMonthlyGroceryItem,
} from '@/api/monthly-grocery/useMonthlyGroceryQueries';

type AddProductToListPageProps = {
    cardId: string;
    onBack: () => void;
};

function productImageUri(product: any) {
    const path = product?.image_url || product?.image || '';
    if (!path) return undefined;
    if (/^https?:\/\//.test(path)) return path;
    const normalized = path.startsWith('/') ? path : `/uploads/${path}`;
    return `${API_BASE_URL}${normalized}`;
}

export function AddProductToListPage({ cardId, onBack }: AddProductToListPageProps) {
    const insets = useSafeAreaInsets();
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [addingId, setAddingId] = useState('');
    const [sizeProduct, setSizeProduct] = useState<any>(null);
    const addItem = useAddMonthlyGroceryItem();
    const removeItem = useRemoveMonthlyGroceryItem();
    const { data: card } = useMonthlyGroceryCard(cardId);

    // product id → the list's item ids for it (one per size added)
    const itemsByProduct = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const item of card?.items || []) {
            const pid = item.product_id?._id;
            if (!pid) continue;
            map.set(pid, [...(map.get(pid) || []), item._id]);
        }
        return map;
    }, [card]);

    const { data: categories } = useCategories();
    const groceryCategoryId = (categories || []).find(
        (cat: any) => (cat.name || '').toLowerCase() === 'grocery',
    )?.id || '';

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
        return () => clearTimeout(timer);
    }, [search]);

    const { data, isLoading } = useCategoryProducts(groceryCategoryId, 'All', debouncedSearch);
    const products = data?.products || [];

    const handleAdd = async (product: any) => {
        const hasSizes = product.sizes && product.sizes.length > 0;
        if (hasSizes) {
            setSizeProduct(product);
            return;
        }
        await doAdd(product);
    };

    const doAdd = async (product: any, variant?: { name: string; price: number }) => {
        const productId = String(product.id || product._id);
        try {
            setAddingId(productId);
            await addItem.mutateAsync({ cardId, productId, quantity: 1, variant });
        } catch (error: any) {
            Alert.alert('Could not add', error?.response?.data?.message || 'Please try again.');
        } finally {
            setAddingId('');
        }
    };

    const handleRemove = async (productId: string) => {
        try {
            setAddingId(productId);
            for (const itemId of itemsByProduct.get(productId) || []) {
                await removeItem.mutateAsync({ cardId, itemId });
            }
        } catch (error: any) {
            Alert.alert('Could not remove', error?.response?.data?.message || 'Please try again.');
        } finally {
            setAddingId('');
        }
    };

    return (
        <AppBackground>
            <SafeAreaView className="flex-1 bg-transparent" edges={['top', 'left', 'right']}>
                <PageHeader
                    title="Add products"
                    subtitle={
                        card
                            ? `To "${card.name}" · ${card.items.length} ${card.items.length === 1 ? 'item' : 'items'}`
                            : 'Add groceries to your list'
                    }
                    onBack={onBack}
                    backIconColor="#1e293b"
                />

                <View
                    className="mx-5 mt-1 mb-1 h-12 flex-row items-center px-4"
                    style={{
                        borderRadius: 50,
                        borderWidth: 1,
                        borderColor: 'white',
                        backgroundColor: 'rgba(255, 255, 255, 0.55)',
                    }}
                >
                    <Search size={20} color="#94a3b8" />
                    <TextInput
                        className="ml-3 flex-1 font-lufga text-base text-slate-800"
                        value={search}
                        onChangeText={setSearch}
                        placeholder="Search grocery products..."
                        placeholderTextColor="#94a3b8"
                        returnKeyType="search"
                        autoFocus
                    />
                    {search.length > 0 && (
                        <Pressable
                            hitSlop={8}
                            className="h-7 w-7 items-center justify-center rounded-full bg-slate-200/70 active:opacity-60"
                            onPress={() => setSearch('')}
                        >
                            <X size={15} color="#475569" />
                        </Pressable>
                    )}
                </View>

                <ScrollView className="flex-1" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    {!groceryCategoryId ? (
                        <View className="items-center py-20">
                            <ActivityIndicator color="#EAB308" />
                        </View>
                    ) : isLoading ? (
                        <View className="items-center py-20">
                            <ActivityIndicator size="large" color="#EAB308" />
                        </View>
                    ) : (
                        <>
                            <Text className="px-5 pb-2 pt-4 text-sm font-lufga text-slate-400">
                                {products.length} {products.length === 1 ? 'result' : 'results'}
                            </Text>
                            <View className="gap-2 px-5 pb-10">
                                {products.map((product: any) => {
                                    const id = String(product.id || product._id);
                                    const imageUri = productImageUri(product);
                                    const adding = addingId === id;
                                    const inList = itemsByProduct.has(id);
                                    return (
                                        <GlassCard key={id} variant="light" className="rounded-3xl">
                                        <View className="flex-row items-center p-3">
                                            <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-100 bg-white">
                                                {imageUri ? (
                                                    <Image source={{ uri: imageUri }} style={{ width: 56, height: 56 }} resizeMode="contain" />
                                                ) : (
                                                    <Text className="text-xl">🛒</Text>
                                                )}
                                            </View>
                                            <View className="ml-3 flex-1">
                                                <Text className="text-xs font-lufga text-slate-400" numberOfLines={1}>
                                                    {product.business_id?.name || 'Grocery'}
                                                </Text>
                                                <Text className="text-[15px] font-lufga-bold text-slate-950" numberOfLines={1}>
                                                    {product.title}
                                                </Text>
                                                <Text className="mt-1 text-base font-lufga-bold text-slate-950">
                                                    Rs {Number(product.final_price ?? product.price ?? 0).toLocaleString()}
                                                </Text>
                                            </View>
                                            {inList ? (
                                                <Pressable
                                                    disabled={adding}
                                                    className="h-11 w-11 items-center justify-center rounded-full border border-red-100 bg-red-50 active:opacity-70"
                                                    onPress={() => handleRemove(id)}
                                                >
                                                    {adding ? (
                                                        <ActivityIndicator size="small" color="#dc2626" />
                                                    ) : (
                                                        <Trash2 size={19} color="#dc2626" strokeWidth={2.2} />
                                                    )}
                                                </Pressable>
                                            ) : (
                                                <View className="h-11 w-11 overflow-hidden rounded-full">
                                                    <GradientPill className="h-full w-full rounded-full">
                                                        <Pressable
                                                            disabled={adding}
                                                            className="h-full w-full items-center justify-center active:opacity-80"
                                                            onPress={() => handleAdd(product)}
                                                        >
                                                            {adding ? (
                                                                <ActivityIndicator size="small" color="#111827" />
                                                            ) : (
                                                                <Plus size={22} color="#111827" strokeWidth={2.2} />
                                                            )}
                                                        </Pressable>
                                                    </GradientPill>
                                                </View>
                                            )}
                                        </View>
                                        </GlassCard>
                                    );
                                })}
                                {products.length === 0 && debouncedSearch.length > 0 && (
                                    <View className="items-center py-10">
                                        <Text className="font-lufga text-slate-400">No grocery products found</Text>
                                    </View>
                                )}
                            </View>
                        </>
                    )}
                </ScrollView>

                {sizeProduct && (
                    <Modal visible transparent animationType="slide" onRequestClose={() => setSizeProduct(null)} statusBarTranslucent navigationBarTranslucent>
                        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setSizeProduct(null)}>
                            <Pressable className="rounded-t-[32px] bg-white px-5 pt-4" style={{ paddingBottom: insets.bottom + 28 }} onPress={() => { }}>
                                <View className="mb-5 flex-row items-center justify-between">
                                    <View className="flex-1">
                                        <Text className="text-xl font-lufga-bold text-slate-950">{sizeProduct.title}</Text>
                                        <Text className="mt-1 text-sm font-lufga text-slate-400">Select a size or variant</Text>
                                    </View>
                                    <Pressable className="h-10 w-10 items-center justify-center rounded-full bg-slate-100" onPress={() => setSizeProduct(null)}>
                                        <X size={19} color="#334155" />
                                    </Pressable>
                                </View>
                                <View className="gap-2">
                                    {(sizeProduct.sizes || []).map((size: any, idx: number) => (
                                        <Pressable
                                            key={size._id || size.name || idx}
                                            className="flex-row items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 active:bg-amber-50"
                                            onPress={async () => {
                                                const selectedVariant = { name: size.name, price: Number(size.price || 0) };
                                                setSizeProduct(null);
                                                await doAdd(sizeProduct, selectedVariant);
                                            }}
                                        >
                                            <View className="flex-1">
                                                <Text className="font-lufga-semibold text-slate-950">{size.name}</Text>
                                                <Text className="mt-1 text-sm font-lufga-bold text-slate-700">Rs {Number(size.price || 0).toLocaleString()}</Text>
                                            </View>
                                            <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#FFC400]">
                                                <Plus size={20} color="#171717" strokeWidth={3} />
                                            </View>
                                        </Pressable>
                                    ))}
                                </View>
                                <Pressable
                                    className="mt-4 flex-row items-center justify-center rounded-2xl bg-slate-100 py-4"
                                    onPress={async () => {
                                        setSizeProduct(null);
                                        await doAdd(sizeProduct);
                                    }}
                                >
                                    <Text className="font-lufga-semibold text-slate-700">Add default (no size)</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>
                )}
            </SafeAreaView>
        </AppBackground>
    );
}