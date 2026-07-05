<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElMessageBox,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElTag,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
} from "element-plus";
import {
  getRechargePaymentsApi,
  confirmPaymentOrderApi,
  type RechargePaymentApi,
} from "#/api/core/rechargePayment";
import UserDetailDialog from "#/components/user/UserDetailDialog.vue";

const { t } = useI18n();
const userDetailDialogRef = ref<InstanceType<typeof UserDetailDialog> | null>(
  null,
);

// 表格数据
const tableData = ref<RechargePaymentApi.RechargePaymentItem[]>([]);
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
  trade_no: "",
  gateway: "" as number | string,
  payment_id: "" as number | string,
  account_id: "" as number | string,
  status: "" as number | string,
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 支付类型选项
const gatewayOptions = computed(() => [
  { label: t("depositHistoryOnline.gateway.all"), value: "" },
  { label: t("depositHistoryOnline.gateway.wechat"), value: 1 },
  { label: t("depositHistoryOnline.gateway.alipay"), value: 2 },
  { label: t("depositHistoryOnline.gateway.unionpay"), value: 3 },
  { label: t("depositHistoryOnline.gateway.usdt"), value: 4 },
]);

// 充值状态选项
const statusOptions = computed(() => [
  { label: t("depositHistoryOnline.status.all"), value: "" },
  { label: t("depositHistoryOnline.status.pending"), value: 1 },
  { label: t("depositHistoryOnline.status.success"), value: 2 },
  { label: t("depositHistoryOnline.status.failed"), value: 3 },
  { label: t("depositHistoryOnline.status.cancelled"), value: 4 },
]);

// 状态颜色映射
const statusColorMap: Record<number, string> = {
  1: "warning",
  2: "success",
  3: "danger",
  4: "info",
};

// 获取充值记录列表
async function fetchRechargePayments() {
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
    const params: RechargePaymentApi.RechargePaymentParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || undefined,
      trade_no: searchForm.trade_no || undefined,
      gateway: searchForm.gateway ? Number(searchForm.gateway) : undefined,
      payment_id: searchForm.payment_id
        ? Number(searchForm.payment_id)
        : undefined,
      account_id: searchForm.account_id
        ? Number(searchForm.account_id)
        : undefined,
      status: searchForm.status ? Number(searchForm.status) : undefined,
      start_time: searchForm.start_time || undefined,
      end_time: searchForm.end_time || undefined,
    };

    console.log("fetchRechargePayments - 请求参数:", params);

    const response = await getRechargePaymentsApi(params);

    console.log("fetchRechargePayments - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error) {
    console.error("获取充值记录失败:", error);
    ElMessage.error(t("depositHistoryOnline.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchRechargePayments();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.trade_no = "";
  searchForm.gateway = "";
  searchForm.payment_id = "";
  searchForm.account_id = "";
  searchForm.status = "";
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchRechargePayments();
}

// 导出
function handleExport() {
  ElMessage.info(t("depositHistoryOnline.message.exportInfo"));
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchRechargePayments();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchRechargePayments();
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

// 支付确认
async function handleConfirmPayment(
  row: RechargePaymentApi.RechargePaymentItem
) {
  try {
    await ElMessageBox.confirm(
      t("depositHistoryOnline.dialog.confirmMessage"),
      t("depositHistoryOnline.dialog.confirmTitle"),
      {
        confirmButtonText: t("depositHistoryOnline.dialog.confirm"),
        cancelButtonText: t("depositHistoryOnline.dialog.cancel"),
        type: "info",
      }
    );

    // 调用确认支付接口，确保id为整数
    const id = parseInt(String(row.id), 10);
    await confirmPaymentOrderApi({
      id,
      remark: "手动确认",
    });

    ElMessage.success(t("depositHistoryOnline.message.confirmSuccess"));
    fetchRechargePayments();
  } catch (error: any) {
    if (error !== "cancel") {
      console.error("确认支付失败:", error);
      ElMessage.error(
        error.message || t("depositHistoryOnline.message.confirmFailed")
      );
    }
  }
}

async function handleOpenUserDetail(row: RechargePaymentApi.RechargePaymentItem) {
  await userDetailDialogRef.value?.openByUser({
    userId: row.user_id,
    username: row.username,
  });
}

// 页面加载时获取数据
onMounted(() => {
  fetchRechargePayments();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.gateway")
          }}</span>
          <ElSelect
            v-model="searchForm.gateway"
            :placeholder="t('depositHistoryOnline.search.gatewayPlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in gatewayOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.payment")
          }}</span>
          <ElSelect
            v-model="searchForm.payment_id"
            :placeholder="t('depositHistoryOnline.search.paymentPlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption :label="t('depositHistoryOnline.gateway.all')" value="" />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.account")
          }}</span>
          <ElSelect
            v-model="searchForm.account_id"
            :placeholder="t('depositHistoryOnline.search.accountPlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption :label="t('depositHistoryOnline.gateway.all')" value="" />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.status")
          }}</span>
          <ElSelect
            v-model="searchForm.status"
            :placeholder="t('depositHistoryOnline.search.statusPlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('depositHistoryOnline.search.rangeSeparator')"
            :start-placeholder="t('depositHistoryOnline.search.startTime')"
            :end-placeholder="t('depositHistoryOnline.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 380px"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('depositHistoryOnline.search.usernamePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("depositHistoryOnline.search.tradeNo")
          }}</span>
          <ElInput
            v-model="searchForm.trade_no"
            :placeholder="t('depositHistoryOnline.search.tradeNoPlaceholder')"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <ElButton type="primary" @click="handleSearch">{{
            t("depositHistoryOnline.search.query")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("depositHistoryOnline.search.reset")
          }}</ElButton>
          <ElButton type="success" @click="handleExport">{{
            t("depositHistoryOnline.search.export")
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
          :label="t('depositHistoryOnline.table.tradeNo')"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('depositHistoryOnline.table.username')"
          min-width="120"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span
              class="text-blue-500 cursor-pointer"
              @click="handleOpenUserDetail(row)"
            >
              {{ row.username }}
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="money"
          :label="t('depositHistoryOnline.table.money')"
          min-width="100"
          align="right"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatAmount(row.money) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="gateway_name"
          :label="t('depositHistoryOnline.table.gateway')"
          min-width="100"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="payment_name"
          :label="t('depositHistoryOnline.table.payment')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="domain"
          :label="t('depositHistoryOnline.table.domain')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('depositHistoryOnline.table.createdAt')"
          min-width="160"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="updated_at"
          :label="t('depositHistoryOnline.table.updatedAt')"
          min-width="160"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.updated_at) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="status_name"
          :label="t('depositHistoryOnline.table.status')"
          min-width="100"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <ElTag :type="statusColorMap[row.status] || 'info'" size="small">
              {{ row.status_name || "-" }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('depositHistoryOnline.table.actions')"
          width="100"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton
              v-if="row.status === 1"
              type="primary"
              link
              size="small"
              @click="handleConfirmPayment(row)"
            >
              {{ t("depositHistoryOnline.actions.confirm") }}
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

    <UserDetailDialog ref="userDetailDialogRef" />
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
