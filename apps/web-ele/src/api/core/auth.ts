import { baseRequestClient, requestClient } from "#/api/request";

export namespace AuthApi {
  /** 登录接口参数 */
  export interface LoginParams {
    code?: string;
    password?: string;
    username?: string;
  }

  /** 登录接口返回值 */
  export interface LoginResult {
    accessToken: string;
    token: string;
  }

  export interface RefreshTokenResult {
    data: string;
    status: number;
  }

  /** 用户信息 */
  export interface UserInfo {
    id: number;
    username: string;
    realName?: string;
    avatar?: string;
    roles?: string[];
    permissions?: string[];
    site_code?: string;
    site_name?: string;
  }
}

/**
 * 登录
 */
export async function loginApi(data: AuthApi.LoginParams) {
  const response = await requestClient.post<{ token: string; socket: string }>(
    "/app/login",
    data
  );
  console.log("response:", response);

  // 响应拦截器已经处理了格式，直接使用 response.token
  return {
    accessToken: response.token,
  };
}

/**
 * 刷新accessToken
 */
export async function refreshTokenApi() {
  return baseRequestClient.post<AuthApi.RefreshTokenResult>("/auth/refresh", {
    withCredentials: true,
  });
}

/**
 * 退出登录
 */
export async function logoutApi() {
  return baseRequestClient.post("/logout", {
    withCredentials: true,
  });
}

/**
 * 获取用户权限码
 */
export async function getAccessCodesApi() {
  return requestClient.get<string[]>("/auth/codes");
}

/**
 * 获取用户信息
 */
export async function getUserInfoApi() {
  return requestClient.get<AuthApi.UserInfo>("/app/get-info");
}
