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
  ElDialog,
} from "element-plus";
import {
  getWithdrawManualApi,
  queryUserBalanceApi,
  type WithdrawManualApi,
} from "#/api/core/withdrawManual";

const { t } = useI18n();

// 表格数据
const tableData = ref<WithdrawManualApi.WithdrawManualItem[]>([]);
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
  userId: "" as number | string,
  status: 2 as number | string,
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 用户余额弹窗
const balanceDialogVisible = ref(false);
const balanceLoading = ref(false);
const userBalance = ref<WithdrawManualApi.UserBalanceInfo | null>(null);

// 获取后台提现记录列表
async function fetchWithdrawManuals() {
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
    const params: WithdrawManualApi.WithdrawManualParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: "",
      status: searchForm.status ? Number(searchForm.status) : 2,
      start_time: searchForm.start_time || "",
      end_time: searchForm.end_time || "",
    };

    console.log("fetchWithdrawManuals - 请求参数:", params);

    const response = await getWithdrawManualApi(params);

    console.log("fetchWithdrawManuals - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error) {
    console.error("获取后台提现记录失败:", error);
    ElMessage.error(t("withdrawalHistorySystem.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 查询用户余额
async function handleQueryBalance() {
  if (!searchForm.userId) {
    ElMessage.warning(t("withdrawalHistorySystem.message.userIdRequired"));
    return;
  }

  balanceLoading.value = true;
  balanceDialogVisible.value = true;

  try {
    const response = await queryUserBalanceApi(Number(searchForm.userId));
    userBalance.value = response;
  } catch (error) {
    console.error("查询用户余额失败:", error);
    ElMessage.error(t("withdrawalHistorySystem.message.queryBalanceFailed"));
    balanceDialogVisible.value = false;
  } finally {
    balanceLoading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchWithdrawManuals();
}

// 重置搜索
function handleReset() {
  searchForm.userId = "";
  searchForm.status = 2;
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchWithdrawManuals();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchWithdrawManuals();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchWithdrawManuals();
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

// 关闭余额弹窗
function handleBalanceDialogClose() {
  balanceDialogVisible.value = false;
  userBalance.value = null;
}

// 页面加载时获取数据
onMounted(() => {
  fetchWithdrawManuals();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("withdrawalHistorySystem.search.userId")
          }}</span>
          <ElInput
            v-model="searchForm.userId"
            :placeholder="t('withdrawalHistorySystem.search.userIdPlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleQueryBalance"
          />
          <ElButton type="primary" @click="handleQueryBalance">{{
            t("withdrawalHistorySystem.search.query")
          }}</ElButton>
        </div>

        <div class="flex items-center gap-2">
          <ElButton type="primary" @click="handleSearch">{{
            t("withdrawalHistorySystem.search.search")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("withdrawalHistorySystem.search.reset")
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
          :label="t('withdrawalHistorySystem.table.tradeNo')"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('withdrawalHistorySystem.table.username')"
          min-width="120"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="text-blue-500 cursor-pointer">{{ row.username }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="money"
          :label="t('withdrawalHistorySystem.table.money')"
          min-width="100"
          align="right"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatAmount(row.money) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="remark"
          :label="t('withdrawalHistorySystem.table.remark')"
          min-width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="admin_name"
          :label="t('withdrawalHistorySystem.table.adminName')"
          min-width="100"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('withdrawalHistorySystem.table.createdAt')"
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

    <!-- 用户余额弹窗 -->
    <ElDialog
      v-model="balanceDialogVisible"
      :title="t('withdrawalHistorySystem.dialog.title')"
      width="600px"
      :close-on-click-modal="false"
      @close="handleBalanceDialogClose"
    >
      <div v-loading="balanceLoading" class="balance-content">
        <div class="info-row">
          <span class="label">{{
            t("withdrawalHistorySystem.dialog.username")
          }}</span>
          <span class="value">{{ userBalance?.username || "-" }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{
            t("withdrawalHistorySystem.dialog.balance")
          }}</span>
          <span class="value">{{
            formatAmount(userBalance?.balance || 0)
          }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{
            t("withdrawalHistorySystem.dialog.balanceFrozen")
          }}</span>
          <span class="value">{{
            formatAmount(userBalance?.balance_frozen || 0)
          }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{
            t("withdrawalHistorySystem.dialog.points")
          }}</span>
          <span class="value">{{ userBalance?.points || 0 }}</span>
        </div>
        <div class="info-row">
          <span class="label">{{
            t("withdrawalHistorySystem.dialog.lastUpdateTime")
          }}</span>
          <span class="value">{{ userBalance?.last_update_time || "-" }}</span>
        </div>
      </div>

      <template #footer>
        <ElButton @click="handleBalanceDialogClose">{{
          t("withdrawalHistorySystem.dialog.close")
        }}</ElButton>
      </template>
    </ElDialog>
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

.balance-content {
  padding: 20px 0;

  .info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid #f0f2f5;

    &:last-child {
      border-bottom: none;
    }

    .label {
      color: #606266;
      font-weight: 500;
      min-width: 100px;
    }

    .value {
      color: #303133;
      font-weight: 600;
    }
  }
}
</style>
