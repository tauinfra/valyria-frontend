import axios, { type AxiosRequestConfig } from "axios";
import { message } from "./message";

function readCookie(name: string) {
  const item = document.cookie
    .split("; ")
    .find(row => row.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

function getAccessToken() {
  const direct = localStorage.getItem("accessToken");
  if (direct) return direct;
  const cookie = readCookie("authorized-token");
  if (cookie) {
    try {
      const parsed = JSON.parse(cookie);
      return parsed?.accessToken || parsed?.token || "";
    } catch {
      return cookie;
    }
  }
  const userInfo = localStorage.getItem("users-info");
  if (userInfo) {
    try {
      const parsed = JSON.parse(userInfo);
      return parsed?.accessToken || parsed?.token || "";
    } catch {
      return "";
    }
  }
  return "";
}

const instance = axios.create({ timeout: 30000 });

instance.interceptors.request.use(config => {
  const token = getAccessToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

instance.interceptors.response.use(
  response => response.data,
  error => {
    const msg =
      error?.response?.data?.msg ||
      error?.response?.data?.message ||
      error?.message ||
      "请求失败";
    message(msg, { type: "error" });
    return Promise.reject(new Error(msg));
  }
);

export const http = {
  request<T = any>(
    method: AxiosRequestConfig["method"],
    url: string,
    config: AxiosRequestConfig = {}
  ): Promise<T> {
    return instance.request({ ...config, method, url }) as Promise<T>;
  }
};
