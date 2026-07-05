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
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
} from "element-plus";
import {
  getRechargeManualApi,
  type RechargeManualApi,
} from "#/api/core/rechargeManual";

const { t } = useI18n();

// 每页条数选项
const pageSizeOptions = computed(() => [
  { label: t("depositHistorySystem.search.pageSizeOptions.10"), value: 10 },
  { label: t("depositHistorySystem.search.pageSizeOptions.20"), value: 20 },
  { label: t("depositHistorySystem.search.pageSizeOptions.50"), value: 50 },
  { label: t("depositHistorySystem.search.pageSizeOptions.100"), value: 100 },
]);

// 表格数据
const tableData = ref<RechargeManualApi.RechargeManualItem[]>([]);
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
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 获取后台加款记录列表
async function fetchRechargeManuals() {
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

    // 构建请求参数
    const params: RechargeManualApi.RechargeManualParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || undefined,
      status: searchForm.status ? Number(searchForm.status) : undefined,
      start_time: searchForm.start_time || undefined,
      end_time: searchForm.end_time || undefined,
    };

    console.log("fetchRechargeManuals - 请求参数:", params);

    const response = await getRechargeManualApi(params);

    console.log("fetchRechargeManuals - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error) {
    console.error("获取后台加款记录失败:", error);
    ElMessage.error(t("depositHistorySystem.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchRechargeManuals();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.status = "";
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchRechargeManuals();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchRechargeManuals();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchRechargeManuals();
}

// 格式化时间
function formatDateTime(dateTime: string) {
  if (!dateTime) return "-";
  return dateTime;
}

// 格式化金额
function formatAmount(amount: number) {
  if (amount === null || amount === undefined) return "0.00";
  return Number(amount).toFixed(2);
}

// 页面加载时获取数据
onMounted(() => {
  fetchRechargeManuals();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('depositHistorySystem.search.rangeSeparator')"
            :start-placeholder="t('depositHistorySystem.search.startTime')"
            :end-placeholder="t('depositHistorySystem.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 380px"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistorySystem.search.pageSize")
          }}</span>
          <ElSelect
            v-model="pagination.pageSize"
            style="width: 100px"
            @change="handleSizeChange"
          >
            <ElOption
              v-for="item in pageSizeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistorySystem.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('depositHistorySystem.search.usernamePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <ElButton type="primary" @click="handleSearch">{{
            t("depositHistorySystem.search.query")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("depositHistorySystem.search.reset")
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
          prop="trade_no"
          :label="t('depositHistorySystem.table.tradeNo')"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="user_id"
          :label="t('depositHistorySystem.table.userId')"
          min-width="80"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('depositHistorySystem.table.username')"
          min-width="120"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="text-blue-500 cursor-pointer">{{ row.username }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="money"
          :label="t('depositHistorySystem.table.money')"
          min-width="100"
          align="right"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatAmount(row.money) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="domain"
          :label="t('depositHistorySystem.table.domain')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="remark"
          :label="t('depositHistorySystem.table.remark')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="admin_name"
          :label="t('depositHistorySystem.table.adminName')"
          min-width="100"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('depositHistorySystem.table.createdAt')"
          min-width="160"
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

:deep(.el-table) {
  .el-table__header-wrapper {
    th {
      font-weight: 600;
    }
  }
}
</style>
