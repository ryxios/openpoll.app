import { QueryClientProvider } from '@tanstack/react-query';
import type { Poll } from '@/models/types';
import { ModeratorForm } from './ModeratorForm';
import { Toaster } from './ui/sonner';
import { queryClient } from '@/lib/trpcs';

const ModeratorFormWrapper = ({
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
      <ModeratorForm
        poll={poll}
        embed={embed}
        showHeader={showHeader}
      ></ModeratorForm>
      <Toaster />
    </QueryClientProvider>
  );
};

export default ModeratorFormWrapper;
