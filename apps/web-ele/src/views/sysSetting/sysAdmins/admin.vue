<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElTag,
  ElDialog,
  ElMessageBox,
  ElDrawer,
  ElInput,
  ElSelect,
  ElOption,
} from "element-plus";
import { useVbenForm } from "#/adapter/form";
import {
  getAdminsApi,
  getRolesApi,
  createAdminApi,
  updateAdminApi,
  deleteAdminApi,
  generateGoogle2FAApi,
  bindGoogle2FAApi,
  type AdminApi,
} from "#/api/core/admin";
import { getAdminLogsApi, type AdminLogApi } from "#/api/core/admin-log";

const { t } = useI18n();

// 表格数据
const tableData = ref<AdminApi.AdminItem[]>([]);
const loading = ref(false);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单数据
const searchForm = reactive({
  username: "",
  status: "" as number | string,
});

// 状态选项
const statusOptions = computed(() => [
  { label: t("admin.status.all"), value: "" },
  { label: t("admin.status.enabled"), value: 1 },
  { label: t("admin.status.disabled"), value: 0 },
]);

// 添加员工弹窗
const addDialogVisible = ref(false);
const addFormLoading = ref(false);
const roleOptions = ref<AdminApi.RoleOption[]>([]);

// 编辑员工弹窗
const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const currentEditAdmin = ref<AdminApi.AdminItem | null>(null);

const google2FADialogVisible = ref(false);
const google2FALoading = ref(false);
const google2FABindLoading = ref(false);
const google2FAData = reactive({
  secret: "",
  qr_url: "",
  code: "",
});

// 操作日志抽屉
const logDrawerVisible = ref(false);
const logTableData = ref<AdminLogApi.AdminLogItem[]>([]);
const logLoading = ref(false);
const currentLogAdmin = ref<AdminApi.AdminItem | null>(null);
const logPagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
});

// 添加员工表单配置
const addFormSchema = computed(() => [
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.usernamePlaceholder"),
      clearable: true,
    },
    fieldName: "username",
    label: t("admin.form.username"),
    help: t("admin.form.usernameHelp"),
    rules: "required",
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.passwordPlaceholder"),
      type: "password",
      showPassword: true,
      clearable: true,
    },
    fieldName: "password",
    label: t("admin.form.password"),
    help: t("admin.form.passwordHelp"),
    rules: "required",
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.nicknamePlaceholder"),
      clearable: true,
    },
    fieldName: "nickname",
    label: t("admin.form.nickname"),
    help: t("admin.form.nicknameHelp"),
    rules: "required",
  },
  {
    component: "Select",
    componentProps: {
      placeholder: t("admin.form.rolePlaceholder"),
      clearable: true,
      options: roleOptions,
    },
    fieldName: "role",
    label: t("admin.form.role"),
    help: t("admin.form.roleHelp"),
    rules: "required",
  },
  {
    component: "RadioGroup",
    componentProps: {
      options: [
        { label: t("admin.form.statusEnabled"), value: 1 },
        { label: t("admin.form.statusDisabled"), value: 0 },
      ],
    },
    defaultValue: 1,
    fieldName: "status",
    label: t("admin.form.accountStatus"),
    rules: "required",
  },
]);

const [AddForm, addFormApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: "w-full",
    },
  },
  layout: "vertical",
  showDefaultActions: false,
  schema: addFormSchema,
  handleSubmit: handleAddSubmit,
});

// 编辑员工表单配置
const editFormSchema = computed(() => [
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.usernamePlaceholder"),
      clearable: true,
      disabled: true,
    },
    fieldName: "username",
    label: t("admin.form.username"),
    rules: "required",
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.passwordPlaceholderEdit"),
      type: "password",
      showPassword: true,
      clearable: true,
    },
    fieldName: "password",
    label: t("admin.form.password"),
    help: t("admin.form.passwordHelp"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("admin.form.nicknamePlaceholder"),
      clearable: true,
    },
    fieldName: "nickname",
    label: t("admin.form.nickname"),
    help: t("admin.form.nicknameHelp"),
    rules: "required",
  },
  {
    component: "Select",
    componentProps: {
      placeholder: t("admin.form.rolePlaceholder"),
      clearable: true,
      options: roleOptions,
    },
    fieldName: "role_id",
    label: t("admin.form.role"),
    help: t("admin.form.roleHelp"),
    rules: "required",
  },
  {
    component: "RadioGroup",
    componentProps: {
      options: [
        { label: t("admin.form.statusEnabled"), value: 1 },
        { label: t("admin.form.statusDisabled"), value: 0 },
      ],
    },
    fieldName: "status",
    label: t("admin.form.accountStatus"),
    rules: "required",
  },
]);

const [EditForm, editFormApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: "w-full",
    },
  },
  layout: "vertical",
  showDefaultActions: false,
  schema: editFormSchema,
  handleSubmit: handleEditSubmit,
});

// 获取角色选项
async function fetchRoles() {
  try {
    const response = await getRolesApi();
    // 如果返回的是包装结构，则取 roles 字段；如果是直接数组，则直接使用
    const roles = Array.isArray(response) ? response : response.roles || [];
    roleOptions.value = roles.map((role) => ({
      label: role.name,
      value: role.id,
    }));
  } catch (error) {
    console.error("获取角色列表失败:", error);
    ElMessage.error(t("admin.message.fetchRolesFailed"));
  }
}

// 获取管理员列表
async function fetchAdmins() {
  loading.value = true;
  try {
    const params: AdminApi.AdminListParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || "",
      status: searchForm.status !== "" ? String(searchForm.status) : "",
    };

    console.log("fetchAdmins - 请求参数:", params);

    const response = await getAdminsApi(params);
    console.log("fetchAdmins - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = (response as any).total ?? response.count ?? 0;
  } catch (error) {
    console.error("获取管理员列表失败:", error);
    ElMessage.error(t("admin.message.fetchAdminsFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchAdmins();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.status = "";
  pagination.current = 1;
  fetchAdmins();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchAdmins();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchAdmins();
}

// 格式化时间
function formatDateTime(dateTime: string) {
  if (!dateTime) return "-";
  return new Date(dateTime).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// 格式化状态
function formatStatus(status: number) {
  return status === 1 ? t("admin.status.enabled") : t("admin.status.disabled");
}

// 操作按钮
function handleAdd() {
  addDialogVisible.value = true;
  fetchRoles(); // 获取角色选项
}


async function handleOpenGoogle2FA() {
  if (!currentEditAdmin.value) {
    ElMessage.error("请先选择要绑定的员工");
    return;
  }
  google2FALoading.value = true;
  try {
    const res = await generateGoogle2FAApi({ id: currentEditAdmin.value.id });
    google2FAData.secret = res.secret || "";
    google2FAData.qr_url = res.qr_url || "";
    google2FAData.code = "";
    google2FADialogVisible.value = true;
  } catch (error: any) {
    ElMessage.error(error.message || "生成谷歌验证码失败");
  } finally {
    google2FALoading.value = false;
  }
}

async function handleBindGoogle2FA() {
  if (!currentEditAdmin.value) return;
  if (!google2FAData.secret || !google2FAData.code) {
    ElMessage.warning("请输入验证码");
    return;
  }
  google2FABindLoading.value = true;
  try {
    const res = await bindGoogle2FAApi({
      id: currentEditAdmin.value.id,
      secret: google2FAData.secret,
      code: google2FAData.code,
    });
    ElMessage.success(res?.message || "绑定成功");
    if (currentEditAdmin.value) {
      currentEditAdmin.value.switch_google2fa = 1;
    }
    google2FADialogVisible.value = false;
  } catch (error: any) {
    ElMessage.error(error.message || "绑定失败");
  } finally {
    google2FABindLoading.value = false;
  }
}

function isGoogle2FABound(admin: any): boolean {
  const v =
    admin?.switch_google2fa ?? admin?.switchGoogle2Fa ?? admin?.switch_google2_fa ?? 0;
  return Number(v) === 1;
}

function handleEdit(row: AdminApi.AdminItem) {
  console.log("编辑管理员:", row);
  currentEditAdmin.value = {
    ...row,
    switch_google2fa: Number(
      (row as any).switch_google2fa ??
        (row as any).switchGoogle2Fa ??
        (row as any).switch_google2_fa ??
        0
    ),
  } as AdminApi.AdminItem;

  // 设置表单初始值
  editFormApi.setValues({
    username: row.username,
    password: "", // 密码留空
    nickname: row.nickname,
    role_id: parseInt(row.role) || 1, // 假设 role 字段包含角色ID
    status: row.status,
  });

  editDialogVisible.value = true;
  fetchRoles(); // 获取角色选项
}

async function handleDelete(row: AdminApi.AdminItem) {
  console.log("删除管理员:", row);

  try {
    await ElMessageBox.confirm(
      t("admin.dialog.deleteConfirm"),
      t("admin.dialog.deleteTitle"),
      {
        confirmButtonText: t("admin.actions.save"),
        cancelButtonText: t("admin.actions.cancel"),
        type: "warning",
        center: true,
      }
    );

    // 显示删除中的loading状态
    loading.value = true;

    // 用户确认删除，调用删除API
    console.log("开始删除管理员，ID:", row.id);
    const response = await deleteAdminApi({ id: row.id });
    console.log("删除API响应:", response);

    // 不管API响应格式如何，只要没有抛出异常就认为删除成功
    ElMessage.success(t("admin.message.deleteSuccess"));

    // 刷新列表
    console.log("开始刷新列表...");
    await fetchAdmins();
    console.log("列表刷新完成");
  } catch (error: any) {
    loading.value = false; // 确保在错误时也关闭loading
    if (error === "cancel") {
      // 用户取消删除
      console.log("用户取消删除");
    } else {
      console.error("删除员工失败:", error);
      ElMessage.error(error.message || t("admin.message.deleteFailed"));
    }
  }
}

function handleResetPassword(row: AdminApi.AdminItem) {
  console.log("重置密码:", row);
  ElMessage.info("重置密码功能待实现");
}

// 查看操作日志
async function handleViewLogs(row: AdminApi.AdminItem) {
  console.log("查看操作日志:", row);
  currentLogAdmin.value = row;
  logDrawerVisible.value = true;
  logPagination.current = 1;
  await fetchAdminLogs();
}

// 获取管理员操作日志
async function fetchAdminLogs() {
  if (!currentLogAdmin.value) return;

  logLoading.value = true;
  try {
    const params: AdminLogApi.AdminLogListParams = {
      page: logPagination.current,
      size: logPagination.pageSize,
      username: currentLogAdmin.value.username,
      start: "", // 不限制开始时间
      end: "", // 不限制结束时间
    };

    console.log("fetchAdminLogs - 请求参数:", params);

    const response = await getAdminLogsApi(params);
    console.log("fetchAdminLogs - 响应数据:", response);

    logTableData.value = response.list || [];
    logPagination.total = response.count || 0;
  } catch (error) {
    console.error("获取操作日志失败:", error);
    ElMessage.error(t("admin.message.fetchLogsFailed"));
  } finally {
    logLoading.value = false;
  }
}

// 日志分页处理
function handleLogSizeChange(size: number) {
  logPagination.pageSize = size;
  logPagination.current = 1;
  fetchAdminLogs();
}

function handleLogCurrentChange(page: number) {
  logPagination.current = page;
  fetchAdminLogs();
}

function handleToggleStatus(row: AdminApi.AdminItem) {
  console.log("切换状态:", row);
  ElMessage.info("状态切换功能待实现");
}

// 添加员工表单提交
async function handleAddSubmit(values: Record<string, any>) {
  console.log("handleAddSubmit 被调用，参数:", values);

  addFormLoading.value = true;
  try {
    // 检查必填字段
    if (
      !values.username ||
      !values.password ||
      !values.nickname ||
      !values.role
    ) {
      console.error("缺少必填字段:", {
        username: values.username,
        password: values.password,
        nickname: values.nickname,
        role: values.role,
      });
      ElMessage.error(t("admin.message.fillComplete"));
      addFormLoading.value = false;
      return;
    }

    const params: AdminApi.CreateAdminParams = {
      username: values.username,
      password: values.password,
      nickname: values.nickname,
      role: values.role,
      status: values.status || 1,
    };

    console.log("创建管理员参数:", params);

    const response = await createAdminApi(params);
    console.log("创建管理员响应:", response);

    ElMessage.success(t("admin.message.addSuccess"));
    addDialogVisible.value = false;
    addFormApi.resetForm();

    // 刷新列表
    fetchAdmins();
  } catch (error: any) {
    console.error("添加员工失败:", error);
    ElMessage.error(error.message || t("admin.message.addFailed"));
  } finally {
    addFormLoading.value = false;
  }
}

// 编辑员工表单提交
async function handleEditSubmit(values: Record<string, any>) {
  console.log("handleEditSubmit 被调用，参数:", values);

  if (!currentEditAdmin.value) {
    ElMessage.error(t("admin.message.notFound"));
    return;
  }

  editFormLoading.value = true;
  try {
    // 检查必填字段
    if (!values.username || !values.nickname || !values.role_id) {
      console.error("缺少必填字段:", {
        username: values.username,
        nickname: values.nickname,
        role_id: values.role_id,
      });
      ElMessage.error(t("admin.message.fillComplete"));
      editFormLoading.value = false;
      return;
    }

    const params: AdminApi.UpdateAdminParams = {
      id: currentEditAdmin.value.id,
      username: values.username,
      nickname: values.nickname,
      role_id: values.role_id,
      status: values.status || 1,
    };

    // 如果密码不为空，则包含密码字段
    if (values.password && values.password.trim() !== "") {
      params.password = values.password;
    }

    console.log("更新管理员参数:", params);

    const response = await updateAdminApi(params);
    console.log("更新管理员响应:", response);

    ElMessage.success(t("admin.message.editSuccess"));
    editDialogVisible.value = false;
    editFormApi.resetForm();
    currentEditAdmin.value = null;

    // 刷新列表
    fetchAdmins();
  } catch (error: any) {
    console.error("编辑员工失败:", error);
    ElMessage.error(error.message || t("admin.message.editFailed"));
  } finally {
    editFormLoading.value = false;
  }
}

// 取消编辑
function handleEditCancel() {
  editDialogVisible.value = false;
  editFormApi.resetForm();
  currentEditAdmin.value = null;
}

// 取消添加
function handleAddCancel() {
  addDialogVisible.value = false;
  addFormApi.resetForm();
}

// 页面加载时获取数据
onMounted(() => {
  fetchAdmins();
  fetchRoles();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("admin.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('admin.search.usernamePlaceholder')"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("admin.search.status")
          }}</span>
          <ElSelect
            v-model="searchForm.status"
            :placeholder="t('admin.search.statusPlaceholder')"
            clearable
            style="width: 150px"
          >
            <ElOption
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <ElButton @click="handleReset">{{
            t("admin.search.reset")
          }}</ElButton>
          <ElButton type="primary" @click="handleSearch">{{
            t("admin.search.query")
          }}</ElButton>
        </div>
      </div>
    </ElCard>

    <!-- 数据表格 -->
    <ElCard shadow="never">
      <template #header>
        <div class="flex items-center justify-end">
          <ElButton type="primary" size="default" @click="handleAdd">
            {{ t("admin.actions.add") }}
          </ElButton>
        </div>
      </template>

      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn
          :label="t('admin.table.id')"
          prop="id"
          width="80"
          align="center"
        />
        <ElTableColumn
          :label="t('admin.table.username')"
          prop="username"
          width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('admin.table.nickname')"
          prop="nickname"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('admin.table.role')"
          prop="role_name"
          width="100"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('admin.table.lastLoginIp')"
          prop="last_login_ip"
          width="140"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('admin.table.lastLoginTime')"
          prop="last_login_time"
          width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.last_login_time) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('admin.table.createdAt')"
          prop="created_at"
          width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('admin.table.status')"
          prop="status"
          width="80"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ formatStatus(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('admin.table.actions')"
          width="200"
          align="center"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton type="primary" size="small" link @click="handleEdit(row)">
              {{ t("admin.actions.edit") }}
            </ElButton>
            <ElButton
              type="danger"
              size="small"
              link
              @click="handleDelete(row)"
            >
              {{ t("admin.actions.delete") }}
            </ElButton>
            <ElButton
              type="info"
              size="small"
              link
              @click="handleViewLogs(row)"
            >
              {{ t("admin.actions.viewLogs") }}
            </ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

      <!-- 分页 -->
      <div class="flex justify-end mt-4">
        <ElPagination
          v-model:current-page="pagination.current"
          v-model:page-size="pagination.pageSize"
          :page-sizes="pagination.pageSizes"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </ElCard>

    <!-- 添加员工弹窗 -->
    <ElDialog
      v-model="addDialogVisible"
      :title="t('admin.dialog.addTitle')"
      width="500px"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
    >
      <div class="add-form-container">
        <AddForm />
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleAddCancel" :disabled="addFormLoading">
            {{ t("admin.actions.cancel") }}
          </ElButton>
          <ElButton
            type="primary"
            :loading="addFormLoading"
            @click="addFormApi.submitForm()"
          >
            {{ t("admin.actions.submit") }}
          </ElButton>
        </div>
      </template>
    </ElDialog>

    <!-- 编辑员工弹窗 -->
    <ElDialog
      v-model="editDialogVisible"
      :title="t('admin.dialog.editTitle')"
      width="500px"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
    >
      <div class="edit-form-container">
        <EditForm />
        <div class="google2fa-inline">
          <template v-if="isGoogle2FABound(currentEditAdmin)">
            <ElTag type="success">Google2FA：已绑定</ElTag>
          </template>
          <template v-else>
            <ElTag type="info">Google2FA：未绑定</ElTag>
            <ElButton
              type="warning"
              plain
              size="small"
              :loading="google2FALoading"
              @click="handleOpenGoogle2FA"
            >
              立即绑定
            </ElButton>
          </template>
        </div>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleEditCancel" :disabled="editFormLoading">
            {{ t("admin.actions.cancel") }}
          </ElButton>
          <ElButton
            type="primary"
            :loading="editFormLoading"
            @click="editFormApi.submitForm()"
          >
            {{ t("admin.actions.save") }}
          </ElButton>
        </div>
      </template>
    </ElDialog>


    <ElDialog
      v-model="google2FADialogVisible"
      title="绑定Google2FA"
      width="480px"
      :close-on-click-modal="false"
    >
      <div class="google2fa-wrap">
        <div class="mb-2 text-sm text-gray-600">请用 Google Authenticator 扫描二维码</div>
        <div class="qr-box" v-if="google2FAData.qr_url">
          <img :src="google2FAData.qr_url" alt="google2fa" style="width: 220px; height: 220px" />
        </div>
        <div class="mt-2 text-xs break-all">Secret: {{ google2FAData.secret }}</div>
        <ElInput
          v-model="google2FAData.code"
          class="mt-3"
          maxlength="6"
          placeholder="请输入6位验证码"
        />
      </div>
      <template #footer>
        <ElButton @click="google2FADialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="google2FABindLoading" @click="handleBindGoogle2FA">确认绑定</ElButton>
      </template>
    </ElDialog>

    <!-- 操作日志抽屉 -->
    <ElDrawer
      v-model="logDrawerVisible"
      :title="`${
        currentLogAdmin?.nickname || currentLogAdmin?.username || ''
      }${t('admin.drawer.logTitle')}`"
      direction="rtl"
      size="45%"
      :close-on-click-modal="true"
    >
      <div class="log-drawer-content">
        <ElTable
          :data="logTableData"
          v-loading="logLoading"
          stripe
          border
          style="width: 100%"
          :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
        >
          <ElTableColumn
            :label="t('admin.drawer.logTime')"
            prop="created_at"
            width="180"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              {{ formatDateTime(row.created_at) }}
            </template>
          </ElTableColumn>
          <ElTableColumn
            :label="t('admin.drawer.logIp')"
            prop="ip"
            width="140"
            show-overflow-tooltip
          />
          <ElTableColumn
            :label="t('admin.drawer.logContent')"
            prop="remark"
            min-width="200"
            show-overflow-tooltip
          />
        </ElTable>

        <!-- 日志分页 -->
        <div class="flex justify-end mt-4">
          <ElPagination
            v-model:current-page="logPagination.current"
            v-model:page-size="logPagination.pageSize"
            :page-sizes="[10, 20, 50, 100]"
            :total="logPagination.total"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="handleLogSizeChange"
            @current-change="handleLogCurrentChange"
          />
        </div>
      </div>
    </ElDrawer>
  </div>
</template>

<style scoped lang="scss">
.el-card {
  :deep(.el-card__body) {
    padding: 16px 20px;
  }
}

// 添加员工表单样式
.add-form-container {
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

    .el-form-item__help {
      color: #909399;
      font-size: 12px;
      line-height: 1.4;
      margin-top: 4px;
    }

    .el-input,
    .el-select {
      width: 100%;

      .el-input__inner,
      .el-select__wrapper {
        border-radius: 6px;
      }
    }

    .el-radio-group {
      .el-radio {
        margin-right: 20px;

        .el-radio__label {
          font-size: 14px;
        }
      }
    }
  }
}

// 编辑员工表单样式
.edit-form-container {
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

    .el-form-item__help {
      color: #909399;
      font-size: 12px;
      line-height: 1.4;
      margin-top: 4px;
    }

    .el-input,
    .el-select {
      width: 100%;

      .el-input__inner,
      .el-select__wrapper {
        border-radius: 6px;
      }

      &.is-disabled {
        .el-input__inner {
          background-color: #f5f7fa;
          color: #909399;
        }
      }
    }

    .el-radio-group {
      .el-radio {
        margin-right: 20px;

        .el-radio__label {
          font-size: 14px;
        }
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
  padding: 12px 20px;
  border-bottom: 1px solid #f0f2f5;
  background: #fafbfc;
}

:deep(.el-card__body) {
  padding: 16px 20px;
}

:deep(.el-table) {
  .el-table__header-wrapper {
    th {
      font-weight: 600;
    }
  }

  .el-table__body-wrapper {
    .el-table__row {
      &:hover {
        background-color: #f5f7fa;
      }
    }
  }
}

:deep(.el-pagination) {
  .el-pagination__total {
    color: #606266;
    font-weight: 400;
  }

  .el-pagination__sizes {
    .el-select {
      .el-input {
        width: 100px;
      }
    }
  }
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
  .search-form-compact {
    :deep(.vben-form) {
      .el-form {
        flex-direction: column;
        align-items: flex-start;
        gap: 16px;
      }

      .el-form-item {
        width: 100%;

        &:last-child {
          margin-left: 0;
          justify-content: flex-end;
        }
      }
    }
  }
}

@media (max-width: 768px) {
  .search-form-compact {
    :deep(.vben-form) {
      .el-form-item__label {
        min-width: 70px;
        font-size: 13px;
      }

      .el-input,
      .el-select {
        width: 100% !important;
      }
    }
  }

  :deep(.el-table) {
    font-size: 12px;
  }

  :deep(.el-pagination) {
    .el-pagination__sizes,
    .el-pagination__jump {
      display: none;
    }
  }

  :deep(.el-dialog) {
    width: 90% !important;
    margin: 5vh auto;
  }
}

// 操作日志抽屉样式
.log-drawer-content {
  padding: 0;

  :deep(.el-table) {
    .el-table__header-wrapper {
      th {
        font-weight: 600;
        background-color: #f5f7fa;
      }
    }

    .el-table__body-wrapper {
      .el-table__row {
        &:hover {
          background-color: #f5f7fa;
        }
      }
    }
  }

  :deep(.el-pagination) {
    .el-pagination__total {
      color: #606266;
      font-weight: 400;
    }

    .el-pagination__sizes {
      .el-select {
        .el-input {
          width: 100px;
        }
      }
    }
  }
}

:deep(.el-drawer) {
  .el-drawer__header {
    padding: 20px 24px 16px;
    border-bottom: 1px solid #f0f2f5;
    margin-bottom: 0;

    .el-drawer__title {
      font-size: 16px;
      font-weight: 600;
      color: #1f2937;
    }
  }

  .el-drawer__body {
    padding: 24px;
  }
}
</style>


<style scoped>
.google2fa-inline {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.google2fa-status {
  font-size: 13px;
}

.google2fa-status.is-bound {
  color: #16a34a;
}

.google2fa-status.not-bound {
  color: #6b7280;
}
</style>
