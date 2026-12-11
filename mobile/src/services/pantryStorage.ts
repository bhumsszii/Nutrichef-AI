import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@nutrichef_pantry_stash';

export interface PantryItem {
  id: string;
  name: string;
  category: 'Vegetables' | 'Dairy & Protein' | 'Grains & Pulses' | 'Spices & Staples' | 'Other';
}

export const DEFAULT_STASH: PantryItem[] = [
  { id: '1', name: 'Onion', category: 'Vegetables' },
  { id: '2', name: 'Tomato', category: 'Vegetables' },
  { id: '3', name: 'Ginger Garlic', category: 'Vegetables' },
  { id: '4', name: 'Paneer', category: 'Dairy & Protein' },
  { id: '5', name: 'Eggs', category: 'Dairy & Protein' },
  { id: '6', name: 'Toor Dal', category: 'Grains & Pulses' },
  { id: '7', name: 'Rice', category: 'Grains & Pulses' },
  { id: '8', name: 'Wheat Flour / Atta', category: 'Grains & Pulses' },
  { id: '9', name: 'Turmeric', category: 'Spices & Staples' },
  { id: '10', name: 'Cumin Seeds', category: 'Spices & Staples' },
];

export const pantryStorage = {
  async getStash(): Promise<PantryItem[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
      // Initialize with sensible defaults for quick testing
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STASH));
      return DEFAULT_STASH;
    } catch {
      return DEFAULT_STASH;
    }
  },

  async saveStash(items: PantryItem[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save pantry stash', e);
    }
  },
};
