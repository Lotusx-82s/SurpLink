import { Capacitor } from '@capacitor/core';
import axios from 'axios';

/**
 * Global API and Platform Configuration
 * - On Windows web browsers (Chrome, Edge, Firefox): Uses relative '/api' URLs matching current origin.
 * - On Android APK via Capacitor: Automatically routes to the live production Vercel API.
 */
export const isNativePlatform = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const API_BASE_URL = isNativePlatform()
  ? (import.meta.env.VITE_API_URL || 'https://surplink.vercel.app').replace(/\/+$/, '')
  : (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

// Set global Axios base URL
axios.defaults.baseURL = API_BASE_URL;

export const getApiUrl = (endpoint) => {
  const clean = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${clean}`;
};

export default {
  API_BASE_URL,
  isNativePlatform,
  getApiUrl,
};
