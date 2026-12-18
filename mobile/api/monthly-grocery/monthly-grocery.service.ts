import api, { API_BASE_URL } from '@/api/client';

export type MonthlyGroceryProduct = {
    _id: string;
    id?: string;
    title: string;
    price: number;
    final_price?: number;
    image?: string;
    image_url?: string;
    business_id?: { _id: string; name: string; type?: string };
};

export type MonthlyGroceryItem = {
    _id: string;
    product_id: MonthlyGroceryProduct | null;
    variant?: { name: string; price: number };
    quantity: number;
    checked: boolean;
};

export type MonthlyGroceryCard = {
    _id: string;
    id?: string;
    name: string;
    items: MonthlyGroceryItem[];
    address_id?: string | { _id: string; label: string; address: string } | null;
    address_name?: string | null;
    auto_order_enabled?: boolean;
    auto_order_date?: string | null;
    createdAt?: string;
};

export type MonthlyGrocerySummary = {
    subtotal: number;
    delivery: number;
    total: number;
    vendors: Array<{
        business_id: string;
        name: string;
        subtotal: number;
        delivery_fee: number;
        minimum_order: number;
    }>;
};

export type CreateMonthlyGroceryCardPayload = {
    name: string;
    auto_order_enabled?: boolean;
};

export function getMonthlyProductImage(product?: MonthlyGroceryProduct | null) {
    const rawImage = product?.image_url || product?.image || '';
    if (!rawImage) return undefined;
    if (/^https?:\/\//.test(rawImage)) return rawImage;
    let path = String(rawImage).replace(/^\/be\/uploads\//, '/uploads/');
    path = path.replace(/^\/uploads\/uploads\//, '/uploads/');
    if (!path.startsWith('/')) path = `/uploads/${path}`;
    return `${API_BASE_URL}${path}`;
}

export async function getMonthlyGroceryCards(): Promise<MonthlyGroceryCard[]> {
    const response = await api.get('/monthly-grocery-cards');
    return response.data.data?.cards || [];
}

export async function createMonthlyGroceryCard(
    payload: CreateMonthlyGroceryCardPayload,
): Promise<MonthlyGroceryCard> {
    const response = await api.post('/monthly-grocery-cards', payload);
    return response.data.data.card;
}

export async function getMonthlyGroceryCard(cardId: string): Promise<MonthlyGroceryCard> {
    const response = await api.get(`/monthly-grocery-cards/${cardId}`);
    return response.data.data.card;
}

export async function deleteMonthlyGroceryCard(cardId: string) {
    await api.delete(`/monthly-grocery-cards/${cardId}`);
}

export async function addMonthlyGroceryItem(
    cardId: string,
    productId: string,
    quantity: number,
    variant?: { name: string; price: number },
): Promise<MonthlyGroceryCard> {
    const response = await api.post(`/monthly-grocery-cards/${cardId}/items`, {
        product_id: productId,
        quantity,
        variant,
    });
    return response.data.data.card;
}

export async function updateMonthlyGroceryItem(
    cardId: string,
    itemId: string,
    updates: { quantity?: number; checked?: boolean },
): Promise<MonthlyGroceryCard> {
    const response = await api.patch(`/monthly-grocery-cards/${cardId}/items/${itemId}`, updates);
    return response.data.data.card;
}

export async function removeMonthlyGroceryItem(cardId: string, itemId: string) {
    const response = await api.delete(`/monthly-grocery-cards/${cardId}/items/${itemId}`);
    return response.data.data.card as MonthlyGroceryCard;
}

export async function updateMonthlyGroceryAddress(cardId: string, addressId: string): Promise<MonthlyGroceryCard> {
    const response = await api.patch(`/monthly-grocery-cards/${cardId}/address`, { address_id: addressId });
    return response.data.data.card;
}

export async function getMonthlyGrocerySummary(cardId: string): Promise<MonthlyGrocerySummary> {
    const response = await api.get(`/monthly-grocery-cards/${cardId}/summary`);
    return response.data.data;
}

export async function updateMonthlyGroceryCard(cardId: string, name: string, autoOrderEnabled?: boolean, autoOrderDate?: string | null): Promise<MonthlyGroceryCard> {
    const response = await api.patch(`/monthly-grocery-cards/${cardId}`, {
        name,
        auto_order_enabled: autoOrderEnabled,
        auto_order_date: autoOrderDate,
    });
    return response.data.data.card;
}
export type PlaceMonthlyPackageOrderPayload = {
    address_id: string;
    payment_method?: string;
    payment_screenshot?: string;
    voucher_code?: string;
};

/** Order every product in the package (one order per shop). The package itself is kept. */
export async function placeMonthlyPackageOrder(cardId: string, payload: PlaceMonthlyPackageOrderPayload) {
    const response = await api.post(`/monthly-grocery-cards/${cardId}/order`, payload);
    return response.data?.data?.orders ?? [];
}
