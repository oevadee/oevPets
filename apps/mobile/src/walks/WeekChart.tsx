import { formatMetric, metricNames, type Metric, type Week } from '@oevpets/core';
import { Segmented, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

const METRICS = (Object.keys(metricNames) as Metric[]).map((value) => ({ value, label: metricNames[value] }));

const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** One bar for each week. The week that was tapped, or this one, is written out above. */
export function WeekChart({ weeks }: { weeks: Week[] }) {
  const { colors } = useTheme();
  const [metric, setMetric] = useState<Metric>('minutes');
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = weeks.find(({ monday }) => monday === chosen) ?? weeks.at(-1)!;
  const most = Math.max(...weeks.map((week) => week[metric]));
  return (
    <>
      <Segmented label="Show" value={metric} onChange={setMetric} options={METRICS} />
      <View>
        <Text variant="title">{formatMetric(metric, shown[metric])}</Text>
        <Text variant="caption" color="textMuted">{shown === weeks.at(-1) ? 'This week' : `Week of ${dayName(shown.monday)}`}</Text>
      </View>
      <View style={[styles.chart, { borderColor: colors.line }]}>
        {weeks.map((week) => (
          // The whole column can be tapped, as a week with little has a tiny bar.
          <Pressable
            key={week.monday}
            accessibilityRole="button"
            accessibilityLabel={`Week of ${dayName(week.monday)}: ${formatMetric(metric, week[metric])}`}
            accessibilityState={{ selected: week === shown }}
            onPress={() => setChosen(week.monday)}
            style={styles.week}
          >
            <View
              style={[
                styles.bar,
                { backgroundColor: colors.accent, height: most ? `${(week[metric] / most) * 100}%` : 0, opacity: week === shown ? 1 : 0.55 },
              ]}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.ends} accessibilityElementsHidden>
        <Text variant="caption" color="textMuted">{dayName(weeks[0]!.monday)}</Text>
        <Text variant="caption" color="textMuted">This week</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', height: 140, borderBottomWidth: 1 },
  week: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1 },
  bar: { width: '80%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -spacing.sm },
});
