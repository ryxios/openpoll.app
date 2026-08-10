import { QueryClientProvider } from '@tanstack/react-query';
import type { Poll } from '@/models/types';
import { PollForm } from './PollForm';
import type { User } from '@auth/core/types';
import { queryClient } from '@/lib/trpcs';

const PollFormWrapper = ({
  poll: poll,
  user: user,
  embed = false,
  compact = false,
  showHeader = true,
  showStatistics = true,
  baseUrl
}: {
  poll: Poll;
  user: User | undefined;
  embed?: boolean;
  compact?: boolean;
  showHeader?: boolean;
  showStatistics?: boolean;
  baseUrl?: string;
}) => {
  return (
    <QueryClientProvider client={queryClient}>
      <PollForm
        poll={poll}
        user={user}
        embed={embed}
        compact={compact}
        showHeader={showHeader}
        showStatistics={showStatistics}
        baseUrl={baseUrl}
      />
    </QueryClientProvider>
  );
};

export default PollFormWrapper;
