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
import { getUserLoginLogsApi } from "#/api/core/userLog";
import type { UserLogApi } from "#/api/core/userLog";

const { t } = useI18n();

// 表格数据
const tableData = ref<UserLogApi.UserLoginLogItem[]>([]);
const loading = ref(false);

// 搜索表单
const searchForm = reactive({
  username: "",
  ip: "",
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 页面加载时获取数据
onMounted(() => {
  fetchData();
});

// 获取数据
async function fetchData() {
  loading.value = true;
  try {
    // 处理日期范围
    if (dateRange.value && dateRange.value.length === 2) {
      searchForm.start_time = dateRange.value[0] || "";
      searchForm.end_time = dateRange.value[1] || "";
    } else {
      searchForm.start_time = "";
      searchForm.end_time = "";
    }

    const params: UserLogApi.UserLoginLogParams = {
      username: searchForm.username,
      ip: searchForm.ip,
      start_time: searchForm.start_time,
      end_time: searchForm.end_time,
      page: pagination.current,
      size: pagination.pageSize,
    };

    console.log("请求参数:", params);
    const response = await getUserLoginLogsApi(params);
    console.log("响应数据:", response);

    // 处理响应数据 - 数据可能在 data.list 或 data 中
    const respData = (response as any).data || response;
    tableData.value = respData.list || respData || [];
    pagination.total =
      respData.count ||
      respData.total ||
      (response as any).count ||
      (response as any).total ||
      0;
  } catch (error) {
    console.error("获取数据失败:", error);
    ElMessage.error(t("userLog.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchData();
}

// 重置
function handleReset() {
  searchForm.username = "";
  searchForm.ip = "";
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchData();
}

// 分页大小改变
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchData();
}

// 页码改变
function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchData();
}

// 格式化时间
function formatDateTime(dateTime: string) {
  if (!dateTime) return "-";
  return dateTime;
}
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("userLog.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('userLog.search.usernamePlaceholder')"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("userLog.search.ip")
          }}</span>
          <ElInput
            v-model="searchForm.ip"
            :placeholder="t('userLog.search.ipPlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("userLog.search.operationTime")
          }}</span>
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('userLog.search.rangeSeparator')"
            :start-placeholder="t('userLog.search.startTime')"
            :end-placeholder="t('userLog.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 360px"
          />
        </div>

        <div class="flex items-center gap-2">
          <ElButton @click="handleReset">{{
            t("userLog.search.reset")
          }}</ElButton>
          <ElButton type="primary" @click="handleSearch">{{
            t("userLog.search.submit")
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
        table-layout="auto"
      >
        <ElTableColumn
          prop="username"
          :label="t('userLog.table.username')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="device"
          :label="t('userLog.table.device')"
          min-width="80"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="login_time"
          :label="t('userLog.table.loginTime')"
          min-width="160"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.login_time) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="referer_url"
          :label="t('userLog.table.referer')"
          min-width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="login_url"
          :label="t('userLog.table.loginUrl')"
          min-width="200"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="login_ip"
          :label="t('userLog.table.loginIp')"
          min-width="130"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="login_address"
          :label="t('userLog.table.loginAddress')"
          min-width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="os"
          :label="t('userLog.table.os')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="network"
          :label="t('userLog.table.network')"
          min-width="100"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="browser"
          :label="t('userLog.table.browser')"
          min-width="150"
          show-overflow-tooltip
        />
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
// 搜索表单样式
.el-card {
  :deep(.el-card__body) {
    padding: 16px 20px;
  }
}
</style>
