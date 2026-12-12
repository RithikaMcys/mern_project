
import axios from "axios";
import {
    clearAuthSession,
    getAccessToken,
    setAccessToken
} from "./authStorage";

// Backend API URL
const DEFAULT_API_BASE_URL = import.meta.env.PROD
    ? "https://pulseworks-ai-6m4a.onrender.com/api"
    : "http://localhost:5000/api";

export const API_BASE_URL =
    import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL;

const API = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json"
    }
});

// Attach access token automatically
API.interceptors.request.use(
    (config) => {
        const token = getAccessToken();

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Fix image upload FormData headers
        if (config.data instanceof FormData) {
            if (typeof config.headers.delete === "function") {
                config.headers.delete("Content-Type");
            } else {
                delete config.headers["Content-Type"];
            }
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Prevent multiple refresh requests at the same time
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
    failedQueue.forEach((promise) => {
        if (error) {
            promise.reject(error);
        } else {
            promise.resolve(token);
        }
    });

    failedQueue = [];
};

// Automatically refresh expired access tokens
API.interceptors.response.use(
    (response) => response,

    async (error) => {
        const originalRequest = error.config;

        if (
            error.response?.status === 401 &&
            getAccessToken() &&
            !originalRequest._retry &&
            !originalRequest.url?.includes("/auth/login") &&
            !originalRequest.url?.includes("/auth/refresh")
        ) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then((token) => {
                    originalRequest.headers.Authorization =
                        `Bearer ${token}`;

                    return API(originalRequest);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                const response = await axios.post(
                    `${API_BASE_URL}/auth/refresh`,
                    {},
                    { withCredentials: true }
                );

                const newToken = response.data.token;

                if (!newToken) {
                    throw new Error("New access token not received");
                }

                setAccessToken(newToken);

                window.dispatchEvent(
                    new Event("pulseworks:token-refreshed")
                );

                API.defaults.headers.common.Authorization =
                    `Bearer ${newToken}`;

                processQueue(null, newToken);

                originalRequest.headers.Authorization =
                    `Bearer ${newToken}`;

                return API(originalRequest);

            } catch (refreshError) {
                processQueue(refreshError, null);

                clearAuthSession();

                window.location.href = "/login";

                return Promise.reject(refreshError);

            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

export default API;
