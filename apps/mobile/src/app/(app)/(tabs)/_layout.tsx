import { AppTabs } from 'oev-design-system/navigation';

export default function TabsLayout() {
  return (
    <AppTabs
      tabs={[
        { name: '(today)', label: 'Today', icon: 'sun.max', selectedIcon: 'sun.max.fill' },
        { name: 'walks', label: 'Walks', icon: 'figure.walk' },
        { name: 'food', label: 'Food', icon: 'fork.knife' },
        { name: 'pets', label: 'Pets', icon: 'pawprint', selectedIcon: 'pawprint.fill' },
        { name: 'things', label: 'Things', icon: 'teddybear', selectedIcon: 'teddybear.fill' },
      ]}
    />
  );
}
