import ActivityTrackingService from './ActivityTrackingService';
import LocationService from './LocationService';

interface OptimalTimeSlot {
  hour: number;
  minute: number;
  score: number; // 0-100 (confidence that this is good time)
  reason: string[];
}

class OptimalScheduleService {
  static async findOptimalReminderTimes(
    medicationFrequency: string,
  ): Promise<OptimalTimeSlot[]> {
    const activity = ActivityTrackingService.getActivityPattern();
    const location = await LocationService.getCurrentLocation();

    // Generate candidate times based on frequency
    const candidateTimes = this.generateCandidateTimes(medicationFrequency);

    // Score each time slot
    const scoredTimes = candidateTimes.map(time => ({
      ...time,
      score: this.calculateTimeScore(time.hour, activity, location),
      reason: this.generateReason(time.hour, activity, location),
    }));

    // Sort by score (highest first)
    return scoredTimes.sort((a, b) => b.score - a.score);
  }

  private static generateCandidateTimes(frequency: string): {hour: number; minute: number}[] {
    const now = new Date();
    const candidates: {hour: number; minute: number}[] = [];

    // Generate times based on frequency
    if (frequency.toLowerCase().includes('once')) {
      // Once daily - suggest once
      for (let hour = 6; hour <= 22; hour++) {
        candidates.push({hour, minute: 0});
      }
    } else if (frequency.toLowerCase().includes('twice')) {
      // Twice daily - morning and evening
      for (let hour = 6; hour <= 22; hour += 8) {
        candidates.push({hour, minute: 0});
      }
    } else if (frequency.toLowerCase().includes('three')) {
      // Three times - morning, noon, evening
      for (let hour = 6; hour <= 20; hour += 7) {
        candidates.push({hour, minute: 0});
      }
    } else {
      // Default - spread throughout day
      for (let hour = 8; hour <= 20; hour += 2) {
        candidates.push({hour, minute: 0});
      }
    }

    return candidates;
  }

  private static calculateTimeScore(
    hour: number,
    activity: any,
    location: any,
  ): number {
    let score = 0;

    // Activity score (user typically active at this time)
    const activityAtHour = activity.hourlyActivity[hour] || 0;
    score += activityAtHour * 0.6; // 60% weight

    // Location score
    if (location.type === 'home') {
      score += 20; // Home is convenient for meds
    } else if (location.type === 'work') {
      score += 10; // Work is okay
    } else {
      score -= 10; // Out is not ideal
    }

    // Waking hours preference
    if (hour >= 6 && hour <= 23) {
      score += 10;
    } else {
      score -= 20; // Night hours are bad
    }

    // Not too early, not too late
    if (hour >= 8 && hour <= 21) {
      score += 15;
    }

    return Math.min(100, Math.max(0, score));
  }

  private static generateReason(hour: number, activity: any, location: any): string[] {
    const reasons: string[] = [];

    const activityAtHour = activity.hourlyActivity[hour] || 0;
    if (activityAtHour > 70) {
      reasons.push('High user activity');
    } else if (activityAtHour > 40) {
      reasons.push('Moderate user activity');
    }

    if (location.type === 'home') {
      reasons.push('Currently at home');
    } else if (location.type === 'work') {
      reasons.push('Currently at work');
    }

    if (hour >= 6 && hour <= 22) {
      reasons.push('Reasonable time of day');
    }

    if (activity.peakHours.includes(hour)) {
      reasons.push('Peak activity hour');
    }

    return reasons;
  }

  static async suggestNextReminderTime(
    medicationFrequency: string,
  ): Promise<{hour: number; minute: number; score: number}> {
    const times = await this.findOptimalReminderTimes(medicationFrequency);
    return times.length > 0
      ? times[0]
      : {hour: 9, minute: 0, score: 50}; // Fallback
  }
}

export default OptimalScheduleService;
