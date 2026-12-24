import { FriendsButton } from '@/friends/FriendsButton';
import { Tab } from '@/ui/Tab';

export default function TodayLayout() {
  return <Tab title="Today" action={<FriendsButton />} />;
}
