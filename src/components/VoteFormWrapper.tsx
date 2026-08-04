import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/trpcs';
import type { Poll } from '@/models/types';
import { VoteForm } from './VoteForm';
import { Toaster } from './ui/sonner';

const VoteFormWrapper = ({
  poll,
  embed = false,
  showHeader = true
}: {
  poll: Poll;
  embed?: boolean;
  showHeader?: boolean;
}) => {
  return (
    <QueryClientProvider client={queryClient}>
      <VoteForm poll={poll} embed={embed} showHeader={showHeader}></VoteForm>
      <Toaster />
    </QueryClientProvider>
  );
};
export default VoteFormWrapper;
