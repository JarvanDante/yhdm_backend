import { requestClient } from "#/api/request";

export namespace RoleApi {
  // 权限项
  export interface PermissionItem {
    id: number;
    name: string;
    parent_id: number;
    children?: PermissionItem[];
  }

  // 角色项
  export interface RoleItem {
    id: number;
    name: string;
    permissions: string; // 权限ID列表，逗号分隔
    created_at: string;
  }

  // 权限列表响应
  export interface PermissionListResponse {
    list: PermissionItem[];
  }

  // 角色列表响应
  export interface RoleListResponse {
    list: RoleItem[];
  }

  // 创建角色请求参数
  export interface CreateRoleParams {
    name: string;
  }

  // 创建角色响应
  export interface CreateRoleResponse {
    id: number;
    message: string;
  }

  // 更新角色请求参数
  export interface UpdateRoleParams {
    id: number;
    name: string;
  }

  // 更新角色响应
  export interface UpdateRoleResponse {
    success: boolean;
    message: string;
  }

  // 删除角色请求参数
  export interface DeleteRoleParams {
    id: number;
  }

  // 删除角色响应
  export interface DeleteRoleResponse {
    success: boolean;
    message: string;
  }

  // 保存权限请求参数
  export interface SavePermissionParams {
    id: number;
    site_id: number;
    permission_list: string; // 权限ID列表，逗号分隔的字符串
  }

  // 保存权限响应
  export interface SavePermissionResponse {
    success: boolean;
    message: string;
  }
}

/**
 * 获取权限列表
 */
export async function getPermissionsApi(): Promise<RoleApi.PermissionListResponse> {
  return requestClient.get("/app/permissions");
}

/**
 * 获取角色列表
 */
export async function getRolesApi(): Promise<RoleApi.RoleListResponse> {
  return requestClient.get("/app/roles");
}

/**
 * 创建角色
 */
export async function createRoleApi(
  data: RoleApi.CreateRoleParams
): Promise<RoleApi.CreateRoleResponse> {
  return requestClient.post("/app/create-role", data);
}

/**
 * 更新角色
 */
export async function updateRoleApi(
  data: RoleApi.UpdateRoleParams
): Promise<RoleApi.UpdateRoleResponse> {
  return requestClient.post("/app/update-role", data);
}

/**
 * 删除角色
 */
export async function deleteRoleApi(
  data: RoleApi.DeleteRoleParams
): Promise<RoleApi.DeleteRoleResponse> {
  return requestClient.post("/app/delete-role", data);
}

/**
 * 保存权限
 */
export async function savePermissionApi(
  data: RoleApi.SavePermissionParams
): Promise<RoleApi.SavePermissionResponse> {
  return requestClient.post("/app/save-permission", data);
}
