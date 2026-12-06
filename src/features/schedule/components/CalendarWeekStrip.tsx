import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

export interface CalendarDayItem {
  dateNum: number;
  dayShort: string;
  dayName: string;
  fullDateStr: string;
  hasDot: boolean;
  isToday?: boolean;
}

interface CalendarWeekStripProps {
  days: CalendarDayItem[];
  selectedDateNum: number;
  onSelectDay: (dayItem: CalendarDayItem) => void;
  selectedMonthIndex: number;
  selectedYear: number;
  onWave?: boolean;
}

export const CalendarWeekStrip: React.FC<CalendarWeekStripProps> = ({
  days,
  selectedDateNum,
  onSelectDay,
  selectedMonthIndex,
  selectedYear,
  onWave = true,
}) => {
  const stripScrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const { width: windowWidth } = useWindowDimensions();

  useEffect(() => {
    if (stripScrollViewRef.current) {
      const effectiveWidth = Math.min(windowWidth, 480);
      const cardCenter = 20 + (selectedDateNum - 1) * 56 + 24;
      const targetX = Math.max(0, cardCenter - effectiveWidth / 2);
      const timer = setTimeout(() => {
        stripScrollViewRef.current?.scrollTo({ x: targetX, animated: true });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [selectedDateNum, selectedMonthIndex, selectedYear, windowWidth]);

  return (
    <View style={styles.weekStripWrapper}>
      <ScrollView
        ref={stripScrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.weekStripScrollContent}
      >
        {days.map((dayItem) => {
          const isActive = selectedDateNum === dayItem.dateNum;
          const isToday = !!dayItem.isToday;

          const cardStyle = onWave
            ? [
                styles.waveCard,
                isToday && !isActive && styles.waveCardToday,
                isActive && styles.waveCardActive,
              ]
            : [
                styles.lightCard,
                isActive && styles.lightCardActive,
              ];

          const dayColor = onWave
            ? isActive
              ? '#4B5C78'
              : 'rgba(255,255,255,0.82)'
            : isActive
              ? '#FFFFFF'
              : '#4B5C78';

          const numColor = onWave
            ? isActive
              ? '#0E1B33'
              : '#FFFFFF'
            : isActive
              ? '#FFFFFF'
              : '#0E1B33';

          return (
            <TouchableOpacity
              key={dayItem.dateNum}
              style={cardStyle}
              onPress={() => onSelectDay(dayItem)}
              activeOpacity={0.78}
            >
              <Text style={[styles.stripDayName, { color: dayColor }]}>
                {dayItem.dayShort}
              </Text>
              <Text style={[styles.stripDateNum, { color: numColor }]}>
                {dayItem.dateNum}
              </Text>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: dayItem.hasDot
                      ? isActive
                        ? '#2474EB'
                        : '#7DD3FC'
                      : isToday && !isActive
                        ? 'rgba(255,255,255,0.85)'
                        : 'transparent',
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  weekStripWrapper: {
    marginTop: 14,
    marginHorizontal: -20,
  },
  weekStripScrollContent: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 8,
  },
  waveCard: {
    width: 48,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveCardToday: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  waveCardActive: {
    backgroundColor: '#FFFFFF',
  },
  lightCard: {
    width: 48,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightCardActive: {
    backgroundColor: '#2474EB',
  },
  stripDayName: {
    fontSize: 10.5,
    fontWeight: '600',
    includeFontPadding: false,
  },
  stripDateNum: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  dot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    marginTop: 3,
  },
});
