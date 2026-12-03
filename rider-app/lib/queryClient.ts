import { QueryClient } from '@tanstack/react-query';

/** Shared react-query cache. Cleared on login/logout so one rider never sees another's data. */
export const queryClient = new QueryClient();
