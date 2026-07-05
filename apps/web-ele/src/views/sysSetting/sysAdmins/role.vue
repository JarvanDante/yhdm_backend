<script lang="ts" setup>
import { ref, reactive, onMounted, computed, nextTick } from "vue";
import {
  ElMessage,
  ElCard,
  ElButton,
  ElDialog,
  ElTree,
  ElInput,
  ElMessageBox,
  ElLoading,
} from "element-plus";
import { useVbenForm } from "#/adapter/form";
import {
  getPermissionsApi,
  getRolesApi,
  createRoleApi,
  updateRoleApi,
  deleteRoleApi,
  savePermissionApi,
  type RoleApi,
} from "#/api/core/role";

// 权限树数据
const permissionTreeData = ref<RoleApi.PermissionItem[]>([]);
const permissionTreeRef = ref();

// 角色列表数据
const roleList = ref<RoleApi.RoleItem[]>([]);
const selectedRole = ref<RoleApi.RoleItem | null>(null);
const roleListLoading = ref(false);

// 弹窗状态
const addRoleDialogVisible = ref(false);
const editRoleDialogVisible = ref(false);
const addRoleLoading = ref(false);
const editRoleLoading = ref(false);

// 权限保存状态
const savePermissionLoading = ref(false);

// 当前编辑的角色
const currentEditRole = ref<RoleApi.RoleItem | null>(null);

// 树形控件配置
const treeProps = {
  children: "children",
  label: "name",
};

// 添加角色表单配置
const [AddRoleForm, addRoleFormApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: "w-full",
    },
  },
  layout: "vertical",
  showDefaultActions: false,
  schema: [
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入角色名称",
        clearable: true,
      },
      fieldName: "name",
      label: "角色名称",
      rules: "required",
    },
  ],
  handleSubmit: handleAddRoleSubmit,
});

// 编辑角色表单配置
const [EditRoleForm, editRoleFormApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: "w-full",
    },
  },
  layout: "vertical",
  showDefaultActions: false,
  schema: [
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入角色名称",
        clearable: true,
      },
      fieldName: "name",
      label: "角色名称",
      rules: "required",
    },
  ],
  handleSubmit: handleEditRoleSubmit,
});

// 获取权限列表
async function fetchPermissions() {
  try {
    console.log("开始获取权限列表...");
    const response = await getPermissionsApi();
    console.log("权限列表原始响应:", response);

    // 处理不同的响应格式
    let permissions = [];
    if (Array.isArray(response)) {
      permissions = response;
    } else if (response && Array.isArray(response.permission_list)) {
      permissions = response.permission_list;
    } else if (response && Array.isArray(response.list)) {
      permissions = response.list;
    } else if (response && Array.isArray(response.data)) {
      permissions = response.data;
    } else {
      console.warn("权限列表响应格式不正确:", response);
    }

    console.log("处理后的权限列表:", permissions);

    // 检查权限数据格式
    if (permissions.length > 0 && permissions[0].children !== undefined) {
      console.log("权限数据已经是树形结构，直接使用");
      // 数据已经是树形结构，直接使用
      permissionTreeData.value = permissions;
    } else {
      // 检查是否有 parent_id 字段需要构建树形结构
      const hasParentId = permissions.some(
        (p) => p.parent_id !== undefined && p.parent_id !== 0
      );

      if (hasParentId) {
        console.log("权限数据有parent_id，构建树形结构");
        permissionTreeData.value = buildPermissionTree(permissions);
      } else {
        console.log("权限数据格式不正确，使用测试数据");
        // 使用测试数据
        const testPermissions = [
          { id: 1, name: "系统设置", parent_id: 0 },
          { id: 2, name: "员工管理", parent_id: 1 },
          { id: 3, name: "添加员工", parent_id: 2 },
          { id: 4, name: "编辑员工", parent_id: 2 },
          { id: 5, name: "删除员工", parent_id: 2 },
          { id: 6, name: "角色管理", parent_id: 1 },
          { id: 7, name: "添加角色", parent_id: 6 },
          { id: 8, name: "编辑角色", parent_id: 6 },
          { id: 9, name: "用户管理", parent_id: 0 },
          { id: 10, name: "会员列表", parent_id: 9 },
          { id: 11, name: "查看会员", parent_id: 10 },
          { id: 12, name: "编辑会员", parent_id: 10 },
          { id: 13, name: "财务管理", parent_id: 0 },
          { id: 14, name: "订单管理", parent_id: 13 },
          { id: 15, name: "查看订单", parent_id: 14 },
          { id: 16, name: "处理订单", parent_id: 14 },
          { id: 17, name: "游戏管理", parent_id: 0 },
          { id: 18, name: "游戏配置", parent_id: 17 },
          { id: 19, name: "游戏统计", parent_id: 17 },
          { id: 20, name: "运营管理", parent_id: 0 },
          { id: 21, name: "活动管理", parent_id: 20 },
          { id: 22, name: "公告管理", parent_id: 20 },
        ];
        permissionTreeData.value = buildPermissionTree(testPermissions);
      }
    }

    console.log("最终的权限树:", permissionTreeData.value);
  } catch (error) {
    console.error("获取权限列表失败:", error);
    ElMessage.error("获取权限列表失败");

    // 设置一些测试权限数据
    const testPermissions = [
      { id: 1, name: "系统管理", parent_id: 0 },
      { id: 2, name: "员工管理", parent_id: 1 },
      { id: 3, name: "添加员工", parent_id: 2 },
      { id: 4, name: "编辑员工", parent_id: 2 },
      { id: 5, name: "删除员工", parent_id: 2 },
      { id: 6, name: "角色管理", parent_id: 1 },
      { id: 7, name: "添加角色", parent_id: 6 },
      { id: 8, name: "编辑角色", parent_id: 6 },
      { id: 9, name: "财务管理", parent_id: 0 },
      { id: 10, name: "订单管理", parent_id: 9 },
      { id: 11, name: "查看订单", parent_id: 10 },
      { id: 12, name: "处理订单", parent_id: 10 },
      { id: 13, name: "游戏管理", parent_id: 0 },
      { id: 14, name: "游戏配置", parent_id: 13 },
      { id: 15, name: "游戏统计", parent_id: 13 },
    ];
    permissionTreeData.value = buildPermissionTree(testPermissions);
    console.log("使用测试权限数据:", permissionTreeData.value);
  }
}

// 构建权限树形结构
function buildPermissionTree(
  permissions: RoleApi.PermissionItem[]
): RoleApi.PermissionItem[] {
  console.log("开始构建权限树，原始数据:", permissions);

  const map = new Map<number, RoleApi.PermissionItem>();
  const roots: RoleApi.PermissionItem[] = [];

  // 创建映射
  permissions.forEach((item) => {
    map.set(item.id, { ...item, children: [] });
  });

  console.log("权限映射表:", map);

  // 构建树形结构
  permissions.forEach((item) => {
    const node = map.get(item.id)!;
    if (item.parent_id === 0) {
      roots.push(node);
      console.log("添加根节点:", node);
    } else {
      const parent = map.get(item.parent_id);
      if (parent) {
        parent.children!.push(node);
        console.log(`添加子节点 ${node.name} 到父节点 ${parent.name}`);
      } else {
        console.warn(`找不到父节点 ID: ${item.parent_id} for ${item.name}`);
      }
    }
  });

  console.log("构建完成的权限树:", roots);
  return roots;
}

// 获取角色列表
async function fetchRoles() {
  roleListLoading.value = true;
  try {
    console.log("开始获取角色列表...");
    const response = await getRolesApi();
    console.log("角色列表原始响应:", response);

    // 处理不同的响应格式
    let roles = [];
    if (Array.isArray(response)) {
      roles = response;
    } else if (response && Array.isArray(response.roles)) {
      roles = response.roles;
    } else if (response && Array.isArray(response.list)) {
      roles = response.list;
    } else if (response && Array.isArray(response.data)) {
      roles = response.data;
    } else {
      console.warn("角色列表响应格式不正确:", response);
    }

    console.log("处理后的角色列表:", roles);
    roleList.value = roles;

    // 如果有角色，默认选中第一个
    if (roleList.value.length > 0 && !selectedRole.value) {
      console.log("默认选中第一个角色:", roleList.value[0]);
      handleRoleSelect(roleList.value[0]);
    } else if (roleList.value.length === 0) {
      console.log("没有角色数据");
      selectedRole.value = null;
    }
  } catch (error) {
    console.error("获取角色列表失败:", error);
    ElMessage.error("获取角色列表失败");
    // 设置一些测试数据以便调试
    roleList.value = [
      { id: 1, name: "管理员", permissions: "1,2,3", created_at: "2024-01-01" },
      { id: 2, name: "编辑", permissions: "2,3", created_at: "2024-01-01" },
      { id: 3, name: "财务", permissions: "4,5", created_at: "2024-01-01" },
    ];
    console.log("使用测试数据:", roleList.value);
  } finally {
    roleListLoading.value = false;
  }
}

// 选择角色
function handleRoleSelect(role: RoleApi.RoleItem) {
  console.log("选择角色:", role);
  selectedRole.value = role;

  // 延迟设置权限树的选中状态，确保树已经渲染完成
  nextTick(() => {
    if (permissionTreeRef.value) {
      // 先清空所有选中状态
      permissionTreeRef.value.setCheckedKeys([]);

      // 如果角色有权限，则设置对应的选中状态
      if (role.permissions && role.permissions.trim() !== "") {
        const permissionIds = role.permissions
          .split(",")
          .map((id) => parseInt(id.trim()))
          .filter((id) => !isNaN(id));
        console.log("角色权限ID列表:", permissionIds);

        try {
          permissionTreeRef.value.setCheckedKeys(permissionIds);
          console.log("已设置权限树选中状态");
        } catch (error) {
          console.error("设置权限树选中状态失败:", error);
        }
      } else {
        console.log("角色无权限或权限为空，清空所有选中状态");
      }
    } else {
      console.log("权限树引用为空");
    }
  });
}

// 添加角色
function handleAddRole() {
  addRoleDialogVisible.value = true;
}

// 编辑角色
function handleEditRole(role: RoleApi.RoleItem) {
  currentEditRole.value = role;
  editRoleFormApi.setValues({
    name: role.name,
  });
  editRoleDialogVisible.value = true;
}

// 删除角色
async function handleDeleteRole(role: RoleApi.RoleItem) {
  try {
    await ElMessageBox.confirm(`确定删除角色"${role.name}"？`, "确认删除", {
      confirmButtonText: "确定",
      cancelButtonText: "取消",
      type: "warning",
    });

    console.log("开始删除角色，ID:", role.id);
    const response = await deleteRoleApi({ id: role.id });
    console.log("删除角色响应:", response);

    ElMessage.success("删除角色成功");

    // 如果删除的是当前选中的角色，清空选中状态
    if (selectedRole.value?.id === role.id) {
      selectedRole.value = null;
    }

    await fetchRoles();
  } catch (error: any) {
    if (error !== "cancel") {
      console.error("删除角色失败:", error);
      ElMessage.error(error.message || "删除角色失败");
    }
  }
}

// 添加角色表单提交
async function handleAddRoleSubmit(values: Record<string, any>) {
  addRoleLoading.value = true;
  try {
    const params: RoleApi.CreateRoleParams = {
      name: values.name,
    };

    const response = await createRoleApi(params);
    console.log("创建角色响应:", response);

    ElMessage.success("添加角色成功");
    addRoleDialogVisible.value = false;
    addRoleFormApi.resetForm();

    // 刷新角色列表
    await fetchRoles();
  } catch (error: any) {
    console.error("添加角色失败:", error);
    ElMessage.error(error.message || "添加角色失败");
  } finally {
    addRoleLoading.value = false;
  }
}

// 编辑角色表单提交
async function handleEditRoleSubmit(values: Record<string, any>) {
  if (!currentEditRole.value) return;

  editRoleLoading.value = true;
  try {
    const params: RoleApi.UpdateRoleParams = {
      id: currentEditRole.value.id,
      name: values.name,
    };

    const response = await updateRoleApi(params);
    console.log("更新角色响应:", response);

    ElMessage.success("编辑角色成功");
    editRoleDialogVisible.value = false;
    editRoleFormApi.resetForm();
    currentEditRole.value = null;

    // 刷新角色列表
    await fetchRoles();
  } catch (error: any) {
    console.error("编辑角色失败:", error);
    ElMessage.error(error.message || "编辑角色失败");
  } finally {
    editRoleLoading.value = false;
  }
}

// 保存权限
async function handleSavePermission() {
  if (!selectedRole.value) {
    ElMessage.warning("请先选择一个角色");
    return;
  }

  if (!permissionTreeRef.value) {
    ElMessage.error("权限树未初始化");
    return;
  }

  savePermissionLoading.value = true;
  try {
    // 获取选中的权限ID
    const checkedKeys = permissionTreeRef.value.getCheckedKeys();
    const halfCheckedKeys = permissionTreeRef.value.getHalfCheckedKeys();

    // 合并完全选中和半选中的节点
    const allCheckedKeys = [...checkedKeys, ...halfCheckedKeys];

    const params: RoleApi.SavePermissionParams = {
      id: selectedRole.value.id,
      site_id: 1, // 根据实际情况设置site_id
      permission_list: allCheckedKeys.join(","), // 转换为逗号分隔的字符串
    };

    console.log("保存权限参数:", params);

    const response = await savePermissionApi(params);
    console.log("保存权限响应:", response);

    ElMessage.success("保存权限成功");

    // 刷新角色列表以更新权限信息
    await fetchRoles();
  } catch (error: any) {
    console.error("保存权限失败:", error);
    ElMessage.error(error.message || "保存权限失败");
  } finally {
    savePermissionLoading.value = false;
  }
}

// 取消权限修改
function handleCancelPermission() {
  if (selectedRole.value && permissionTreeRef.value) {
    // 重置为当前角色的权限
    const permissionIds = selectedRole.value.permissions
      ? selectedRole.value.permissions
          .split(",")
          .map((id) => parseInt(id.trim()))
          .filter((id) => !isNaN(id))
      : [];
    permissionTreeRef.value.setCheckedKeys(permissionIds);
  }
}

// 取消添加角色
function handleAddRoleCancel() {
  addRoleDialogVisible.value = false;
  addRoleFormApi.resetForm();
}

// 取消编辑角色
function handleEditRoleCancel() {
  editRoleDialogVisible.value = false;
  editRoleFormApi.resetForm();
  currentEditRole.value = null;
}

// 页面加载时获取数据
onMounted(() => {
  fetchPermissions();
  fetchRoles();
});
</script>

<template>
  <div class="p-4">
    <div class="flex gap-4 h-full">
      <!-- 左侧角色列表 -->
      <div class="w-64 flex-shrink-0">
        <ElCard shadow="never" class="h-full">
          <template #header>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium">角色管理</span>
              <ElButton type="primary" size="small" @click="handleAddRole">
                添加角色
              </ElButton>
            </div>
          </template>

          <div class="role-list" v-loading="roleListLoading">
            <div
              v-if="roleList.length === 0 && !roleListLoading"
              class="empty-role-list"
            >
              <div class="text-gray-400 text-center py-8 text-sm">
                暂无角色数据
              </div>
            </div>
            <div
              v-for="role in roleList"
              :key="role.id"
              :class="[
                'role-item',
                { 'role-item-active': selectedRole?.id === role.id },
              ]"
              @click="handleRoleSelect(role)"
            >
              <div class="role-name">{{ role.name }}</div>
              <div class="role-actions">
                <ElButton
                  type="primary"
                  size="small"
                  link
                  @click.stop="handleEditRole(role)"
                >
                  编辑
                </ElButton>
                <ElButton
                  type="danger"
                  size="small"
                  link
                  @click.stop="handleDeleteRole(role)"
                >
                  删除
                </ElButton>
              </div>
            </div>
          </div>
        </ElCard>
      </div>

      <!-- 右侧权限列表 -->
      <div class="flex-1">
        <ElCard shadow="never" class="h-full">
          <template #header>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium">
                权限列表
                <span v-if="selectedRole" class="text-gray-500 ml-2">
                  - {{ selectedRole.name }}
                </span>
              </span>
            </div>
          </template>

          <div class="permission-content">
            <div v-if="!selectedRole" class="empty-state">
              <div class="text-gray-400 text-center py-8">
                请先选择一个角色来配置权限
              </div>
            </div>

            <div v-else class="permission-tree-container">
              <ElTree
                ref="permissionTreeRef"
                :data="permissionTreeData"
                :props="treeProps"
                show-checkbox
                node-key="id"
                :default-expand-all="true"
                :check-strictly="false"
                :expand-on-click-node="false"
                :check-on-click-node="true"
                class="permission-tree"
              />

              <!-- 底部操作按钮 -->
              <div class="permission-actions">
                <ElButton
                  type="primary"
                  :loading="savePermissionLoading"
                  @click="handleSavePermission"
                >
                  保存
                </ElButton>
                <ElButton @click="handleCancelPermission"> 取消 </ElButton>
              </div>
            </div>
          </div>
        </ElCard>
      </div>
    </div>

    <!-- 添加角色弹窗 -->
    <ElDialog
      v-model="addRoleDialogVisible"
      title="添加角色"
      width="400px"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
    >
      <div class="add-role-form">
        <AddRoleForm />
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleAddRoleCancel" :disabled="addRoleLoading">
            取消
          </ElButton>
          <ElButton
            type="primary"
            :loading="addRoleLoading"
            @click="addRoleFormApi.submitForm()"
          >
            添加
          </ElButton>
        </div>
      </template>
    </ElDialog>

    <!-- 编辑角色弹窗 -->
    <ElDialog
      v-model="editRoleDialogVisible"
      title="编辑角色"
      width="400px"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
    >
      <div class="edit-role-form">
        <EditRoleForm />
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleEditRoleCancel" :disabled="editRoleLoading">
            取消
          </ElButton>
          <ElButton
            type="primary"
            :loading="editRoleLoading"
            @click="editRoleFormApi.submitForm()"
          >
            保存
          </ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.role-list {
  .role-item {
    padding: 12px;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    margin-bottom: 8px;
    cursor: pointer;
    transition: all 0.2s;
    background: #fff;

    &:hover {
      border-color: #409eff;
      background-color: #f0f9ff;
    }

    &.role-item-active {
      border-color: #409eff;
      background-color: #e6f7ff;
      box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
    }

    .role-name {
      font-size: 14px;
      font-weight: 500;
      color: #374151;
      margin-bottom: 8px;
    }

    .role-actions {
      display: flex;
      gap: 8px;
    }
  }
}

.permission-content {
  height: calc(100vh - 200px);
  overflow: hidden;

  .empty-state {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .permission-tree-container {
    height: 100%;
    display: flex;
    flex-direction: column;

    .permission-tree {
      flex: 1;
      overflow-y: auto;
      padding: 16px 0;

      :deep(.el-tree-node) {
        .el-tree-node__content {
          height: 28px;
          padding: 2px 8px;
          border-radius: 4px;
          margin: 1px 0;
          align-items: center;

          &:hover {
            background-color: #f5f7fa;
          }
        }

        .el-tree-node__expand-icon {
          color: #409eff;
          font-size: 12px;
          margin-right: 4px;

          &.is-leaf {
            color: transparent;
          }
        }

        .el-tree-node__label {
          font-size: 13px;
          color: #374151;
          margin-left: 4px;
        }

        .el-checkbox {
          margin-right: 6px;

          .el-checkbox__input {
            .el-checkbox__inner {
              width: 14px;
              height: 14px;
              border-radius: 2px;
              border: 1px solid #dcdfe6;
              position: relative;

              &::after {
                content: "";
                position: absolute;
                width: 3px;
                height: 6px;
                left: 4px;
                top: 1px;
                border: 2px solid #fff;
                border-left: 0;
                border-top: 0;
                transform: rotate(45deg) scaleY(1);
                transform-origin: center;
                opacity: 0;
                transition: all 0.2s ease;
              }
            }

            &.is-checked {
              .el-checkbox__inner {
                background-color: #409eff;
                border-color: #409eff;

                &::after {
                  opacity: 1;
                  border-color: #fff;
                }
              }
            }

            &.is-indeterminate {
              .el-checkbox__inner {
                background-color: #409eff;
                border-color: #409eff;

                &::before {
                  content: "";
                  position: absolute;
                  display: block;
                  background-color: #fff;
                  height: 2px;
                  width: 8px;
                  left: 2px;
                  top: 5px;
                  border-radius: 1px;
                }

                &::after {
                  display: none;
                }
              }
            }

            &:hover {
              .el-checkbox__inner {
                border-color: #409eff;
              }
            }
          }
        }
      }

      // 一级节点样式
      :deep(.el-tree-node__children) {
        .el-tree-node__content {
          padding-left: 20px;
        }

        // 二级节点样式
        .el-tree-node__children {
          .el-tree-node__content {
            padding-left: 40px;
          }

          // 三级节点样式
          .el-tree-node__children {
            .el-tree-node__content {
              padding-left: 60px;
            }
          }
        }
      }

      // 根节点特殊样式
      :deep(> .el-tree-node) {
        .el-tree-node__content {
          font-weight: 500;
          background-color: #f8fafc;
          border: 1px solid #e2e8f0;
          margin-bottom: 4px;

          .el-tree-node__label {
            color: #1e293b;
            font-weight: 500;
          }
        }
      }
    }

    .permission-actions {
      padding: 16px 0;
      border-top: 1px solid #f0f2f5;
      display: flex;
      justify-content: center;
      gap: 12px;

      .el-button {
        min-width: 80px;
      }
    }
  }
}

// 表单样式
.add-role-form,
.edit-role-form {
  :deep(.vben-form) {
    .el-form-item {
      margin-bottom: 20px;
    }

    .el-form-item__label {
      font-weight: 500;
      color: #374151;
      margin-bottom: 6px;
      font-size: 14px;
    }

    .el-form-item__content {
      width: 100%;
    }

    .el-input {
      width: 100%;

      .el-input__inner {
        border-radius: 6px;
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;

  .el-button {
    min-width: 80px;
    border-radius: 6px;

    &.el-button--primary {
      background: linear-gradient(135deg, #409eff 0%, #3a8ee6 100%);
      border: none;

      &:hover {
        background: linear-gradient(135deg, #66b1ff 0%, #409eff 100%);
      }
    }
  }
}

:deep(.el-card__header) {
  padding: 12px 16px;
  border-bottom: 1px solid #f0f2f5;
  background: #fafbfc;
}

:deep(.el-card__body) {
  padding: 16px;
  height: calc(100% - 60px);
  overflow: hidden;
}

:deep(.el-dialog) {
  border-radius: 8px;

  .el-dialog__header {
    padding: 20px 24px 16px;
    border-bottom: 1px solid #f0f2f5;

    .el-dialog__title {
      font-size: 16px;
      font-weight: 600;
      color: #1f2937;
    }
  }

  .el-dialog__body {
    padding: 24px;
  }

  .el-dialog__footer {
    padding: 16px 24px 24px;
    border-top: 1px solid #f0f2f5;
  }
}

// 响应式设计
@media (max-width: 1200px) {
  .flex {
    flex-direction: column;
    gap: 16px;
  }

  .w-64 {
    width: 100%;
  }

  .permission-content {
    height: 400px;
  }
}

@media (max-width: 768px) {
  :deep(.el-dialog) {
    width: 90% !important;
    margin: 5vh auto;
  }

  .role-item {
    .role-actions {
      flex-direction: column;
      gap: 4px;
    }
  }
}
</style>
