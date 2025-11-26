import Geolocation from 'react-native-geolocation-service';
import {PermissionsAndroid, Platform} from 'react-native';

interface LocationContext {
  type: 'home' | 'work' | 'out';
  latitude?: number;
  longitude?: number;
  accuracy?: number;
}

interface SavedLocation {
  type: 'home' | 'work';
  latitude: number;
  longitude: number;
  radius: number; // in meters
}

class LocationService {
  private static savedLocations: SavedLocation[] = [];
  private static homeLocation: SavedLocation | null = null;
  private static workLocation: SavedLocation | null = null;

  static async initialize() {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'We need access to your location to optimize medication reminders',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.error('Permission error:', err);
        return false;
      }
    }
    return true;
  }

  static async setHomeLocation(latitude: number, longitude: number) {
    this.homeLocation = {
      type: 'home',
      latitude,
      longitude,
      radius: 1000, // 1km radius
    };
  }

  static async setWorkLocation(latitude: number, longitude: number) {
    this.workLocation = {
      type: 'work',
      latitude,
      longitude,
      radius: 500, // 500m radius
    };
  }

  static async getCurrentLocation(): Promise<LocationContext> {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        position => {
          const {latitude, longitude, accuracy} = position.coords;
          const context = this.determineLocationContext(latitude, longitude);
          resolve({...context, latitude, longitude, accuracy});
        },
        error => {
          console.error('Location error:', error);
          resolve({type: 'out'}); // Default to 'out' if error
        },
      );
    });
  }

  private static determineLocationContext(
    currentLat: number,
    currentLng: number,
  ): Omit<LocationContext, 'latitude' | 'longitude' | 'accuracy'> {
    // Check if at home
    if (this.homeLocation) {
      const distance = this.calculateDistance(
        currentLat,
        currentLng,
        this.homeLocation.latitude,
        this.homeLocation.longitude,
      );
      if (distance < this.homeLocation.radius) {
        return {type: 'home'};
      }
    }

    // Check if at work
    if (this.workLocation) {
      const distance = this.calculateDistance(
        currentLat,
        currentLng,
        this.workLocation.latitude,
        this.workLocation.longitude,
      );
      if (distance < this.workLocation.radius) {
        return {type: 'work'};
      }
    }

    return {type: 'out'};
  }

  private static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }
}

export default LocationService;
