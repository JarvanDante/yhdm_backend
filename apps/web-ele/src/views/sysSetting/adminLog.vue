<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElInput,
  ElDatePicker,
} from "element-plus";
import { getAdminLogsApi, type AdminLogApi } from "#/api/core/admin-log";

const { t } = useI18n();

// 表格数据
const tableData = ref<AdminLogApi.AdminLogItem[]>([]);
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
  start: "",
  end: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

function normalizeValue(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (!text || text === "<nil>" || text.toLowerCase() === "null") return "";
  return text;
}

function normalizeLogItem(item: any): AdminLogApi.AdminLogItem {
  return {
    username: normalizeValue(
      item?.username ?? item?.admin_username ?? item?.adminName ?? item?.admin_name,
    ),
    ip: normalizeValue(
      item?.ip ?? item?.client_ip ?? item?.ip_address ?? item?.clientIp,
    ),
    remark: normalizeValue(
      item?.remark ?? item?.content ?? item?.operation ?? item?.message,
    ),
    created_at: normalizeValue(
      item?.created_at ??
        item?.created_at_formatted ??
        item?.createdAt ??
        item?.create_time,
    ),
  };
}

// 获取管理员日志列表
async function fetchAdminLogs() {
  loading.value = true;
  try {
    // 处理日期范围
    if (dateRange.value && dateRange.value.length === 2) {
      searchForm.start = dateRange.value[0] || "";
      searchForm.end = dateRange.value[1] || "";
    } else {
      searchForm.start = "";
      searchForm.end = "";
    }

    // 构建请求参数
    const params: AdminLogApi.AdminLogListParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || "",
      start: searchForm.start || "",
      end: searchForm.end || "",
    };

    console.log("fetchAdminLogs - 请求参数:", params);

    const response = await getAdminLogsApi(params);

    console.log("fetchAdminLogs - 响应数据:", response);

    const list = response?.list ?? response?.data?.list ?? [];
    const count = response?.count ?? response?.data?.count ?? 0;

    tableData.value = Array.isArray(list)
      ? list.map((item) => normalizeLogItem(item))
      : [];
    pagination.total = Number(count) || 0;
  } catch (error) {
    console.error("获取管理员日志失败:", error);
    ElMessage.error(t("adminLog.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchAdminLogs();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.start = "";
  searchForm.end = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchAdminLogs();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchAdminLogs();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchAdminLogs();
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

// 页面加载时获取数据
onMounted(() => {
  fetchAdminLogs();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("adminLog.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('adminLog.search.usernamePlaceholder')"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("adminLog.search.operationTime")
          }}</span>
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('adminLog.search.rangeSeparator')"
            :start-placeholder="t('adminLog.search.startTime')"
            :end-placeholder="t('adminLog.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 360px"
          />
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <ElButton @click="handleReset">{{
            t("adminLog.search.reset")
          }}</ElButton>
          <ElButton type="primary" @click="handleSearch">{{
            t("adminLog.search.query")
          }}</ElButton>
        </div>
      </div>
    </ElCard>

    <!-- 数据表格 -->
    <ElCard shadow="never">
      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn
          :label="t('adminLog.table.username')"
          prop="username"
          width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('adminLog.table.remark')"
          prop="remark"
          min-width="200"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('adminLog.table.ip')"
          prop="ip"
          width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('adminLog.table.createdAt')"
          prop="created_at"
          width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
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
  </div>
</template>

<style scoped lang="scss">
.el-card {
  :deep(.el-card__body) {
    padding: 16px 20px;
  }
}
</style>
