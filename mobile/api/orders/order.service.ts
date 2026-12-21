import apiClient from '@/api/client';

export type PlaceOrderPayload = {
    address_id?: string;
    voucher_code?: string;
    payment_method?: string;
    /** Uploaded image URL of the JazzCash / bank transfer (required for those methods). */
    payment_screenshot?: string;
    excluded_business_ids?: string[];
};

export type OrderItemDetail = {
    _id: string;
    product_id: {
        title: string;
        price: number;
        image_url?: string;
        // business_id is a raw ObjectId string from `.populate('product_id')`,
        // or a populated object elsewhere — support both for reviews.
        business_id?: string | { _id?: string; name?: string };
    };
    quantity: number;
    /** Unit price charged (chosen size + extras). */
    price: number;
    /** Size the customer picked, if the product has sizes. */
    variant?: { id?: string; name?: string; price?: number } | null;
    extras?: { id?: string; name?: string; price?: number }[];
};

export type OrderRider = {
    _id: string;
    name: string;
    phone_no?: string;
    image?: string;
    /** Rider's last known GPS position (live updates arrive over the socket). */
    location?: { latitude: number | null; longitude: number | null; updated_at?: string | null } | null;
};

export type OrderDeliveryAddress = {
    label?: string;
    address?: string;
    street?: string;
    area?: string;
    city?: string;
    latitude?: number | null;
    longitude?: number | null;
};

export type Order = {
    _id: string;
    total_price: number;
    status: string;
    createdAt: string;
    /** ISO timestamp of when the order is expected to arrive. */
    estimated_delivery_at?: string | null;
    /** ISO timestamp of when the order actually arrived. */
    delivered_at?: string | null;
    vendors?: string[];
    /** Type of the (first) shop, e.g. "Grocery". Only on the list payload. */
    business_type?: string | null;
    item_count?: number;
    items?: OrderItemDetail[];
    rider?: OrderRider | null;
    /** Where the order is being delivered (from the address picked at checkout). */
    delivery_address?: OrderDeliveryAddress | null;
};

export type OrderDetail = Order & {
    items: OrderItemDetail[];
    total_amount: number;
    delivery_charge: number;
    /** Voucher discount already taken off `total_amount`. */
    voucher_discount?: number;
    status_history?: { status: string; at: string; _id?: string }[];
    /** True once the customer has reviewed the vendor for this order. */
    reviewed?: boolean;
    /** True once the customer has reviewed the rider for this order. */
    rider_reviewed?: boolean;
};

/** Upload a payment screenshot from the phone; returns its public URL. */
export async function uploadPaymentScreenshot(uri: string): Promise<string> {
    const form = new FormData();
    form.append('folder', 'payments');
    form.append('image', { uri, name: 'payment.jpg', type: 'image/jpeg' } as any);
    const { data } = await apiClient.post('/upload/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
    });
    const url = data?.data?.url;
    if (!url) throw new Error('Upload failed');
    return url;
}

export async function placeOrder(payload: PlaceOrderPayload) {
    const { data } = await apiClient.post('/order', payload);
    return data;
}

export async function fetchOrders(): Promise<Order[]> {
    const { data } = await apiClient.get('/order');
    return Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
}

export async function fetchOrderDetail(orderId: string): Promise<OrderDetail> {
    const { data } = await apiClient.get(`/orders/${orderId}`);
    return data;
}
