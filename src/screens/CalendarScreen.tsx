import React, {useEffect, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Calendar} from 'react-native-calendars';
import {Medication} from '../types';
import {StorageService} from '../services/StorageService';
import {SchedulingService} from '../services/SchedulingService';
import OptimalScheduleService from '../services/OptimalScheduleService';
import ActivityTrackingService from '../services/ActivityTrackingService';
import LocationService from '../services/LocationService';

interface OptimalTime {
  hour: number;
  minute: number;
  score: number;
  reason: string[];
}

const CalendarScreen: React.FC = () => {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [markedDates, setMarkedDates] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [optimalTimes, setOptimalTimes] = useState<OptimalTime[]>([]);
  const [currentLocation, setCurrentLocation] = useState<string>('Loading...');

  useFocusEffect(
    useCallback(() => {
      initializeServices();
      loadMedications();
    }, []),
  );

  const initializeServices = async () => {
    ActivityTrackingService.initialize();
    await LocationService.initialize();
  };

  const loadMedications = async () => {
    try {
      const meds = await StorageService.getMedications();
      setMedications(meds);
      generateMarkedDates(meds);

      if (meds.length > 0) {
        await findOptimalTimes(meds[0]);
      }

      const location = await LocationService.getCurrentLocation();
      setCurrentLocation(location.type);
    } catch (error) {
      console.error('Error loading medications:', error);
    }
  };

  const findOptimalTimes = async (medication: Medication) => {
    setLoading(true);
    try {
      const times = await OptimalScheduleService.findOptimalReminderTimes(
        medication.frequency,
      );
      setOptimalTimes(times);
    } catch (error) {
      console.error('Error finding optimal times:', error);
    }
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMedications();
    setRefreshing(false);
  };

  const generateMarkedDates = (meds: Medication[]) => {
    const marked: {[key: string]: any} = {};

    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];

      if (meds.length > 0) {
        marked[dateStr] = {
          marked: true,
          dotColor: '#007AFF',
        };
      }
    }

    const today = new Date().toISOString().split('T')[0];
    marked[today] = {
      marked: true,
      dotColor: '#34C759',
    };

    setMarkedDates(marked);
  };

  const getMedicationsForDate = (dateStr: string) => medications;

  const renderOptimalTimeSlot = ({item}: {item: OptimalTime}) => (
    <View style={styles.optimalTimeCard}>
      <View style={styles.timeHeader}>
        <Text style={styles.timeValue}>
          {String(item.hour).padStart(2, '0')}:{String(item.minute).padStart(2, '0')}
        </Text>
        <View
          style={[
            styles.scoreIndicator,
            {
              backgroundColor:
                item.score > 75
                  ? '#34C759'
                  : item.score > 50
                  ? '#FF9500'
                  : '#FF3B30',
            },
          ]}>
          <Text style={styles.scoreText}>{Math.round(item.score)}%</Text>
        </View>
      </View>
      <View style={styles.reasonsList}>
        {item.reason.map((reason, idx) => (
          <View key={idx} style={styles.reasonItem}>
            <Text style={styles.checkmark}>✓</Text>
            <Text style={styles.reasonText}>{reason}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const renderMedicationForDate = ({item}: {item: Medication}) => (
    <View style={styles.medicationItem}>
      <Text style={styles.medicationEmoji}>💊</Text>
      <View style={styles.medicationItemContent}>
        <Text style={styles.medicationItemName}>{item.drugName}</Text>
        <Text style={styles.medicationItemDosage}>{item.dosage}</Text>
        <Text style={styles.medicationItemFrequency}>{item.frequency}</Text>
      </View>
    </View>
  );

  const medicationsForSelectedDate = getMedicationsForDate(selectedDate);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }>
      {/* Location & Activity Status */}
      <View style={styles.statusBar}>
        <View style={styles.statusItem}>
          <Text style={styles.statusEmoji}>📍</Text>
          <Text style={styles.statusText}>
            Location: <Text style={styles.statusValue}>{currentLocation}</Text>
          </Text>
        </View>
        <View style={styles.statusItem}>
          <Text style={styles.statusEmoji}>📈</Text>
          <Text style={styles.statusText}>
            Activity: <Text style={styles.statusValue}>Tracking</Text>
          </Text>
        </View>
      </View>

      {/* Calendar */}
      <View style={styles.calendarContainer}>
        <Calendar
          onDayPress={(day) => setSelectedDate(day.dateString)}
          markedDates={{
            ...markedDates,
            [selectedDate]: {
              selected: true,
              selectedColor: '#007AFF',
            },
          }}
          theme={{
            backgroundColor: '#fff',
            calendarBackground: '#fff',
            selectedDayBackgroundColor: '#007AFF',
            selectedDayTextColor: '#fff',
            todayTextColor: '#34C759',
            dayTextColor: '#333',
            arrowColor: '#007AFF',
            monthTextColor: '#333',
            textDayFontWeight: '500',
            textMonthFontWeight: 'bold',
          }}
        />
      </View>

      {/* Optimal Times Section */}
      {optimalTimes.length > 0 && (
        <View style={styles.optimalTimesSection}>
          <Text style={styles.sectionTitle}>⏰ Optimal Reminder Times</Text>
          {loading ? (
            <ActivityIndicator size="large" color="#007AFF" />
          ) : (
            <FlatList
              scrollEnabled={false}
              data={optimalTimes.slice(0, 3)}
              renderItem={renderOptimalTimeSlot}
              keyExtractor={(_, idx) => `${idx}`}
            />
          )}
        </View>
      )}

      {/* Selected Date Info */}
      <View style={styles.dateInfoContainer}>
        <Text style={styles.dateLabel}>Medications for</Text>
        <Text style={styles.selectedDate}>
          {new Date(selectedDate).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
      </View>

      {/* Medications List */}
      {medicationsForSelectedDate.length > 0 ? (
        <View style={styles.medicationsContainer}>
          <FlatList
            scrollEnabled={false}
            data={medicationsForSelectedDate}
            renderItem={renderMedicationForDate}
            keyExtractor={(item) => item.id}
          />
        </View>
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>✓</Text>
          <Text style={styles.emptyStateTitle}>All Set!</Text>
          <Text style={styles.emptyStateText}>
            No medications scheduled for this date
          </Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  statusBar: {
    backgroundColor: 'white',
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginHorizontal: 15,
    marginTop: 15,
    marginBottom: 15,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusEmoji: {
    fontSize: 18,
    marginRight: 6,
  },
  statusText: {
    fontSize: 13,
    color: '#666',
  },
  statusValue: {
    fontWeight: 'bold',
    color: '#333',
  },
  calendarContainer: {
    backgroundColor: 'white',
    margin: 15,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  optimalTimesSection: {
    marginHorizontal: 15,
    marginBottom: 15,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  optimalTimeCard: {
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  timeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  scoreIndicator: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  scoreText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  reasonsList: {
    marginTop: 8,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  checkmark: {
    color: '#34C759',
    fontWeight: 'bold',
    marginRight: 6,
  },
  reasonText: {
    fontSize: 12,
    color: '#666',
  },
  dateInfoContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    marginHorizontal: 15,
    marginBottom: 15,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  dateLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  selectedDate: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  medicationsContainer: {
    marginHorizontal: 15,
    marginBottom: 30,
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
  },
  medicationItem: {
    flexDirection: 'row',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
    alignItems: 'flex-start',
  },
  medicationEmoji: {
    fontSize: 24,
    marginRight: 12,
    marginTop: 2,
  },
  medicationItemContent: {
    flex: 1,
  },
  medicationItemName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  medicationItemDosage: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  medicationItemFrequency: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 10,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});

export default CalendarScreen;
