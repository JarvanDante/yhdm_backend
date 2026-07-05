<script lang="ts" setup>
import { computed, onMounted, ref } from "vue";
import { ElButton, ElMessage, ElTag } from "element-plus";

import { requestClient } from "#/api/request";
import { getRechargePaymentsApi } from "#/api/core/rechargePayment";
import { getUserLoginLogsApi } from "#/api/core/userLog";
import { getWithdrawsApi } from "#/api/core/withdraw";

interface ReportData {
  new_register_users: number;
  recharge_users: number;
  first_deposit_users: number;
  first_deposit_amount: number;
  valid_bet_amount: number;
  net_amount: number;
  deposit_total: number;
  withdraw_total: number;
  bonus_total: number;
  rebate_total: number;
  deposit_success_orders: number;
  deposit_orders: number;
  deposit_success_rate: number;
}

interface TodayMetrics {
  deposit_total: number;
  withdraw_total: number;
  net_in_amount: number;
  valid_bet_amount: number;
  bonus_total: number;
  rebate_total: number;
  new_register_users: number;
  first_deposit_users: number;
  recharge_users: number;
  active_users: number;
  deposit_success_rate: number;
}

interface RiskMetrics {
  pending_withdraw_count: number;
  abnormal_order_count: number;
}

interface MetricCard {
  key: string;
  label: string;
  value: string;
  unit: string;
  tone?: "danger" | "good" | "neutral" | "warn";
}

const loading = ref(false);
const lastUpdated = ref("-");
const rangeText = ref("-");

const todayMetrics = ref<TodayMetrics>({
  deposit_total: 0,
  withdraw_total: 0,
  net_in_amount: 0,
  valid_bet_amount: 0,
  bonus_total: 0,
  rebate_total: 0,
  new_register_users: 0,
  first_deposit_users: 0,
  recharge_users: 0,
  active_users: 0,
  deposit_success_rate: 0,
});

const riskMetrics = ref<RiskMetrics>({
  pending_withdraw_count: 0,
  abnormal_order_count: 0,
});

function pad(num: number) {
  return num.toString().padStart(2, "0");
}

function formatDateTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatCount(value: number) {
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(
    Number(value || 0),
  );
}

function formatRate(value: number) {
  return `${Number(value || 0).toFixed(2)}`;
}

function parseCount(response: any) {
  const payload = response?.data ?? response ?? {};
  const candidate =
    payload?.count ??
    payload?.total ??
    payload?.total_count ??
    response?.count ??
    response?.total ??
    response?.total_count;
  if (Number.isFinite(Number(candidate))) {
    return Number(candidate);
  }
  if (Array.isArray(payload?.list)) {
    return payload.list.length;
  }
  if (Array.isArray(payload?.data)) {
    return payload.data.length;
  }
  return 0;
}

function parseUserLogList(response: any) {
  const payload = response?.data ?? response ?? {};
  if (Array.isArray(payload?.data)) {
    return payload.data;
  }
  if (Array.isArray(payload?.list)) {
    return payload.list;
  }
  if (Array.isArray(response?.data)) {
    return response.data;
  }
  return [];
}

function createEmptyReport(): ReportData {
  return {
    new_register_users: 0,
    recharge_users: 0,
    first_deposit_users: 0,
    first_deposit_amount: 0,
    valid_bet_amount: 0,
    net_amount: 0,
    deposit_total: 0,
    withdraw_total: 0,
    bonus_total: 0,
    rebate_total: 0,
    deposit_success_orders: 0,
    deposit_orders: 0,
    deposit_success_rate: 0,
  };
}

async function fetchGlobalReport(
  start_time: string,
  end_time: string,
): Promise<ReportData> {
  try {
    const response = await requestClient.get<ReportData>("/balance/global-report", {
      params: { start_time, end_time },
    });
    return {
      ...createEmptyReport(),
      ...(response || {}),
    };
  } catch (error) {
    console.warn("获取全局报表失败:", error);
    return createEmptyReport();
  }
}

async function fetchRechargeCountByStatus(
  status: number,
  start_time: string,
  end_time: string,
) {
  try {
    const response = await getRechargePaymentsApi({
      status,
      page: 1,
      size: 1,
      start_time,
      end_time,
    });
    return parseCount(response);
  } catch (error) {
    console.warn("获取充值统计失败:", error);
    return 0;
  }
}

async function fetchWithdrawCountByStatus(
  status: number,
  start_time: string,
  end_time: string,
) {
  try {
    const response = await getWithdrawsApi({
      status,
      page: 1,
      size: 1,
      start_time,
      end_time,
    });
    return parseCount(response);
  } catch (error) {
    console.warn("获取提现统计失败:", error);
    return 0;
  }
}

async function fetchPendingWithdrawCount(start_time: string, end_time: string) {
  const [pendingStatus1, pendingStatus2] = await Promise.all([
    fetchWithdrawCountByStatus(1, start_time, end_time),
    fetchWithdrawCountByStatus(2, start_time, end_time),
  ]);
  return pendingStatus1 + pendingStatus2;
}

async function fetchActiveUsersByLogin(start_time: string, end_time: string) {
  const uniqueUsers = new Set<string>();
  const size = 200;
  const maxPages = 20;

  try {
    for (let page = 1; page <= maxPages; page += 1) {
      const response = await getUserLoginLogsApi({
        username: "",
        ip: "",
        start_time,
        end_time,
        page,
        size,
      });

      const rows = parseUserLogList(response);
      rows.forEach((item: any) => {
        const username = String(item?.username || "").trim();
        if (username) {
          uniqueUsers.add(username);
        }
      });

      if (rows.length < size) {
        break;
      }
    }
  } catch (error) {
    console.warn("获取活跃用户失败:", error);
    return 0;
  }

  return uniqueUsers.size;
}

const fundCards = computed<MetricCard[]>(() => [
  {
    key: "deposit_total",
    label: "今日充值",
    value: formatAmount(todayMetrics.value.deposit_total),
    unit: "元",
  },
  {
    key: "withdraw_total",
    label: "今日提现",
    value: formatAmount(todayMetrics.value.withdraw_total),
    unit: "元",
  },
  {
    key: "net_in_amount",
    label: "今日净入金",
    value: formatAmount(todayMetrics.value.net_in_amount),
    unit: "元",
    tone:
      todayMetrics.value.net_in_amount > 0
        ? "good"
        : todayMetrics.value.net_in_amount < 0
          ? "danger"
          : "neutral",
  },
  {
    key: "valid_bet_amount",
    label: "今日有效投注",
    value: formatAmount(todayMetrics.value.valid_bet_amount),
    unit: "元",
  },
  {
    key: "bonus_total",
    label: "今日红利",
    value: formatAmount(todayMetrics.value.bonus_total),
    unit: "元",
  },
]);

const userCards = computed<MetricCard[]>(() => [
  {
    key: "new_register_users",
    label: "新增用户",
    value: formatCount(todayMetrics.value.new_register_users),
    unit: "人",
  },
  {
    key: "first_deposit_users",
    label: "首充人数",
    value: formatCount(todayMetrics.value.first_deposit_users),
    unit: "人",
  },
  {
    key: "recharge_users",
    label: "充值人数",
    value: formatCount(todayMetrics.value.recharge_users),
    unit: "人",
  },
  {
    key: "active_users",
    label: "活跃用户",
    value: formatCount(todayMetrics.value.active_users),
    unit: "人",
  },
  {
    key: "deposit_success_rate",
    label: "充值成功率",
    value: formatRate(todayMetrics.value.deposit_success_rate),
    unit: "%",
    tone:
      todayMetrics.value.deposit_success_rate >= 90
        ? "good"
        : todayMetrics.value.deposit_success_rate >= 70
          ? "warn"
          : "danger",
  },
]);

const riskCards = computed<MetricCard[]>(() => [
  {
    key: "pending_withdraw",
    label: "待审核提现",
    value: formatCount(riskMetrics.value.pending_withdraw_count),
    unit: "笔",
    tone: riskMetrics.value.pending_withdraw_count > 0 ? "warn" : "neutral",
  },
  {
    key: "abnormal_orders",
    label: "异常订单",
    value: formatCount(riskMetrics.value.abnormal_order_count),
    unit: "笔",
    tone: riskMetrics.value.abnormal_order_count > 0 ? "danger" : "neutral",
  },
]);

async function fetchDashboardData() {
  loading.value = true;
  const now = new Date();
  const dayStart = startOfDay(now);

  const nowText = formatDateTime(now);
  const dayStartText = formatDateTime(dayStart);
  rangeText.value = `${dayStartText} ~ ${nowText}`;

  try {
    const [
      todayReport,
      rechargeFailToday,
      withdrawFailToday,
      pendingWithdrawToday,
      activeUsersToday,
    ] = await Promise.all([
      fetchGlobalReport(dayStartText, nowText),
      fetchRechargeCountByStatus(4, dayStartText, nowText),
      fetchWithdrawCountByStatus(4, dayStartText, nowText),
      fetchPendingWithdrawCount(dayStartText, nowText),
      fetchActiveUsersByLogin(dayStartText, nowText),
    ]);

    todayMetrics.value = {
      deposit_total: todayReport.deposit_total || 0,
      withdraw_total: todayReport.withdraw_total || 0,
      net_in_amount:
        (todayReport.deposit_total || 0) -
        (todayReport.withdraw_total || 0) -
        (todayReport.bonus_total || 0) -
        (todayReport.rebate_total || 0),
      valid_bet_amount: todayReport.valid_bet_amount || 0,
      bonus_total: todayReport.bonus_total || 0,
      rebate_total: todayReport.rebate_total || 0,
      new_register_users: todayReport.new_register_users || 0,
      first_deposit_users: todayReport.first_deposit_users || 0,
      recharge_users: todayReport.recharge_users || 0,
      active_users: activeUsersToday,
      deposit_success_rate: todayReport.deposit_success_rate || 0,
    };

    riskMetrics.value = {
      pending_withdraw_count: pendingWithdrawToday,
      abnormal_order_count: rechargeFailToday + withdrawFailToday,
    };

    lastUpdated.value = nowText;
  } catch (error: any) {
    console.error("获取首页指标失败:", error);
    ElMessage.error(error?.message || "获取首页指标失败");
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchDashboardData();
});
</script>

<template>
  <div class="ops-dashboard">
    <div class="ops-header">
      <div class="title-wrap">
        <div class="title-main">运营概览</div>
        <div class="title-sub">按日实时刷新核心经营、用户与风险指标</div>
      </div>
      <div class="action-wrap">
        <ElTag effect="plain" round class="range-tag">
          统计窗口 {{ rangeText }}
        </ElTag>
        <ElButton type="primary" :loading="loading" @click="fetchDashboardData">
          刷新数据
        </ElButton>
      </div>
    </div>

    <section class="metric-section" v-loading="loading">
      <div class="section-head">
        <h3>资金</h3>
      </div>
      <div class="metric-grid metric-grid--5">
        <div
          v-for="item in fundCards"
          :key="item.key"
          class="metric-card"
          :class="`tone-${item.tone || 'neutral'}`"
        >
          <div class="metric-label">{{ item.label }}</div>
          <div class="metric-value">
            {{ item.value }}
            <span class="metric-unit">{{ item.unit }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="metric-section" v-loading="loading">
      <div class="section-head">
        <h3>用户</h3>
      </div>
      <div class="metric-grid metric-grid--5">
        <div
          v-for="item in userCards"
          :key="item.key"
          class="metric-card"
          :class="`tone-${item.tone || 'neutral'}`"
        >
          <div class="metric-label">{{ item.label }}</div>
          <div class="metric-value">
            {{ item.value }}
            <span class="metric-unit">{{ item.unit }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="metric-section" v-loading="loading">
      <div class="section-head">
        <h3>风险</h3>
      </div>
      <div class="metric-grid metric-grid--3">
        <div
          v-for="item in riskCards"
          :key="item.key"
          class="metric-card"
          :class="`tone-${item.tone || 'neutral'}`"
        >
          <div class="metric-label">{{ item.label }}</div>
          <div class="metric-value">
            {{ item.value }}
            <span class="metric-unit">{{ item.unit }}</span>
          </div>
        </div>
      </div>
    </section>

    <div class="update-time">最后更新：{{ lastUpdated }}</div>
  </div>
</template>

<style scoped lang="scss">
.ops-dashboard {
  min-height: calc(100vh - 140px);
  padding: 16px;
  background:
    radial-gradient(circle at 8% 6%, rgba(59, 130, 246, 0.1), transparent 32%),
    radial-gradient(circle at 92% 0%, rgba(14, 165, 233, 0.12), transparent 34%),
    #f3f6fb;
}

.ops-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;

  .title-main {
    font-size: 22px;
    font-weight: 700;
    color: #0f172a;
  }

  .title-sub {
    margin-top: 4px;
    font-size: 13px;
    color: #64748b;
  }

  .action-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .range-tag {
    border-color: #dbeafe;
    color: #1e40af;
    background: #eff6ff;
  }
}

.metric-section {
  margin-bottom: 12px;
  padding: 14px;
  border: 1px solid #dbe3ef;
  border-radius: 14px;
  background: linear-gradient(145deg, #ffffff 0%, #f8fbff 100%);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.05);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;

  h3 {
    margin: 0;
    font-size: 15px;
    color: #0f172a;
    font-weight: 700;
  }
}

.metric-grid {
  display: grid;
  gap: 10px;
}

.metric-grid--5 {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.metric-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.metric-card {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 14px;
  background: #fff;
  position: relative;
  overflow: hidden;

  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 100%;
    background: #cbd5e1;
  }

  .metric-label {
    font-size: 12px;
    color: #64748b;
  }

  .metric-value {
    margin-top: 6px;
    font-size: 28px;
    line-height: 1;
    font-weight: 700;
    color: #0f172a;
  }

  .metric-unit {
    margin-left: 3px;
    font-size: 12px;
    color: #94a3b8;
    font-weight: 500;
  }

  &.tone-good {
    &::before {
      background: #16a34a;
    }

    .metric-value {
      color: #059669;
    }
  }

  &.tone-warn {
    &::before {
      background: #d97706;
    }

    .metric-value {
      color: #d97706;
    }
  }

  &.tone-danger {
    &::before {
      background: #dc2626;
    }

    .metric-value {
      color: #dc2626;
    }
  }
}

.update-time {
  margin-top: 8px;
  padding: 0 4px;
  font-size: 12px;
  color: #64748b;
}

@media (max-width: 1440px) {
  .metric-grid--5 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .metric-grid--3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1024px) {
  .ops-header {
    flex-direction: column;
    align-items: stretch;
  }

  .metric-grid--5,
  .metric-grid--3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .ops-dashboard {
    padding: 10px;
  }

  .metric-grid--5,
  .metric-grid--3 {
    grid-template-columns: 1fr;
  }
}
</style>
