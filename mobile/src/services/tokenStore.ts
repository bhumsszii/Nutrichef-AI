import * as SecureStore from 'expo-secure-store';

const ACCESS = 'nutrichef.access';
const REFRESH = 'nutrichef.refresh';

let access: string | null = null;
let refresh: string | null = null;

export const tokenStore = {
  async load() {
    [access, refresh] = await Promise.all([SecureStore.getItemAsync(ACCESS), SecureStore.getItemAsync(REFRESH)]);
  },
  getAccess: () => access,
  getRefresh: () => refresh,
  async set(a: string, r: string) {
    access = a;
    refresh = r;
    await Promise.all([SecureStore.setItemAsync(ACCESS, a), SecureStore.setItemAsync(REFRESH, r)]);
  },
  async clear() {
    access = null;
    refresh = null;
    await Promise.all([SecureStore.deleteItemAsync(ACCESS), SecureStore.deleteItemAsync(REFRESH)]);
  },
};
