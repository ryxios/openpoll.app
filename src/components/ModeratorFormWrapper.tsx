import { QueryClientProvider } from '@tanstack/react-query';
import type { Poll } from '@/models/types';
import { ModeratorForm } from './ModeratorForm';
import { Toaster } from './ui/sonner';
import { queryClient } from '@/lib/trpcs';

const ModeratorFormWrapper = ({
  poll,
  embed = false,
  showHeader = true,
  baseUrl
}: {
  poll: Poll;
  embed?: boolean;
  showHeader?: boolean;
  baseUrl?: string;
}) => {
  return (
    <QueryClientProvider client={queryClient}>
      <ModeratorForm
        poll={poll}
        embed={embed}
        showHeader={showHeader}
        baseUrl={baseUrl}
      ></ModeratorForm>
      <Toaster />
    </QueryClientProvider>
  );
};

export default ModeratorFormWrapper;
