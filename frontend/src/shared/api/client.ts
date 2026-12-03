import axios from "axios";

export const api = axios.create({
  baseURL: "/",
  timeout: 10000,
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<{ error?: unknown }>(error)) {
      const message = error.response?.data?.error;

      if (typeof message === "string") {
        return Promise.reject(new Error(message, { cause: error }));
      }
    }

    return Promise.reject(error);
  },
);
