import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMyFeedback, sendFeedback, type Feedback, type SendFeedbackPayload } from './feedback.service';

export function useMyFeedback() {
    return useQuery<Feedback[]>({
        queryKey: ['myFeedback'],
        queryFn: fetchMyFeedback,
        refetchOnMount: 'always',
    });
}

export function useSendFeedback() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: SendFeedbackPayload) => sendFeedback(payload),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myFeedback'] }),
    });
}
