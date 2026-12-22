import apiClient from '@/api/client';

export type FeedbackType = 'complaint' | 'suggestion' | 'bug' | 'praise' | 'other';
export type FeedbackStatus = 'open' | 'in_progress' | 'resolved';

export type Feedback = {
    id: string;
    type: FeedbackType;
    rating: number | null;
    message: string;
    order_id: string | null;
    /** Last 6 characters of the order id, e.g. "7CB471". */
    order_ref: string | null;
    photos: string[];
    status: FeedbackStatus;
    admin_reply: string;
    replied_at: string | null;
    createdAt: string;
};

export type SendFeedbackPayload = {
    type: FeedbackType;
    rating?: number | null;
    message: string;
    order_id?: string | null;
    photos?: string[];
};

/** Send a complaint, idea, problem report or review of the app. */
export async function sendFeedback(payload: SendFeedbackPayload): Promise<Feedback> {
    const { data } = await apiClient.post<{ data: Feedback }>('/feedback', payload);
    return data.data;
}

/** The customer's own messages, newest first, with the team's replies. */
export async function fetchMyFeedback(): Promise<Feedback[]> {
    const { data } = await apiClient.get<{ data: Feedback[] }>('/feedback/mine');
    return Array.isArray(data?.data) ? data.data : [];
}

/** Upload one photo for a feedback message; returns its public URL. */
export async function uploadFeedbackPhoto(uri: string): Promise<string> {
    const form = new FormData();
    form.append('folder', 'feedback');
    form.append('image', { uri, name: 'feedback.jpg', type: 'image/jpeg' } as any);
    const { data } = await apiClient.post('/upload/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
    });
    const url = data?.data?.url;
    if (!url) throw new Error('Upload failed');
    return url;
}
