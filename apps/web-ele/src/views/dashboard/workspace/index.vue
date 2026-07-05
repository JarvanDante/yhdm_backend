<script lang="ts" setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import {
  ElButton,
  ElCard,
  ElEmpty,
  ElMessage,
  ElTable,
  ElTableColumn,
  ElTag,
} from "element-plus";
import { preferences } from "@vben/preferences";
import { useUserStore } from "@vben/stores";
import { requestClient } from "#/api/request";
import UserDetailDialog from "#/components/user/UserDetailDialog.vue";
import {
  getRechargePaymentsApi,
  type RechargePaymentApi,
} from "#/api/core/rechargePayment";
import { getWithdrawsApi, type WithdrawApi } from "#/api/core/withdraw";

interface ReportData {
  recharge_users: number;
  first_deposit_users: number;
  valid_bet_amount: number;
  net_amount: number;
  deposit_total: number;
  withdraw_total: number;
  bonus_total: number;
  rebate_total: number;
  deposit_success_rate: number;
}

interface QuickActionItem {
  key: string;
  title: string;
  desc: string;
  icon: string;
  menuKey: string;
  fallbackPaths: string[];
}

interface ExceptionItem {
  id: string;
  type: "充值失败" | "提现失败";
  username: string;
  amount: number;
  time: string;
  detail: string;
}

const router = useRouter();
const userStore = useUserStore();

const loading = ref(false);
const lastUpdated = ref("-");

const pendingWithdrawCount = ref(0);
const rechargeFailHourCount = ref(0);
const withdrawFailHourCount = ref(0);
const todayReport = ref<ReportData>({
  recharge_users: 0,
  first_deposit_users: 0,
  valid_bet_amount: 0,
  net_amount: 0,
  deposit_total: 0,
  withdraw_total: 0,
  bonus_total: 0,
  rebate_total: 0,
  deposit_success_rate: 0,
});

const pendingWithdrawList = ref<WithdrawApi.WithdrawItem[]>([]);
const exceptionList = ref<ExceptionItem[]>([]);

const userDetailDialogRef = ref<InstanceType<typeof UserDetailDialog> | null>(
  null,
);

function pad(num: number) {
  return num.toString().padStart(2, "0");
}

function formatDateTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
}

function formatMoney(value: number) {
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
  return `${Number(value || 0).toFixed(2)}%`;
}

function parseCount(response: any) {
  const payload = response?.data ?? response ?? {};
  const countCandidate =
    payload?.count ??
    payload?.total ??
    payload?.total_count ??
    response?.count ??
    response?.total ??
    response?.total_count;

  if (Number.isFinite(Number(countCandidate))) {
    return Number(countCandidate);
  }

  if (Array.isArray(payload?.list)) {
    return payload.list.length;
  }

  if (Array.isArray(payload?.data)) {
    return payload.data.length;
  }

  return 0;
}

function parseList<T>(response: any): T[] {
  const payload = response?.data ?? response ?? {};
  if (Array.isArray(payload?.list)) return payload.list as T[];
  if (Array.isArray(payload?.data)) return payload.data as T[];
  if (Array.isArray(response)) return response as T[];
  return [];
}

function safeAmount(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function resolvePath(paths: string[]) {
  for (const path of paths) {
    const resolved = router.resolve(path);
    const hasNotFound = resolved.matched.some(
      (item) => item.name === "FallbackNotFound",
    );
    if (!hasNotFound && resolved.matched.length > 0) {
      return path;
    }
  }
  return null;
}

function findPathByMenuKey(menuKey: string) {
  const matched = router
    .getRoutes()
    .find((route) => route.meta?.menuKey === menuKey && route.path);
  return matched?.path || null;
}

async function navigateTo(action: QuickActionItem) {
  const menuPath = findPathByMenuKey(action.menuKey);
  const fallbackPath = resolvePath(action.fallbackPaths);
  const targetPath = menuPath || fallbackPath;
  if (!targetPath) {
    ElMessage.warning(`未找到路由：${action.title}`);
    return;
  }

  await router.push(targetPath).catch((error) => {
    console.error("跳转失败:", error);
    ElMessage.error("页面跳转失败");
  });
}

async function openUserDetailByWithdraw(row: WithdrawApi.WithdrawItem) {
  await userDetailDialogRef.value?.openByUser({
    userId: row.user_id,
    username: row.username,
  });
}

const kpiCards = computed(() => [
  {
    key: "pending_withdraw",
    label: "待审核提现",
    value: formatCount(pendingWithdrawCount.value),
    unit: "笔",
    icon: "⏳",
    tone: "warn",
    hint: "优先处理超时订单",
  },
  {
    key: "recharge_fail_hour",
    label: "近1小时充值失败",
    value: formatCount(rechargeFailHourCount.value),
    unit: "笔",
    icon: "🚨",
    tone: "danger",
    hint: "异常上涨需检查支付通道",
  },
  {
    key: "withdraw_fail_hour",
    label: "近1小时提现失败",
    value: formatCount(withdrawFailHourCount.value),
    unit: "笔",
    icon: "❗",
    tone: "danger",
    hint: "关注余额与风控拦截",
  },
  {
    key: "net_in_today",
    label: "今日净入金",
    value: formatMoney(
      todayReport.value.deposit_total -
        todayReport.value.withdraw_total -
        todayReport.value.bonus_total -
        todayReport.value.rebate_total,
    ),
    unit: "元",
    icon: "⚖️",
    tone:
      todayReport.value.deposit_total -
        todayReport.value.withdraw_total -
        todayReport.value.bonus_total -
        todayReport.value.rebate_total >=
      0
        ? "good"
        : "danger",
    hint: "充值总额 - 提现总额 - 红利 - 返水",
  },
  {
    key: "deposit_today",
    label: "今日充值总额",
    value: formatMoney(todayReport.value.deposit_total),
    unit: "元",
    icon: "💰",
    tone: "primary",
    hint: `成功率 ${formatRate(todayReport.value.deposit_success_rate)}`,
  },
  {
    key: "withdraw_today",
    label: "今日提现总额",
    value: formatMoney(todayReport.value.withdraw_total),
    unit: "元",
    icon: "💸",
    tone: "neutral",
    hint: `充值会员 ${formatCount(todayReport.value.recharge_users)} 人`,
  },
]);

const riskScore = computed(() => {
  const failPenalty = Math.min(
    50,
    rechargeFailHourCount.value * 3 + withdrawFailHourCount.value * 3,
  );
  const pendingPenalty = Math.min(35, pendingWithdrawCount.value * 2);
  const raw = 100 - failPenalty - pendingPenalty;
  return Math.max(0, raw);
});

const riskLabel = computed(() => {
  if (riskScore.value >= 85) return "稳定";
  if (riskScore.value >= 65) return "关注";
  return "告警";
});

const riskTone = computed(() => {
  if (riskScore.value >= 85) return "good";
  if (riskScore.value >= 65) return "warn";
  return "danger";
});

async function fetchReport(start_time: string, end_time: string) {
  try {
    const response = await requestClient.get<ReportData>("/balance/global-report", {
      params: { start_time, end_time },
    });
    todayReport.value = {
      recharge_users: Number(response?.recharge_users || 0),
      first_deposit_users: Number(response?.first_deposit_users || 0),
      valid_bet_amount: Number(response?.valid_bet_amount || 0),
      net_amount: Number(response?.net_amount || 0),
      deposit_total: Number(response?.deposit_total || 0),
      withdraw_total: Number(response?.withdraw_total || 0),
      bonus_total: Number(response?.bonus_total || 0),
      rebate_total: Number(response?.rebate_total || 0),
      deposit_success_rate: Number(response?.deposit_success_rate || 0),
    };
  } catch (error) {
    console.warn("获取全局报表失败:", error);
  }
}

async function fetchWorkspaceData() {
  loading.value = true;
  const now = new Date();
  const dayStart = startOfDay(now);
  const hourStart = new Date(now.getTime() - 60 * 60 * 1000);
  const nowText = formatDateTime(now);
  const dayStartText = formatDateTime(dayStart);
  const hourStartText = formatDateTime(hourStart);

  try {
    const [
      pendingResp,
      rechargeFailHourResp,
      withdrawFailHourResp,
      rechargeFailRecentResp,
      withdrawFailRecentResp,
    ] = await Promise.all([
      getWithdrawsApi({
        status: 1,
        page: 1,
        size: 5,
      }),
      getRechargePaymentsApi({
        status: 4,
        page: 1,
        size: 1,
        start_time: hourStartText,
        end_time: nowText,
      }),
      getWithdrawsApi({
        status: 4,
        page: 1,
        size: 1,
        start_time: hourStartText,
        end_time: nowText,
      }),
      getRechargePaymentsApi({
        status: 4,
        page: 1,
        size: 6,
        start_time: dayStartText,
        end_time: nowText,
      }),
      getWithdrawsApi({
        status: 4,
        page: 1,
        size: 6,
        start_time: dayStartText,
        end_time: nowText,
      }),
      fetchReport(dayStartText, nowText),
    ]);

    pendingWithdrawCount.value = parseCount(pendingResp);
    pendingWithdrawList.value =
      parseList<WithdrawApi.WithdrawItem>(pendingResp) || [];

    rechargeFailHourCount.value = parseCount(rechargeFailHourResp);
    withdrawFailHourCount.value = parseCount(withdrawFailHourResp);

    const rechargeEvents = parseList<RechargePaymentApi.RechargePaymentItem>(
      rechargeFailRecentResp,
    ).map<ExceptionItem>((item) => ({
      id: `r-${item.id}`,
      type: "充值失败",
      username: item.username || "-",
      amount: safeAmount(item.money),
      time: item.updated_at || item.created_at || "-",
      detail: `${item.gateway_name || "未知通道"} · ${item.status_name || "失败"}`,
    }));

    const withdrawEvents = parseList<WithdrawApi.WithdrawItem>(
      withdrawFailRecentResp,
    ).map<ExceptionItem>((item) => ({
      id: `w-${item.id}`,
      type: "提现失败",
      username: item.username || "-",
      amount: safeAmount(item.money),
      time: item.updated_at || item.created_at || "-",
      detail: item.remark || item.status_name || "失败",
    }));

    exceptionList.value = [...rechargeEvents, ...withdrawEvents]
      .sort((a, b) => b.time.localeCompare(a.time))
      .slice(0, 10);

    lastUpdated.value = nowText;
  } catch (error: any) {
    console.error("获取工作台数据失败:", error);
    ElMessage.error(error?.message || "获取工作台数据失败");
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchWorkspaceData();
});
</script>

<template>
  <div class="workspace-ops">
    <div class="bg-dot bg-dot-1" aria-hidden="true"></div>
    <div class="bg-dot bg-dot-2" aria-hidden="true"></div>

    <ElCard class="shift-card" shadow="never">
      <div class="shift-main">
        <div class="shift-user">
          <img
            class="shift-avatar"
            :src="userStore.userInfo?.avatar || preferences.app.defaultAvatar"
            alt="avatar"
          />
          <div class="shift-copy">
            <div class="shift-title">
              {{ userStore.userInfo?.realName || "管理员" }}，欢迎回来
            </div>
            <div class="shift-desc">当前页面定位为“操作台”，侧重即时处理与异常追踪</div>
          </div>
        </div>
        <div class="shift-side">
          <div class="shift-meta">
            <div class="meta-item">
              <div class="meta-label">最后更新</div>
              <div class="meta-value">{{ lastUpdated }}</div>
            </div>
            <div class="meta-item">
              <div class="meta-label">风险状态</div>
              <div class="meta-value" :class="`tone-${riskTone}`">
                {{ riskLabel }}
              </div>
            </div>
          </div>
          <ElButton
            class="shift-refresh-btn"
            type="primary"
            size="small"
            :loading="loading"
            @click="fetchWorkspaceData"
          >
            立即刷新
          </ElButton>
        </div>
      </div>
      <div class="shift-score">
        <div class="score-label">业务稳定度</div>
        <div class="score-number" :class="`tone-${riskTone}`">{{ riskScore }}</div>
      </div>
      <div class="score-bar">
        <div
          class="score-bar-inner"
          :class="`tone-${riskTone}`"
          :style="{ width: `${riskScore}%` }"
        ></div>
      </div>
    </ElCard>

    <div class="kpi-grid" v-loading="loading">
      <div
        v-for="item in kpiCards"
        :key="item.key"
        class="kpi-card"
        :class="`tone-${item.tone}`"
      >
        <div class="kpi-top">
          <span class="kpi-icon">{{ item.icon }}</span>
          <span class="kpi-label">{{ item.label }}</span>
        </div>
        <div class="kpi-value">
          {{ item.value }} <span class="kpi-unit">{{ item.unit }}</span>
        </div>
        <div class="kpi-hint">{{ item.hint }}</div>
      </div>
    </div>

    <div class="main-grid">
      <div class="left-col">
        <ElCard class="pending-card" shadow="never" v-loading="loading">
          <template #header>
            <div class="card-title">
              <span>待审核提现（Top 5）</span>
              <ElTag type="warning" effect="light">
                共 {{ formatCount(pendingWithdrawCount) }} 笔
              </ElTag>
            </div>
          </template>

          <ElEmpty
            v-if="pendingWithdrawList.length === 0"
            description="暂无待审核提现订单"
          />

          <ElTable
            v-else
            :data="pendingWithdrawList"
            stripe
            size="small"
            table-layout="auto"
            :header-cell-style="{ background: '#f8fafc', color: '#475569' }"
          >
            <ElTableColumn prop="trade_no" label="流水号" min-width="170" />
            <ElTableColumn prop="username" label="会员账号" min-width="110">
              <template #default="{ row }">
                <span class="username-link" @click="openUserDetailByWithdraw(row)">
                  {{ row.username || "-" }}
                </span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="money" label="提现金额" min-width="100">
              <template #default="{ row }">
                {{ formatMoney(safeAmount(row.money)) }}
              </template>
            </ElTableColumn>
            <ElTableColumn prop="created_at" label="申请时间" min-width="150" />
            <ElTableColumn label="状态" width="90" align="center">
              <template #default>
                <ElTag type="warning" size="small">待审核</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="90" align="center">
              <template #default>
                <ElButton
                  type="primary"
                  link
                  size="small"
                  @click="
                    navigateTo({
                      key: 'withdraw-review-inline',
                      title: '提现审核',
                      desc: '',
                      icon: '',
                      menuKey: 'withdrawalHistoryOnline',
                      fallbackPaths: [
                        '/balanceManage/withdrawalHistory/withdrawalHistoryOnline',
                        '/withdrawalHistoryOnline',
                      ],
                    })
                  "
                >
                  去审核
                </ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElCard>
      </div>

      <div class="right-col">
        <ElCard class="risk-card" shadow="never" v-loading="loading">
          <template #header>
            <div class="card-title"><span>班次健康观察</span></div>
          </template>
          <div class="risk-grid">
            <div class="risk-item">
              <span>今日充值成功率</span>
              <strong>{{ formatRate(todayReport.deposit_success_rate) }}</strong>
            </div>
            <div class="risk-item">
              <span>今日有效投注</span>
              <strong>{{ formatMoney(todayReport.valid_bet_amount) }} 元</strong>
            </div>
            <div class="risk-item">
              <span>今日首存用户</span>
              <strong>{{ formatCount(todayReport.first_deposit_users) }} 人</strong>
            </div>
            <div class="risk-item">
              <span>今日输赢</span>
              <strong :class="{ red: Number(todayReport.net_amount) < 0 }">
                {{ formatMoney(todayReport.net_amount) }} 元
              </strong>
            </div>
          </div>
        </ElCard>

        <ElCard class="exception-card" shadow="never" v-loading="loading">
          <template #header>
            <div class="card-title">
              <span>异常动态流</span>
              <ElTag type="danger" effect="light">
                {{ formatCount(exceptionList.length) }} 条
              </ElTag>
            </div>
          </template>

          <ElEmpty v-if="exceptionList.length === 0" description="暂无异常动态" />

          <div v-else class="exception-list">
            <div
              v-for="item in exceptionList"
              :key="item.id"
              class="exception-item"
              :class="{
                'is-recharge': item.type === '充值失败',
                'is-withdraw': item.type === '提现失败',
              }"
            >
              <div class="exception-row">
                <ElTag
                  size="small"
                  :type="item.type === '充值失败' ? 'danger' : 'warning'"
                >
                  {{ item.type }}
                </ElTag>
                <span class="exception-user">{{ item.username }}</span>
                <span class="exception-money">{{
                  formatMoney(item.amount)
                }} 元</span>
              </div>
              <div class="exception-row">
                <span class="exception-detail">{{ item.detail || "-" }}</span>
                <span class="exception-time">{{ item.time }}</span>
              </div>
            </div>
          </div>
        </ElCard>
      </div>
    </div>

    <UserDetailDialog ref="userDetailDialogRef" />
  </div>
</template>

<style scoped lang="scss">
.workspace-ops {
  position: relative;
  padding: 16px;
  min-height: calc(100vh - 130px);
  background:
    radial-gradient(circle at 3% 8%, rgba(59, 130, 246, 0.08), transparent 32%),
    radial-gradient(circle at 95% 0, rgba(16, 185, 129, 0.08), transparent 30%),
    #f4f7fc;
}

.bg-dot {
  position: absolute;
  z-index: 0;
  border-radius: 999px;
  pointer-events: none;
}

.bg-dot-1 {
  width: 180px;
  height: 180px;
  right: 5%;
  top: 28px;
  background: rgba(59, 130, 246, 0.08);
}

.bg-dot-2 {
  width: 130px;
  height: 130px;
  left: 22%;
  bottom: 80px;
  background: rgba(16, 185, 129, 0.07);
}

.shift-card {
  position: relative;
  z-index: 1;
  border: 1px solid #d9e4f2;
  border-radius: 16px;
  background: linear-gradient(160deg, #ffffff 0%, #f7fbff 100%);
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.07);

  :deep(.el-card__body) {
    padding: 16px 18px;
  }
}

.shift-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.shift-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.shift-avatar {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  border: 2px solid #dbeafe;
  object-fit: cover;
}

.shift-copy {
  min-width: 0;
}

.shift-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.shift-title {
  font-size: 21px;
  line-height: 1.2;
  font-weight: 700;
  color: #0f172a;
}

.shift-desc {
  margin-top: 4px;
  font-size: 13px;
  color: #64748b;
}

.shift-meta {
  display: flex;
  gap: 20px;

  .meta-item {
    text-align: right;
  }

  .meta-label {
    font-size: 12px;
    color: #94a3b8;
  }

  .meta-value {
    margin-top: 3px;
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
  }

  .meta-value.tone-good {
    color: #059669;
  }
  .meta-value.tone-warn {
    color: #d97706;
  }
  .meta-value.tone-danger {
    color: #dc2626;
  }
}

.shift-refresh-btn {
  min-width: 96px;
}

.shift-score {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;

  .score-label {
    font-size: 13px;
    color: #64748b;
  }

  .score-number {
    font-size: 34px;
    line-height: 1;
    font-weight: 800;
    color: #0f172a;
  }

  .score-number.tone-good {
    color: #059669;
  }
  .score-number.tone-warn {
    color: #d97706;
  }
  .score-number.tone-danger {
    color: #dc2626;
  }
}

.score-bar {
  margin-top: 8px;
  height: 10px;
  background: #e2e8f0;
  border-radius: 999px;
  overflow: hidden;
}

.score-bar-inner {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

.score-bar-inner.tone-good {
  background: linear-gradient(90deg, #22c55e, #16a34a);
}
.score-bar-inner.tone-warn {
  background: linear-gradient(90deg, #f59e0b, #d97706);
}
.score-bar-inner.tone-danger {
  background: linear-gradient(90deg, #f97316, #dc2626);
}

.kpi-grid {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.kpi-card {
  border: 1px solid #dbe3ef;
  border-radius: 14px;
  background: #ffffff;
  padding: 12px 14px;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.05);
}

.kpi-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kpi-icon {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #f8fafc;
}

.kpi-label {
  font-size: 13px;
  color: #64748b;
}

.kpi-value {
  margin-top: 8px;
  font-size: 30px;
  line-height: 1;
  font-weight: 800;
  color: #0f172a;
}

.kpi-unit {
  margin-left: 4px;
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
}

.kpi-hint {
  margin-top: 7px;
  font-size: 12px;
  color: #94a3b8;
}

.kpi-card.tone-danger .kpi-value {
  color: #dc2626;
}
.kpi-card.tone-warn .kpi-value {
  color: #d97706;
}
.kpi-card.tone-good .kpi-value {
  color: #059669;
}
.kpi-card.tone-primary .kpi-value {
  color: #2563eb;
}
.kpi-card.tone-neutral .kpi-value {
  color: #475569;
}

.main-grid {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 12px;
}

.left-col,
.right-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pending-card,
.risk-card,
.exception-card {
  border: 1px solid #dbe3ef;
  border-radius: 14px;
  background: #ffffff;

  :deep(.el-card__header) {
    border-bottom: 1px solid #edf2f7;
    padding: 12px 14px;
  }

  :deep(.el-card__body) {
    padding: 12px 14px;
  }
}

.card-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.username-link {
  color: #2563eb;
  cursor: pointer;
}

.username-link:hover {
  text-decoration: underline;
}

.risk-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.risk-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  border: 1px dashed #dbe3ef;
  border-radius: 10px;
  padding: 9px 10px;
  font-size: 12px;
  color: #64748b;

  strong {
    font-size: 14px;
    color: #0f172a;
  }

  strong.red {
    color: #dc2626;
  }
}

.exception-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.exception-item {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  padding: 9px 10px;
}

.exception-item.is-recharge {
  border-left: 3px solid #dc2626;
}

.exception-item.is-withdraw {
  border-left: 3px solid #d97706;
}

.exception-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.exception-row + .exception-row {
  margin-top: 5px;
}

.exception-user {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: #0f172a;
  font-weight: 600;
}

.exception-money {
  font-size: 13px;
  color: #dc2626;
  font-weight: 700;
}

.exception-detail {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.exception-time {
  font-size: 12px;
  color: #94a3b8;
}

@media (max-width: 1440px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1100px) {
  .main-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .workspace-ops {
    padding: 10px;
  }

  .shift-main {
    flex-direction: column;
    align-items: flex-start;
  }

  .shift-side {
    width: 100%;
    align-items: flex-start;
  }

  .shift-meta {
    gap: 12px;
  }

  .shift-meta .meta-item {
    text-align: left;
  }

  .kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
