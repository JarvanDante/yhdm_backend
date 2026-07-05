<script lang="ts" setup>
import { computed, reactive, ref } from "vue";
import { useI18n } from "@vben/locales";
import { useUserStore } from "@vben/stores";
import {
  ElMessage,
  ElDialog,
  ElTabs,
  ElTabPane,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElTag,
} from "element-plus";
import { requestClient } from "#/api/request";
import {
  getBalanceChangesApi,
  type BalanceChangeApi,
} from "#/api/core/balanceChange";
import {
  getRechargePaymentsApi,
  type RechargePaymentApi,
} from "#/api/core/rechargePayment";
import {
  getWithdrawReviewApi,
  getWithdrawsApi,
  type WithdrawApi,
} from "#/api/core/withdraw";
import {
  getUserDetailApi,
  getUserGradeOptionsApi,
  getUsersApi,
  type UserApi,
} from "#/api/core/user";

interface GameRecordItem {
  id: string;
  username: string;
  order_id: string;
  game_name: string;
  game_type: string;
  platform_code: string;
  bet_amount: string;
  win_amount: string;
  currency: string;
  bet_time: string;
  status: number;
}

export interface OpenUserDetailParams {
  userId?: number;
  username?: string;
}

const { t } = useI18n();
const userStore = useUserStore();

const visible = ref(false);
const detailLoading = ref(false);
const userDetail = ref<UserApi.UserDetailResponse | null>(null);
const activeTab = ref("overview");

const userGradeMap = ref<Map<number, string>>(new Map());
const userGradeMapLoaded = ref(false);

const detailTabLoading = reactive({
  betting: false,
  transactions: false,
  recharge: false,
  withdraw: false,
});

const bettingRecords = ref<GameRecordItem[]>([]);
const bettingLoaded = ref(false);
const bettingPagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const transactionRecords = ref<BalanceChangeApi.BalanceChangeItem[]>([]);
const transactionLoaded = ref(false);
const transactionPagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const rechargeRecords = ref<RechargePaymentApi.RechargePaymentItem[]>([]);
const rechargeLoaded = ref(false);
const rechargePagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});
const rechargeSuccessCount = ref(0);
const rechargeFailedCount = ref(0);

const withdrawRecords = ref<WithdrawApi.WithdrawItem[]>([]);
const withdrawLoaded = ref(false);
const withdrawPagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});
const withdrawSuccessCount = ref(0);
const withdrawFailedCount = ref(0);
const withdrawReviewCard = ref("-");

const dialogTitle = computed(() => userDetail.value?.user?.username || "用户详情");

const siteCode = computed(() => {
  const userInfo = userStore.userInfo as any;
  return (userInfo?.site_code || userInfo?.siteCode || "jh").toLowerCase();
});

const gameRecordUsername = computed(() => {
  const username = userDetail.value?.user?.username?.trim() || "";
  if (!username) return "";
  const prefix = `${siteCode.value}_`;
  return username.startsWith(prefix) ? username : `${prefix}${username}`;
});

function toNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatDateTime(dateTime: string) {
  if (!dateTime) return "-";
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return dateTime;
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatCurrency(amount: number | undefined) {
  if (amount === null || amount === undefined) return "0.00";
  return Number(amount).toFixed(2);
}

function formatUserStatus(status: number | undefined) {
  return status === 1 ? "启用" : "停用";
}

function maskCardNo(cardNo?: string) {
  if (!cardNo) return "-";
  if (cardNo.length <= 8) return cardNo;
  return `${cardNo.slice(0, 4)}****${cardNo.slice(-4)}`;
}

function normalizeListResponse<T>(response: any): { count: number; list: T[] } {
  const payload = response?.data ?? response ?? {};
  let list: T[] = [];

  if (Array.isArray(payload)) {
    list = payload as T[];
  } else if (Array.isArray(payload.list)) {
    list = payload.list as T[];
  } else if (Array.isArray(payload.data)) {
    list = payload.data as T[];
  }

  const countCandidate =
    payload?.count ??
    payload?.total ??
    payload?.total_count ??
    response?.count ??
    response?.total ??
    response?.total_count;

  const count = Number.isFinite(Number(countCandidate))
    ? Number(countCandidate)
    : list.length;

  return {
    count,
    list,
  };
}

async function ensureUserGradeMap() {
  if (userGradeMapLoaded.value) return;

  try {
    const response = await getUserGradeOptionsApi();
    userGradeMap.value.clear();
    response.grades.forEach((grade) => {
      userGradeMap.value.set(grade.id, grade.name);
    });
  } catch (error) {
    console.warn("获取会员等级选项失败:", error);
  } finally {
    userGradeMapLoaded.value = true;
  }
}

function getUserGradeName(gradeId: number | undefined) {
  if (!gradeId) return "-";
  return userGradeMap.value.get(gradeId) || `VIP${gradeId}`;
}

function getCurrentUsername() {
  return userDetail.value?.user?.username?.trim() || "";
}

function getGameStatusText(status: number | undefined) {
  if (status === 1) return "已结算";
  if (status === 2) return "已取消";
  if (status === 0) return "待结算";
  return "未知";
}

function getGameStatusTagType(status: number | undefined) {
  if (status === 1) return "success";
  if (status === 2) return "info";
  if (status === 0) return "warning";
  return "";
}

function getBalanceChangeTypeText(changeType: number | undefined) {
  if (changeType === 1) return "入账";
  if (changeType === 2) return "出账";
  return "-";
}

function getBalanceChangeTypeClass(changeType: number | undefined) {
  if (changeType === 1) return "change-type-in";
  if (changeType === 2) return "change-type-out";
  return "";
}

function getMoneyClass(money: number | undefined) {
  if ((money || 0) > 0) return "text-green-600";
  if ((money || 0) < 0) return "text-red-600";
  return "";
}

function getRechargeStatusTagType(status: number | undefined) {
  const map: Record<number, string> = {
    1: "warning",
    2: "info",
    3: "success",
    4: "danger",
  };
  return map[status || 0] || "info";
}

function getWithdrawStatusTagType(status: number | undefined) {
  const map: Record<number, string> = {
    1: "warning",
    2: "info",
    3: "success",
    4: "danger",
  };
  return map[status || 0] || "info";
}

const rechargeTotalAmount = computed(() =>
  rechargeRecords.value.reduce((sum, item) => sum + toNumber(item.money), 0),
);

const withdrawTotalAmount = computed(() =>
  withdrawRecords.value.reduce((sum, item) => sum + toNumber(item.money), 0),
);

const latestRechargeTime = computed(
  () => rechargeRecords.value[0]?.created_at || "-",
);

const latestWithdrawTime = computed(
  () => withdrawRecords.value[0]?.created_at || "-",
);

const primaryBankCard = computed(() => {
  const user = (userDetail.value?.user || {}) as any;
  const candidates: string[] = [withdrawReviewCard.value];

  const banks = (user?.banks || []) as any[];
  banks.forEach((bank) => {
    candidates.push(
      bank?.card_no,
      bank?.bank_card,
      bank?.card,
      bank?.cardNo,
      bank?.bankCard,
    );
  });

  candidates.push(user?.card_no, user?.bank_card, user?.cardNo, user?.bankCard);

  withdrawRecords.value.forEach((item) => {
    candidates.push((item as any)?.bank_card);
  });

  const card = candidates.find((raw) => {
    if (raw === null || raw === undefined) return false;
    const value = String(raw).trim();
    if (!value || value === "-") return false;
    const lower = value.toLowerCase();
    return lower !== "null" && lower !== "undefined";
  });

  if (!card) return "-";
  const value = String(card).trim();
  if (value.includes("*")) return value;
  return maskCardNo(value);
});

function resetDetailTabState() {
  bettingRecords.value = [];
  transactionRecords.value = [];
  rechargeRecords.value = [];
  withdrawRecords.value = [];
  withdrawReviewCard.value = "-";

  bettingLoaded.value = false;
  transactionLoaded.value = false;
  rechargeLoaded.value = false;
  withdrawLoaded.value = false;

  bettingPagination.current = 1;
  bettingPagination.pageSize = 20;
  bettingPagination.total = 0;

  transactionPagination.current = 1;
  transactionPagination.pageSize = 20;
  transactionPagination.total = 0;

  rechargePagination.current = 1;
  rechargePagination.pageSize = 20;
  rechargePagination.total = 0;
  rechargeSuccessCount.value = 0;
  rechargeFailedCount.value = 0;

  withdrawPagination.current = 1;
  withdrawPagination.pageSize = 10;
  withdrawPagination.total = 0;
  withdrawSuccessCount.value = 0;
  withdrawFailedCount.value = 0;

  detailTabLoading.betting = false;
  detailTabLoading.transactions = false;
  detailTabLoading.recharge = false;
  detailTabLoading.withdraw = false;
}

async function fetchWithdrawReviewBankCard(withdrawId: number): Promise<string> {
  try {
    const detail = await getWithdrawReviewApi(withdrawId);
    const maskedCard = (detail as any)?.bank_card_masked;
    if (maskedCard && String(maskedCard).trim()) {
      return String(maskedCard).trim();
    }
    const rawCard = (detail as any)?.card_no;
    if (rawCard && String(rawCard).trim()) {
      return maskCardNo(String(rawCard).trim());
    }
  } catch (error) {
    console.warn("获取提现审核银行卡失败:", error);
  }
  return "";
}

async function fetchBettingRecords() {
  const username = getCurrentUsername();
  if (!username) return;

  detailTabLoading.betting = true;
  try {
    const response = await requestClient.post<any>("/game/game-record", {
      username: gameRecordUsername.value,
      page: bettingPagination.current,
      size: bettingPagination.pageSize,
    });

    const list = Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.list)
        ? response.list
        : Array.isArray(response)
          ? response
          : [];

    bettingRecords.value = list;

    const totalCandidate =
      response?.total ?? response?.count ?? response?.total_count;
    bettingPagination.total = Number.isFinite(Number(totalCandidate))
      ? Number(totalCandidate)
      : list.length;

    bettingLoaded.value = true;
  } catch (error) {
    console.error("获取投注记录失败:", error);
    ElMessage.error("获取投注记录失败");
  } finally {
    detailTabLoading.betting = false;
  }
}

async function fetchTransactionRecords() {
  const username = getCurrentUsername();
  if (!username) return;

  detailTabLoading.transactions = true;
  try {
    const response = await getBalanceChangesApi({
      username,
      page: transactionPagination.current,
      size: transactionPagination.pageSize,
    });
    const { count, list } =
      normalizeListResponse<BalanceChangeApi.BalanceChangeItem>(response);
    transactionRecords.value = list.map((item) => ({
      ...item,
      time: (item as any).time || (item as any).created_at || "",
    }));
    transactionPagination.total = count;
    transactionLoaded.value = true;
  } catch (error) {
    console.error("获取账变记录失败:", error);
    ElMessage.error("获取账变记录失败");
  } finally {
    detailTabLoading.transactions = false;
  }
}

async function fetchRechargeRecords() {
  const username = getCurrentUsername();
  if (!username) return;

  detailTabLoading.recharge = true;
  try {
    const response = await getRechargePaymentsApi({
      username,
      page: rechargePagination.current,
      size: rechargePagination.pageSize,
    });
    const { count, list } =
      normalizeListResponse<RechargePaymentApi.RechargePaymentItem>(response);
    rechargeRecords.value = list;
    rechargePagination.total = count;

    try {
      const [successResp, failedResp] = await Promise.all([
        getRechargePaymentsApi({
          username,
          status: 3,
          page: 1,
          size: 1,
        }),
        getRechargePaymentsApi({
          username,
          status: 4,
          page: 1,
          size: 1,
        }),
      ]);
      rechargeSuccessCount.value =
        normalizeListResponse<RechargePaymentApi.RechargePaymentItem>(
          successResp,
        ).count;
      rechargeFailedCount.value =
        normalizeListResponse<RechargePaymentApi.RechargePaymentItem>(
          failedResp,
        ).count;
    } catch (summaryError) {
      console.warn("获取充值成功/失败次数失败:", summaryError);
      rechargeSuccessCount.value = 0;
      rechargeFailedCount.value = 0;
    }

    rechargeLoaded.value = true;
  } catch (error) {
    console.error("获取充值记录失败:", error);
    ElMessage.error("获取充值记录失败");
  } finally {
    detailTabLoading.recharge = false;
  }
}

async function fetchWithdrawRecords() {
  const username = getCurrentUsername();
  if (!username) return;

  detailTabLoading.withdraw = true;
  withdrawReviewCard.value = "-";
  try {
    const response = await getWithdrawsApi({
      username,
      page: withdrawPagination.current,
      size: withdrawPagination.pageSize,
    });
    const { count, list } = normalizeListResponse<WithdrawApi.WithdrawItem>(response);
    withdrawRecords.value = list;
    withdrawPagination.total = count;

    try {
      const [successResp, failedResp] = await Promise.all([
        getWithdrawsApi({
          username,
          status: 3,
          page: 1,
          size: 1,
        }),
        getWithdrawsApi({
          username,
          status: 4,
          page: 1,
          size: 1,
        }),
      ]);
      withdrawSuccessCount.value =
        normalizeListResponse<WithdrawApi.WithdrawItem>(successResp).count;
      withdrawFailedCount.value =
        normalizeListResponse<WithdrawApi.WithdrawItem>(failedResp).count;
    } catch (summaryError) {
      console.warn("获取提现成功/失败次数失败:", summaryError);
      withdrawSuccessCount.value = 0;
      withdrawFailedCount.value = 0;
    }

    const withdrawIds = list
      .map((item) => toNumber(item?.id))
      .filter((id) => id > 0)
      .slice(0, 5);

    for (const withdrawId of withdrawIds) {
      const card = await fetchWithdrawReviewBankCard(withdrawId);
      if (card) {
        withdrawReviewCard.value = card;
        break;
      }
    }

    withdrawLoaded.value = true;
  } catch (error) {
    console.error("获取提现记录失败:", error);
    ElMessage.error("获取提现记录失败");
  } finally {
    detailTabLoading.withdraw = false;
  }
}

async function loadDetailTabData(tabName: string, force = false) {
  if (tabName === "betting") {
    if (force || !bettingLoaded.value) await fetchBettingRecords();
    return;
  }
  if (tabName === "transactions") {
    if (force || !transactionLoaded.value) await fetchTransactionRecords();
    return;
  }
  if (tabName === "recharge") {
    if (force || !rechargeLoaded.value) await fetchRechargeRecords();
    return;
  }
  if (tabName === "withdrawal") {
    if (force || !withdrawLoaded.value) await fetchWithdrawRecords();
  }
}

function handleDetailTabChange(tabName: string | number) {
  loadDetailTabData(String(tabName));
}

function handleBettingSizeChange(size: number) {
  bettingPagination.pageSize = size;
  bettingPagination.current = 1;
  fetchBettingRecords();
}

function handleBettingCurrentChange(page: number) {
  bettingPagination.current = page;
  fetchBettingRecords();
}

function handleTransactionSizeChange(size: number) {
  transactionPagination.pageSize = size;
  transactionPagination.current = 1;
  fetchTransactionRecords();
}

function handleTransactionCurrentChange(page: number) {
  transactionPagination.current = page;
  fetchTransactionRecords();
}

function handleRechargeSizeChange(size: number) {
  rechargePagination.pageSize = size;
  rechargePagination.current = 1;
  fetchRechargeRecords();
}

function handleRechargeCurrentChange(page: number) {
  rechargePagination.current = page;
  fetchRechargeRecords();
}

function handleWithdrawSizeChange(size: number) {
  withdrawPagination.pageSize = size;
  withdrawPagination.current = 1;
  fetchWithdrawRecords();
}

function handleWithdrawCurrentChange(page: number) {
  withdrawPagination.current = page;
  fetchWithdrawRecords();
}

async function resolveUserId({ userId, username }: OpenUserDetailParams) {
  const parsedId = Number(userId);
  if (Number.isInteger(parsedId) && parsedId > 0) {
    return parsedId;
  }

  const normalizedUsername = (username || "").trim();
  if (!normalizedUsername) {
    return null;
  }

  try {
    const response = await getUsersApi({
      page: 1,
      size: 20,
      username: normalizedUsername,
      grade_id: "",
      start: "",
      end: "",
    });

    const { list } = normalizeListResponse<UserApi.UserItem>(response);
    const exact = list.find(
      (item) => (item.username || "").trim() === normalizedUsername,
    );
    const matched = exact || list[0];
    const matchedId = Number(matched?.id);

    if (Number.isInteger(matchedId) && matchedId > 0) {
      return matchedId;
    }
  } catch (error) {
    console.warn("根据用户名查询用户ID失败:", error);
  }

  return null;
}

async function openByUser(params: OpenUserDetailParams) {
  const userId = await resolveUserId(params);
  if (!userId) {
    ElMessage.warning("未找到该会员信息");
    return;
  }

  activeTab.value = "overview";
  resetDetailTabState();
  detailLoading.value = true;
  visible.value = true;

  try {
    await ensureUserGradeMap();
    const response = await getUserDetailApi(userId);
    userDetail.value = response;
    await Promise.all([
      loadDetailTabData("recharge", true),
      loadDetailTabData("withdrawal", true),
    ]);
  } catch (error) {
    console.error("获取用户详情失败:", error);
    ElMessage.error(t("user.message.fetchDetailFailed"));
    visible.value = false;
  } finally {
    detailLoading.value = false;
  }
}

function close() {
  visible.value = false;
}

function handleDetailClose() {
  userDetail.value = null;
  activeTab.value = "overview";
  resetDetailTabState();
}

defineExpose({
  openByUser,
  close,
});
</script>

<template>
  <ElDialog
    v-model="visible"
    :title="dialogTitle"
    width="1260px"
    top="4vh"
    :close-on-click-modal="true"
    :close-on-press-escape="true"
    @close="handleDetailClose"
  >
    <div v-loading="detailLoading" class="user-detail-container">
      <template v-if="userDetail && userDetail.user">
        <ElTabs
          v-model="activeTab"
          type="border-card"
          @tab-change="handleDetailTabChange"
        >
          <ElTabPane label="会员概况" name="overview">
            <div class="overview-panel-grid">
              <div class="overview-panel">
                <div class="panel-title">📌 会员信息卡</div>
                <div class="panel-body">
                  <div class="info-row">
                    <span class="label">👤 用户ID</span>
                    <span class="value">{{ userDetail?.user?.id || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">👤 用户名</span>
                    <span class="value">{{ userDetail?.user?.username || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">👑 VIP等级</span>
                    <span class="value">{{ getUserGradeName(userDetail?.user?.grade_id) }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">🧭 上级代理</span>
                    <span class="value">{{ userDetail?.user?.agent_name || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">💳 银行卡</span>
                    <span class="value">{{ primaryBankCard }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">📱 手机号</span>
                    <span class="value">{{ userDetail?.user?.mobile || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">⚙️ 账号状态</span>
                    <span class="value">{{ formatUserStatus(userDetail?.user?.status) }}</span>
                  </div>
                </div>
              </div>

              <div class="overview-panel">
                <div class="panel-title">📊 资金概览与流水</div>
                <div class="panel-body">
                  <div class="indicator-grid">
                    <div class="indicator-card">
                      <div class="indicator-label">充值成功次数</div>
                      <div class="indicator-value">{{ rechargeSuccessCount }}</div>
                    </div>
                    <div class="indicator-card">
                      <div class="indicator-label">充值失败次数</div>
                      <div class="indicator-value text-red-600">
                        {{ rechargeFailedCount }}
                      </div>
                    </div>
                    <div class="indicator-card">
                      <div class="indicator-label">充值总金额</div>
                      <div class="indicator-value">
                        {{ formatCurrency(rechargeTotalAmount) }}
                      </div>
                    </div>
                    <div class="indicator-card">
                      <div class="indicator-label">提现成功次数</div>
                      <div class="indicator-value">{{ withdrawSuccessCount }}</div>
                    </div>
                    <div class="indicator-card">
                      <div class="indicator-label">提现失败次数</div>
                      <div class="indicator-value text-red-600">
                        {{ withdrawFailedCount }}
                      </div>
                    </div>
                    <div class="indicator-card">
                      <div class="indicator-label">提现总金额</div>
                      <div class="indicator-value">
                        {{ formatCurrency(withdrawTotalAmount) }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="overview-panel">
                <div class="panel-title">📋 扩展信息</div>
                <div class="panel-body">
                  <div class="info-row">
                    <span class="label">📅 注册时间</span>
                    <span class="value">{{ formatDateTime(userDetail?.user?.register_time || "") }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">🌐 注册IP</span>
                    <span class="value">{{ userDetail?.user?.register_ip || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">🕒 最后登录</span>
                    <span class="value">{{ formatDateTime(userDetail?.user?.last_login_time || "") }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">🛰️ 最后登录IP</span>
                    <span class="value">{{ userDetail?.user?.last_login_ip || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">📮 邮箱</span>
                    <span class="value">{{ userDetail?.user?.email || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">📝 备注</span>
                    <span class="value">{{ userDetail?.user?.remark || "-" }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">⏱️ 最近充值</span>
                    <span class="value">{{ latestRechargeTime }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">⏱️ 最近提现</span>
                    <span class="value">{{ latestWithdrawTime }}</span>
                  </div>
                </div>
              </div>
            </div>
          </ElTabPane>

          <ElTabPane label="投注记录" name="betting">
            <div class="record-toolbar">
              <span>请求账号：{{ gameRecordUsername || "-" }}</span>
              <span>总记录：{{ bettingPagination.total }}</span>
            </div>
            <ElTable
              v-loading="detailTabLoading.betting"
              :data="bettingRecords"
              stripe
              border
              style="width: 100%"
              :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
              table-layout="auto"
            >
              <ElTableColumn prop="order_id" label="游戏单号" min-width="180" />
              <ElTableColumn prop="game_name" label="游戏名称" min-width="110" />
              <ElTableColumn prop="game_type" label="类型" min-width="80" />
              <ElTableColumn prop="platform_code" label="平台" min-width="100" />
              <ElTableColumn prop="bet_amount" label="投注金额" min-width="110">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.bet_amount)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="bet_amount" label="有效金额" min-width="110">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.bet_amount)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="win_amount" label="输赢" min-width="110">
                <template #default="{ row }">
                  <span
                    :class="{
                      'text-green-600': toNumber(row.win_amount) > 0,
                      'text-red-600': toNumber(row.win_amount) < 0,
                    }"
                  >
                    {{ formatCurrency(toNumber(row.win_amount)) }}
                  </span>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="currency" label="币种" min-width="70" />
              <ElTableColumn prop="bet_time" label="投注时间" min-width="170" />
              <ElTableColumn prop="status" label="状态" min-width="100">
                <template #default="{ row }">
                  <ElTag :type="getGameStatusTagType(row.status)" size="small">
                    {{ getGameStatusText(row.status) }}
                  </ElTag>
                </template>
              </ElTableColumn>
            </ElTable>
            <div class="detail-pagination">
              <ElPagination
                v-model:current-page="bettingPagination.current"
                v-model:page-size="bettingPagination.pageSize"
                :page-sizes="bettingPagination.pageSizes"
                :total="bettingPagination.total"
                layout="total, sizes, prev, pager, next, jumper"
                @size-change="handleBettingSizeChange"
                @current-change="handleBettingCurrentChange"
              />
            </div>
          </ElTabPane>

          <ElTabPane label="账变记录" name="transactions">
            <div class="record-toolbar">
              <span>请求账号：{{ userDetail?.user?.username || "-" }}</span>
              <span>总记录：{{ transactionPagination.total }}</span>
            </div>
            <ElTable
              v-loading="detailTabLoading.transactions"
              :data="transactionRecords"
              stripe
              border
              style="width: 100%"
              :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
              table-layout="auto"
            >
              <ElTableColumn prop="trade_no" label="流水号" min-width="220" />
              <ElTableColumn prop="username" label="会员账号" min-width="120" />
              <ElTableColumn prop="change_type" label="账变类型" min-width="90">
                <template #default="{ row }">
                  <span :class="getBalanceChangeTypeClass(row.change_type)">
                    {{ getBalanceChangeTypeText(row.change_type) }}
                  </span>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="trade_type" label="交易类型" min-width="110" />
              <ElTableColumn prop="balance_old" label="变更前余额" min-width="120">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.balance_old)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="money" label="变更金额" min-width="120">
                <template #default="{ row }">
                  <span :class="getMoneyClass(row.money)">
                    {{ formatCurrency(toNumber(row.money)) }}
                  </span>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="balance_new" label="变更后余额" min-width="120">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.balance_new)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="remark" label="备注" min-width="180" />
              <ElTableColumn prop="time" label="时间" min-width="170">
                <template #default="{ row }">
                  {{ formatDateTime(row.time || "") }}
                </template>
              </ElTableColumn>
            </ElTable>
            <div class="detail-pagination">
              <ElPagination
                v-model:current-page="transactionPagination.current"
                v-model:page-size="transactionPagination.pageSize"
                :page-sizes="transactionPagination.pageSizes"
                :total="transactionPagination.total"
                layout="total, sizes, prev, pager, next, jumper"
                @size-change="handleTransactionSizeChange"
                @current-change="handleTransactionCurrentChange"
              />
            </div>
          </ElTabPane>

          <ElTabPane label="充值记录" name="recharge">
            <div class="record-toolbar">
              <span>请求账号：{{ userDetail?.user?.username || "-" }}</span>
              <span>总记录：{{ rechargePagination.total }}</span>
            </div>
            <ElTable
              v-loading="detailTabLoading.recharge"
              :data="rechargeRecords"
              stripe
              border
              style="width: 100%"
              :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
              table-layout="auto"
            >
              <ElTableColumn prop="trade_no" label="流水号" min-width="180" />
              <ElTableColumn prop="username" label="会员账号" min-width="120" />
              <ElTableColumn prop="money" label="充值金额" min-width="100">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.money)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="gateway_name" label="网关类型" min-width="110" />
              <ElTableColumn prop="payment_name" label="支付方式" min-width="120" />
              <ElTableColumn prop="domain" label="域名" min-width="110" />
              <ElTableColumn prop="created_at" label="创建时间" min-width="170">
                <template #default="{ row }">
                  {{ formatDateTime(row.created_at || "") }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="status_name" label="状态" min-width="100">
                <template #default="{ row }">
                  <ElTag :type="getRechargeStatusTagType(row.status)" size="small">
                    {{ row.status_name || "-" }}
                  </ElTag>
                </template>
              </ElTableColumn>
            </ElTable>
            <div class="detail-pagination">
              <ElPagination
                v-model:current-page="rechargePagination.current"
                v-model:page-size="rechargePagination.pageSize"
                :page-sizes="rechargePagination.pageSizes"
                :total="rechargePagination.total"
                layout="total, sizes, prev, pager, next, jumper"
                @size-change="handleRechargeSizeChange"
                @current-change="handleRechargeCurrentChange"
              />
            </div>
          </ElTabPane>

          <ElTabPane label="提现记录" name="withdrawal">
            <div class="record-toolbar">
              <span>请求账号：{{ userDetail?.user?.username || "-" }}</span>
              <span>总记录：{{ withdrawPagination.total }}</span>
            </div>
            <ElTable
              v-loading="detailTabLoading.withdraw"
              :data="withdrawRecords"
              stripe
              border
              style="width: 100%"
              :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
              table-layout="auto"
            >
              <ElTableColumn prop="trade_no" label="流水号" min-width="180" />
              <ElTableColumn prop="user_id" label="用户ID" min-width="90" />
              <ElTableColumn prop="username" label="会员账号" min-width="120" />
              <ElTableColumn prop="money" label="提现金额" min-width="100">
                <template #default="{ row }">
                  {{ formatCurrency(toNumber(row.money)) }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="created_at" label="申请时间" min-width="170">
                <template #default="{ row }">
                  {{ formatDateTime(row.created_at || "") }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="updated_at" label="更新时间" min-width="170">
                <template #default="{ row }">
                  {{ formatDateTime(row.updated_at || "") }}
                </template>
              </ElTableColumn>
              <ElTableColumn prop="status_name" label="状态" min-width="100">
                <template #default="{ row }">
                  <ElTag :type="getWithdrawStatusTagType(row.status)" size="small">
                    {{ row.status_name || "-" }}
                  </ElTag>
                </template>
              </ElTableColumn>
              <ElTableColumn prop="remark" label="备注" min-width="160" />
            </ElTable>
            <div class="detail-pagination">
              <ElPagination
                v-model:current-page="withdrawPagination.current"
                v-model:page-size="withdrawPagination.pageSize"
                :page-sizes="withdrawPagination.pageSizes"
                :total="withdrawPagination.total"
                layout="total, sizes, prev, pager, next, jumper"
                @size-change="handleWithdrawSizeChange"
                @current-change="handleWithdrawCurrentChange"
              />
            </div>
          </ElTabPane>
        </ElTabs>
      </template>
    </div>
  </ElDialog>
</template>

<style scoped lang="scss">
.user-detail-container {
  .overview-panel-grid {
    display: flex;
    gap: 16px;

    .overview-panel {
      flex: 1;
      border: 1px solid #60a5fa;
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
      box-shadow: 0 6px 14px rgba(15, 23, 42, 0.06);

      .panel-title {
        padding: 12px 16px;
        font-weight: 600;
        color: #ffffff;
        background: linear-gradient(135deg, #6366f1 0%, #7c3aed 100%);
        font-size: 14px;
      }

      .panel-body {
        padding: 12px 14px;
      }
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px dashed #e5e7eb;

      &:last-child {
        border-bottom: none;
      }

      .label {
        color: #4b5563;
        font-size: 13px;
        font-weight: 500;
      }

      .value {
        color: #111827;
        font-size: 13px;
        font-weight: 600;
        text-align: right;
        word-break: break-all;
      }
    }

    .indicator-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .indicator-card {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 10px;
      background: #f8fafc;
      text-align: center;

      .indicator-label {
        font-size: 12px;
        color: #6b7280;
      }

      .indicator-value {
        margin-top: 4px;
        font-size: 22px;
        line-height: 1.1;
        font-weight: 700;
        color: #1f2937;

        &.text-green-600 {
          color: #16a34a !important;
        }

        &.text-red-600 {
          color: #dc2626 !important;
        }
      }
    }
  }

  .record-toolbar {
    margin-bottom: 12px;
    padding: 10px 12px;
    border-radius: 6px;
    background: #f8fafc;
    border: 1px solid #e5e7eb;
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: #475569;
  }

  .detail-pagination {
    margin-top: 14px;
    display: flex;
    justify-content: flex-end;
  }

  :deep(.el-tabs--border-card) {
    border: 1px solid #dbe3f0;
    border-radius: 8px;
    overflow: hidden;

    .el-tabs__header {
      background: linear-gradient(90deg, #f8fafc 0%, #eef2ff 100%);
      border-bottom: 1px solid #dbe3f0;
      margin: 0;

      .el-tabs__nav {
        border: none;
      }

      .el-tabs__item {
        border: none;
        border-right: 1px solid #dbe3f0;
        font-weight: 600;
        color: #475569;

        &.is-active {
          background-color: #fff;
          color: #1d4ed8;
          border-bottom: 2px solid #3b82f6;
        }
      }
    }

    .el-tabs__content {
      padding: 16px;
    }
  }
}

.text-green-600 {
  color: #16a34a;
}

.text-red-600 {
  color: #dc2626;
}

.change-type-in {
  color: #16a34a;
  font-weight: 600;
}

.change-type-out {
  color: #dc2626;
  font-weight: 600;
}

@media (max-width: 1200px) {
  .user-detail-container {
    .overview-panel-grid {
      flex-direction: column;
    }
  }
}
</style>
