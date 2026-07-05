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
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
  ElDialog,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import {
  getWithdrawsApi,
  getWithdrawReviewApi,
  dealWithWithdrawApi,
  type WithdrawApi,
} from "#/api/core/withdraw";
import UserDetailDialog from "#/components/user/UserDetailDialog.vue";

const { t } = useI18n();
const userDetailDialogRef = ref<InstanceType<typeof UserDetailDialog> | null>(
  null,
);

// 表格数据
const tableData = ref<WithdrawApi.WithdrawItem[]>([]);
const loading = ref(false);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单数据
const searchForm = reactive({
  username: "",
  user_id: "" as number | string,
  trade_no: "",
  status: "" as number | string,
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 订单状态选项
const statusOptions = computed(() => [
  { label: t("withdrawalHistoryOnline.status.placeholder"), value: "" },
  { label: t("withdrawalHistoryOnline.status.pending"), value: 1 },
  { label: t("withdrawalHistoryOnline.status.success"), value: 2 },
  { label: t("withdrawalHistoryOnline.status.failed"), value: 3 },
  { label: t("withdrawalHistoryOnline.status.cancelled"), value: 4 },
]);

// 状态颜色映射
const statusColorMap: Record<number, string> = {
  1: "warning", // 待处理 - 黄色
  2: "primary", // 处理中 - 蓝色
  3: "success", // 成功 - 绿色
  4: "danger", // 失败 - 红色
};

// 审核弹窗相关
const reviewDialogVisible = ref(false);
const reviewLoading = ref(false);
const reviewSubmitting = ref(false);
const currentReviewItem = ref<WithdrawApi.WithdrawItem | null>(null);
const reviewDetail = ref<WithdrawApi.WithdrawReviewDetail | null>(null);
const reviewForm = reactive({
  action: 2, // 1: 通过, 2: 拒绝
  remark: "",
});

// 获取提现记录列表
async function fetchWithdraws() {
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
    const params: WithdrawApi.WithdrawParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || "",
      user_id: searchForm.user_id ? Number(searchForm.user_id) : undefined,
      status: searchForm.status ? Number(searchForm.status) : 0,
      trade_no: searchForm.trade_no || "",
      domain: "",
      start_time: searchForm.start_time || "",
      end_time: searchForm.end_time || "",
    };

    console.log("fetchWithdraws - 请求参数:", params);

    const response = await getWithdrawsApi(params);

    console.log("fetchWithdraws - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error) {
    console.error("获取提现记录失败:", error);
    ElMessage.error(t("withdrawalHistoryOnline.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchWithdraws();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.user_id = "";
  searchForm.trade_no = "";
  searchForm.status = "";
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchWithdraws();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchWithdraws();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchWithdraws();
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

// 格式化卡号（太长省略）
function formatCardNo(cardNo: string | undefined) {
  if (!cardNo) return "-";
  if (cardNo.length <= 8) return cardNo;
  return cardNo.substring(0, 4) + "****" + cardNo.substring(cardNo.length - 4);
}

// 打开审核弹窗
async function handleReview(row: WithdrawApi.WithdrawItem) {
  currentReviewItem.value = row;
  reviewDialogVisible.value = true;
  reviewLoading.value = true;
  reviewForm.action = 2;
  reviewForm.remark = "";

  try {
    const response = await getWithdrawReviewApi(parseInt(String(row.id), 10));
    reviewDetail.value = response;
  } catch (error) {
    console.error("获取审核详情失败:", error);
    ElMessage.error(t("withdrawReview.messages.fetchDetailFailed"));
  } finally {
    reviewLoading.value = false;
  }
}

// 提交审核
async function handleReviewSubmit() {
  if (!currentReviewItem.value) return;

  // 拒绝时必须填写拒绝原因
  if (reviewForm.action === 2 && !reviewForm.remark.trim()) {
    ElMessage.warning(t("withdrawReview.decision.rejectReasonRequired"));
    return;
  }

  reviewSubmitting.value = true;
  try {
    const response = await dealWithWithdrawApi({
      id: parseInt(String(currentReviewItem.value.id), 10),
      type: reviewForm.action === 1 ? 1 : 0, // 通过: 1, 拒绝: 0
      fee: 0,
      remark: reviewForm.action === 1 ? "人工通过" : reviewForm.remark,
    });

    // 根据后端返回的 success 和 message 显示提示
    if (response.success) {
      ElMessage.success(
        response.message || t("withdrawReview.messages.reviewSuccess"),
      );
      reviewDialogVisible.value = false;
      fetchWithdraws();
    } else {
      ElMessage.error(
        response.message || t("withdrawReview.messages.reviewFailed"),
      );
    }
  } catch (error: any) {
    console.error("审核失败:", error);
    ElMessage.error(error.message || t("withdrawReview.messages.reviewFailed"));
  } finally {
    reviewSubmitting.value = false;
  }
}

// 关闭审核弹窗
function handleReviewClose() {
  reviewDialogVisible.value = false;
  currentReviewItem.value = null;
  reviewDetail.value = null;
}

// 获取金额颜色类
function getAmountColorClass() {
  if (!reviewDetail.value) return "";

  const withdrawAmount = reviewDetail.value.withdraw_amount || 0;
  const currentBalance = reviewDetail.value.current_balance || 0;
  const frozenBalance = reviewDetail.value.frozen_balance || 0;
  const totalBalance = currentBalance + frozenBalance;

  // 提现金额 > (当前余额 + 冻结余额) → 红色
  if (withdrawAmount > totalBalance) {
    return "text-red-600";
  }

  // 提现金额过大（超过总余额的80%）→ 黄色提醒
  if (withdrawAmount > totalBalance * 0.8) {
    return "text-yellow-600";
  }

  // 正常 → 绿色
  return "text-green-600";
}

// 是否显示金额警告
function showAmountWarning() {
  if (!reviewDetail.value) return false;

  const withdrawAmount = reviewDetail.value.withdraw_amount || 0;
  const currentBalance = reviewDetail.value.current_balance || 0;
  const frozenBalance = reviewDetail.value.frozen_balance || 0;
  const totalBalance = currentBalance + frozenBalance;

  return withdrawAmount > totalBalance * 0.8;
}

// 获取警告类名
function getWarningClass() {
  if (!reviewDetail.value) return "";

  const withdrawAmount = reviewDetail.value.withdraw_amount || 0;
  const currentBalance = reviewDetail.value.current_balance || 0;
  const frozenBalance = reviewDetail.value.frozen_balance || 0;
  const totalBalance = currentBalance + frozenBalance;

  if (withdrawAmount > totalBalance) {
    return "warning-danger";
  }

  return "warning-warning";
}

// 获取警告信息
function getWarningMessage() {
  if (!reviewDetail.value) return "";

  const withdrawAmount = reviewDetail.value.withdraw_amount || 0;
  const currentBalance = reviewDetail.value.current_balance || 0;
  const frozenBalance = reviewDetail.value.frozen_balance || 0;
  const totalBalance = currentBalance + frozenBalance;

  if (withdrawAmount > totalBalance) {
    return t("withdrawReview.warnings.amountExceedBalance");
  }

  if (withdrawAmount > totalBalance * 0.8) {
    const percent = Math.round((withdrawAmount / totalBalance) * 100);
    return t("withdrawReview.warnings.amountTooLarge", { percent });
  }

  return "";
}

async function handleOpenUserDetail(row: WithdrawApi.WithdrawItem) {
  await userDetailDialogRef.value?.openByUser({
    userId: row.user_id,
    username: row.username,
  });
}

// 判断流水是否达标
function isFlowCompleted() {
  if (!reviewDetail.value) return false;

  const remainingFlow = reviewDetail.value.remaining_flow || 0;
  return remainingFlow <= 0;
}

// 判断是否为新用户（注册时间小于1天）
function isNewUser() {
  if (!reviewDetail.value || !reviewDetail.value.register_time) return false;

  const registerTime = new Date(reviewDetail.value.register_time).getTime();
  const now = new Date().getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;

  return now - registerTime < oneDayMs;
}

// 判断今日充值是否等于今日提现
function isSameAmountRechargeWithdraw() {
  if (!reviewDetail.value) return false;

  const todayRecharge = reviewDetail.value.today_recharge || 0;
  const todayWithdraw = reviewDetail.value.today_withdraw || 0;

  // 都大于0且相等
  return (
    todayRecharge > 0 &&
    todayWithdraw > 0 &&
    Math.abs(todayRecharge - todayWithdraw) < 0.01
  );
}

// 判断是否有风险警告
function hasRiskWarning() {
  return isNewUser() || isSameAmountRechargeWithdraw();
}

// 页面加载时获取数据
onMounted(() => {
  fetchWithdraws();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("withdrawalHistoryOnline.search.userId")
          }}</span>
          <ElInput
            v-model="searchForm.user_id"
            :placeholder="t('withdrawalHistoryOnline.search.userIdPlaceholder')"
            clearable
            style="width: 140px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("withdrawalHistoryOnline.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="
              t('withdrawalHistoryOnline.search.usernamePlaceholder')
            "
            clearable
            style="width: 140px"
            @keyup.enter="handleSearch"
          />
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-4 mt-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("withdrawalHistoryOnline.search.tradeNo")
          }}</span>
          <ElInput
            v-model="searchForm.trade_no"
            :placeholder="
              t('withdrawalHistoryOnline.search.tradeNoPlaceholder')
            "
            clearable
            style="width: 140px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("withdrawalHistoryOnline.search.status")
          }}</span>
          <ElSelect
            v-model="searchForm.status"
            :placeholder="t('withdrawalHistoryOnline.search.statusPlaceholder')"
            clearable
            style="width: 140px"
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
            :range-separator="
              t('withdrawalHistoryOnline.search.rangeSeparator')
            "
            :start-placeholder="t('withdrawalHistoryOnline.search.startTime')"
            :end-placeholder="t('withdrawalHistoryOnline.search.endTime')"
            format="YYYY/MM/DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 380px"
          />
        </div>

        <div class="flex items-center gap-2">
          <ElButton type="primary" @click="handleSearch">{{
            t("withdrawalHistoryOnline.search.search")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("withdrawalHistoryOnline.search.reset")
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
          :label="t('withdrawalHistoryOnline.table.tradeNo')"
          min-width="220"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="user_id"
          :label="t('withdrawalHistoryOnline.table.userId')"
          min-width="80"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('withdrawalHistoryOnline.table.username')"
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
          :label="t('withdrawalHistoryOnline.table.money')"
          min-width="100"
          align="right"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatAmount(row.money) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="created_at"
          :label="t('withdrawalHistoryOnline.table.createdAt')"
          min-width="160"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="updated_at"
          :label="t('withdrawalHistoryOnline.table.updatedAt')"
          min-width="160"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.updated_at) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="remark"
          :label="t('withdrawalHistoryOnline.table.remark')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="status_name"
          :label="t('withdrawalHistoryOnline.table.status')"
          min-width="100"
          align="center"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <ElTag :type="statusColorMap[row.status] || 'info'" size="small">
              {{ row.status_name || "-" }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('withdrawalHistoryOnline.table.actions')"
          width="100"
          align="center"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton
              v-if="row.status === 1"
              type="primary"
              link
              size="small"
              @click="handleReview(row)"
            >
              {{ t("withdrawalHistoryOnline.actions.review") }}
            </ElButton>
            <span v-else>-</span>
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

    <!-- 审核弹窗 -->
    <ElDialog
      v-model="reviewDialogVisible"
      :title="`${t('withdrawReview.title')} - ${reviewDetail?.username || ''}`"
      width="1200px"
      top="5vh"
      :close-on-click-modal="false"
      @close="handleReviewClose"
    >
      <div v-loading="reviewLoading" class="review-content">
        <div class="review-panels">
          <!-- 第一块：提现核心信息 -->
          <div class="review-panel">
            <div class="panel-title">
              📌 {{ t("withdrawReview.withdrawInfo.title") }}
            </div>
            <div class="panel-body">
              <div class="info-row">
                <span class="label"
                  >👤 {{ t("withdrawReview.withdrawInfo.userId") }}</span
                >
                <span class="value">{{ reviewDetail?.user_id || "-" }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >👤 {{ t("withdrawReview.withdrawInfo.username") }}</span
                >
                <span class="value">{{ reviewDetail?.username || "-" }}</span>
              </div>
              <div class="info-row highlight-row">
                <span class="label"
                  >💰
                  {{ t("withdrawReview.withdrawInfo.withdrawAmount") }}</span
                >
                <span class="value amount-large amount-danger">{{
                  formatAmount(reviewDetail?.withdraw_amount || 0)
                }}</span>
              </div>
              <div
                v-if="showAmountWarning()"
                class="warning-tip"
                :class="getWarningClass()"
              >
                {{ getWarningMessage() }}
              </div>
              <div class="info-row">
                <span class="label"
                  >💳 {{ t("withdrawReview.withdrawInfo.bankCard") }}</span
                >
                <span class="value" :title="reviewDetail?.card_no">{{
                  reviewDetail?.bank_card_masked || "-"
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >🕒 {{ t("withdrawReview.withdrawInfo.applyTime") }}</span
                >
                <span class="value">{{
                  formatDateTime(reviewDetail?.apply_time || "")
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >💵
                  {{ t("withdrawReview.withdrawInfo.currentBalance") }}</span
                >
                <span class="value">{{
                  formatAmount(reviewDetail?.current_balance || 0)
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >❄️ {{ t("withdrawReview.withdrawInfo.frozenBalance") }}</span
                >
                <span class="value">{{
                  formatAmount(reviewDetail?.frozen_balance || 0)
                }}</span>
              </div>
            </div>
          </div>

          <!-- 第二块：资金合规与流水 -->
          <div class="review-panel">
            <div class="panel-title">
              📊 {{ t("withdrawReview.fundCompliance.title") }}
              <span
                class="flow-status-badge"
                :class="isFlowCompleted() ? 'badge-success' : 'badge-danger'"
              >
                {{
                  isFlowCompleted()
                    ? `✔ ${t("withdrawReview.fundCompliance.flowCompleted")}`
                    : `❌ ${t("withdrawReview.fundCompliance.flowNotCompleted")}`
                }}
              </span>
            </div>
            <div class="panel-body">
              <div class="indicator-grid">
                <div class="indicator-card">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.totalRecharge") }}
                  </div>
                  <div class="indicator-value">
                    {{ formatAmount(reviewDetail?.total_recharge || 0) }}
                  </div>
                </div>
                <div class="indicator-card">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.validBet") }}
                  </div>
                  <div class="indicator-value">
                    {{ formatAmount(reviewDetail?.valid_bet || 0) }}
                  </div>
                </div>
                <div class="indicator-card">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.requiredFlow") }}
                  </div>
                  <div class="indicator-value">
                    {{ formatAmount(reviewDetail?.required_flow || 0) }}
                  </div>
                </div>
                <div class="indicator-card highlight-danger">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.remainingFlow") }}
                  </div>
                  <div class="indicator-value text-danger">
                    {{ formatAmount(reviewDetail?.remaining_flow || 0) }}
                  </div>
                </div>
                <div class="indicator-card">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.todayRecharge") }}
                  </div>
                  <div class="indicator-value">
                    {{ formatAmount(reviewDetail?.today_recharge || 0) }}
                  </div>
                </div>
                <div class="indicator-card">
                  <div class="indicator-label">
                    {{ t("withdrawReview.fundCompliance.todayWithdraw") }}
                  </div>
                  <div class="indicator-value">
                    {{ formatAmount(reviewDetail?.today_withdraw || 0) }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 第三块：扩展信息 -->
          <div class="review-panel">
            <div class="panel-title">
              📋 {{ t("withdrawReview.extendedInfo.title") }}
            </div>
            <div class="panel-body">
              <!-- 风险提醒 -->
              <div v-if="hasRiskWarning()" class="risk-warnings">
                <div
                  v-if="isNewUser()"
                  class="risk-warning-item warning-yellow"
                >
                  ⚡ {{ t("withdrawReview.warnings.newUser") }}
                </div>
                <div
                  v-if="isSameAmountRechargeWithdraw()"
                  class="risk-warning-item warning-yellow"
                >
                  ⚡ {{ t("withdrawReview.warnings.suspectedMoneyLaundering") }}
                </div>
              </div>

              <!-- 扩展指标 -->
              <div class="info-row">
                <span class="label"
                  >📅 {{ t("withdrawReview.extendedInfo.registerTime") }}</span
                >
                <span class="value" :class="{ 'text-warning': isNewUser() }">{{
                  formatDateTime(reviewDetail?.register_time || "")
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >🌐 {{ t("withdrawReview.extendedInfo.registerIp") }}</span
                >
                <span class="value">{{
                  reviewDetail?.register_ip || "-"
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >👑 {{ t("withdrawReview.extendedInfo.vipLevel") }}</span
                >
                <span class="value">{{ reviewDetail?.vip_level || 0 }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >📊
                  {{
                    t("withdrawReview.extendedInfo.totalWithdrawCount")
                  }}</span
                >
                <span class="value">{{
                  reviewDetail?.total_withdraw_count || 0
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >💰 {{ t("withdrawReview.extendedInfo.totalWinLose") }}</span
                >
                <span class="value">{{
                  formatAmount(reviewDetail?.total_win_lose || 0)
                }}</span>
              </div>
              <div class="info-row">
                <span class="label"
                  >🎲
                  {{ t("withdrawReview.extendedInfo.totalBetMultiple") }}</span
                >
                <span class="value">{{
                  reviewDetail?.total_bet_multiple || 0
                }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 审核操作 -->
        <div class="review-action">
          <div class="action-radio-group">
            <span class="action-label"
              >{{ t("withdrawReview.decision.label") }}：</span
            >
            <ElRadioGroup v-model="reviewForm.action" size="default">
              <ElRadio :value="1" border>
                <span class="radio-content">
                  <span class="radio-icon success">✓</span>
                  <span class="radio-text">{{
                    t("withdrawReview.decision.approve")
                  }}</span>
                </span>
              </ElRadio>
              <ElRadio :value="2" border>
                <span class="radio-content">
                  <span class="radio-icon danger">✕</span>
                  <span class="radio-text">{{
                    t("withdrawReview.decision.reject")
                  }}</span>
                </span>
              </ElRadio>
            </ElRadioGroup>
          </div>

          <transition name="slide-fade">
            <div v-if="reviewForm.action === 2" class="reject-reason-box">
              <div class="reject-reason-label">
                <span class="label-icon">📝</span>
                <span class="label-text">{{
                  t("withdrawReview.decision.rejectReasonLabel")
                }}</span>
                <span class="label-required">*</span>
              </div>
              <ElInput
                v-model="reviewForm.remark"
                type="textarea"
                :rows="2"
                :placeholder="
                  t('withdrawReview.decision.rejectReasonPlaceholder')
                "
                maxlength="200"
                show-word-limit
                class="reject-reason-input"
              />
            </div>
          </transition>
        </div>
      </div>

      <template #footer>
        <ElButton @click="handleReviewClose">{{
          t("withdrawReview.actions.cancel")
        }}</ElButton>
        <ElButton
          type="primary"
          :loading="reviewSubmitting"
          @click="handleReviewSubmit"
        >
          {{ t("withdrawReview.actions.confirm") }}
        </ElButton>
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

.review-content {
  max-height: 70vh;
  overflow-y: auto;

  .review-panels {
    display: flex;
    gap: 16px;
    margin-bottom: 20px;
  }

  .review-panel {
    flex: 1;
    border: 1px solid #409eff;
    border-radius: 4px;

    .panel-title {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 12px 16px;
      font-weight: 600;
      color: #ffffff;
      border-bottom: 1px solid #e4e7ed;
      text-align: center;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;

      .flow-status-badge {
        padding: 4px 12px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 600;

        &.badge-success {
          background: #67c23a;
          color: #ffffff;
        }

        &.badge-danger {
          background: #f56c6c;
          color: #ffffff;
        }
      }
    }

    .panel-body {
      padding: 12px 16px;
    }

    .risk-warnings {
      margin-bottom: 16px;
    }

    .risk-warning-item {
      padding: 10px 12px;
      border-radius: 4px;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 8px;
      display: flex;
      align-items: center;

      &:last-child {
        margin-bottom: 0;
      }

      &.warning-yellow {
        background: #fdf6ec;
        color: #e6a23c;
        border: 1px solid #faecd8;
      }
    }

    .indicator-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }

    .indicator-card {
      background: #f8f9fa;
      border: 1px solid #e4e7ed;
      border-radius: 6px;
      padding: 12px;
      text-align: center;
      transition: all 0.3s;

      &:hover {
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        transform: translateY(-2px);
      }

      &.highlight-danger {
        background: #fef0f0;
        border-color: #fde2e2;
      }

      .indicator-label {
        font-size: 12px;
        color: #909399;
        margin-bottom: 8px;
        font-weight: 500;
      }

      .indicator-value {
        font-size: 18px;
        color: #303133;
        font-weight: 700;

        &.text-danger {
          color: #f56c6c !important;
        }
      }
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #f0f2f5;

      &:last-child {
        border-bottom: none;
      }

      &.highlight-row {
        background: #f8f9fa;
        padding: 12px 8px;
        margin: 0 -8px;
        border-radius: 4px;
      }

      .label {
        color: #606266;
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
      }

      .value {
        color: #303133;
        font-size: 13px;
        font-weight: 600;
        text-align: right;
        word-break: break-all;

        &.amount-large {
          font-size: 20px;
          font-weight: 700;
        }

        &.amount-danger {
          color: #f56c6c !important;
        }

        &.text-warning {
          color: #e6a23c !important;
        }
      }
    }

    .warning-tip {
      margin: 8px 0;
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      display: flex;
      align-items: center;

      &.warning-danger {
        background: #fef0f0;
        color: #f56c6c;
        border: 1px solid #fde2e2;
      }

      &.warning-warning {
        background: #fdf6ec;
        color: #e6a23c;
        border: 1px solid #faecd8;
      }
    }
  }

  .review-action {
    margin-top: 20px;

    .action-radio-group {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;

      .action-label {
        font-size: 14px;
        font-weight: 600;
        color: #303133;
      }

      :deep(.el-radio-group) {
        display: flex;
        gap: 12px;
      }

      :deep(.el-radio) {
        margin-right: 0;

        &.is-bordered {
          padding: 8px 16px;
          border-radius: 4px;
          transition: all 0.2s;

          &:hover {
            transform: translateY(-1px);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          }

          &.is-checked {
            border-width: 2px;
          }
        }

        .radio-content {
          display: flex;
          align-items: center;
          gap: 6px;

          .radio-icon {
            font-size: 16px;
            font-weight: bold;

            &.success {
              color: #67c23a;
            }

            &.danger {
              color: #f56c6c;
            }
          }

          .radio-text {
            font-size: 14px;
            font-weight: 500;
          }
        }
      }
    }

    .reject-reason-box {
      background: #fef0f0;
      border: 2px solid #fde2e2;
      border-radius: 8px;
      padding: 16px;

      .reject-reason-label {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 12px;

        .label-icon {
          font-size: 16px;
        }

        .label-text {
          font-size: 14px;
          font-weight: 600;
          color: #303133;
        }

        .label-required {
          color: #f56c6c;
          font-size: 14px;
        }
      }

      .reject-reason-input {
        :deep(.el-textarea__inner) {
          border-radius: 6px;
          border: 2px solid #fde2e2;
          background: #ffffff;
          transition: all 0.3s;

          &:focus {
            border-color: #f56c6c;
            box-shadow: 0 0 0 3px rgba(245, 108, 108, 0.1);
          }
        }
      }
    }

    // 过渡动画
    .slide-fade-enter-active {
      transition: all 0.3s ease;
    }

    .slide-fade-leave-active {
      transition: all 0.3s ease;
    }

    .slide-fade-enter-from {
      transform: translateY(-10px);
      opacity: 0;
    }

    .slide-fade-leave-to {
      transform: translateY(-10px);
      opacity: 0;
    }
  }
}
</style>
