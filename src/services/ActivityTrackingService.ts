import {AppState, AppStateStatus} from 'react-native';

interface ActivityPattern {
  hourlyActivity: number[]; // 0-23 hours, activity score 0-100
  averageActivityLevel: number;
  peakHours: number[];
}

class ActivityTrackingService {
  private static activityData: {[hour: number]: number} = {};
  private static appState: AppStateStatus = 'active';

  static initialize() {
    // Initialize with default activity patterns (typical user)
    this.activityData = {
      0: 5,
      1: 3,
      2: 2,
      3: 2,
      4: 3,
      5: 10,
      6: 20,
      7: 40,
      8: 60,
      9: 75,
      10: 80,
      11: 85,
      12: 70,
      13: 75,
      14: 80,
      15: 85,
      16: 80,
      17: 75,
      18: 60,
      19: 70,
      20: 80,
      21: 75,
      22: 50,
      23: 20,
    };

    // Track app state
    AppState.addEventListener('change', this.handleAppStateChange);
  }

  private static handleAppStateChange = (state: AppStateStatus) => {
    this.appState = state;
    if (state === 'active') {
      this.recordActivity();
    }
  };

  static recordActivity() {
    const hour = new Date().getHours();
    const currentActivity = this.activityData[hour] || 0;
    // Increment activity (with some randomness)
    this.activityData[hour] = Math.min(100, currentActivity + Math.random() * 5);
  }

  static getActivityPattern(): ActivityPattern {
    const hourlyActivity = Array.from({length: 24}, (_, i) => this.activityData[i] || 0);
    const averageActivityLevel = hourlyActivity.reduce((a, b) => a + b) / 24;

    // Find peak hours (top 3)
    const peakHours = hourlyActivity
      .map((activity, hour) => ({activity, hour}))
      .sort((a, b) => b.activity - a.activity)
      .slice(0, 3)
      .map(item => item.hour)
      .sort((a, b) => a - b);

    return {hourlyActivity, averageActivityLevel, peakHours};
  }

  static getCurrentActivityLevel(): number {
    const hour = new Date().getHours();
    return this.activityData[hour] || 0;
  }

  static getActivityForHour(hour: number): number {
    return this.activityData[hour] || 0;
  }
}

export default ActivityTrackingService;
