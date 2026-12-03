/**
 * api.js - Centralized Axios API Service
 * Configures the base HTTP client for all frontend API communication.
 * Defaults to localhost (http://localhost:5000/api) and allows environment variable override.
 */

import axios from 'axios';

/**
 * Base URL for Backend REST API.
 * Uses VITE_API_BASE_URL if configured, otherwise defaults to localhost:5000.
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Pre-configured Axios instance with default headers and timeout.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

/**
 * Request Interceptor - attaches common headers or logging
 */
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response Interceptor - normalizes error responses
 */
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const errorDetails = {
      message: error.response?.data?.message || error.message || 'An unexpected error occurred',
      status: error.response?.status,
      data: error.response?.data
    };
    return Promise.reject(errorDetails);
  }
);

export default api;
