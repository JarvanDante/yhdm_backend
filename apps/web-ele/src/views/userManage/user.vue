<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
import { useI18n } from "@vben/locales";
import { useUserStore } from "@vben/stores";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElTag,
  ElDialog,
  ElTabs,
  ElTabPane,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
} from "element-plus";
import { useVbenForm } from "#/adapter/form";
import { requestClient } from "#/api/request";
import UserDetailDialog from "#/components/user/UserDetailDialog.vue";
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
  getUsersApi,
  updateUserApi,
  getUserDetailApi,
  getUserGradeOptionsApi,
  type UserApi,
} from "#/api/core/user";

const { t } = useI18n();
const userStore = useUserStore();

// 表格数据
const tableData = ref<UserApi.UserItem[]>([]);
const loading = ref(false);

// 会员级别选项
const userGradeOptions = ref<{ label: string; value: string }[]>([]);
// 会员级别映射表 (ID -> 名称)
const userGradeMap = ref<Map<number, string>>(new Map());

// 编辑用户弹窗
const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const currentEditUser = ref<UserApi.UserItem | null>(null);
const userDetailDialogRef = ref<InstanceType<typeof UserDetailDialog> | null>(
  null,
);

// 查看用户详情弹窗
const detailDialogVisible = ref(false);
const detailLoading = ref(false);
const userDetail = ref<UserApi.UserDetailResponse | null>(null);
const activeTab = ref("overview"); // 默认显示会员概况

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
  grade_id: "" as number | string,
  start: "",
  end: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 编辑用户表单配置 - 使用 computed 包装以支持动态翻译
const editFormSchema = computed(() => [
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.loginPasswordPlaceholder"),
      type: "password",
      showPassword: true,
    },
    fieldName: "login_password",
    label: t("user.form.loginPassword"),
    help: t("user.form.loginPasswordHelp"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.payPasswordPlaceholder"),
      type: "password",
      showPassword: true,
    },
    fieldName: "pay_password",
    label: t("user.form.payPassword"),
    help: t("user.form.payPasswordHelp"),
  },
  {
    component: "Select",
    componentProps: {
      placeholder: t("user.form.gradePlaceholder"),
      options: userGradeOptions,
    },
    fieldName: "grade_id",
    label: t("user.form.grade"),
  },
  {
    component: "InputNumber",
    componentProps: {
      placeholder: t("user.form.agentIdPlaceholder"),
      min: 1,
    },
    fieldName: "agent_id",
    label: t("user.form.agentId"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.realnamePlaceholder"),
    },
    fieldName: "realname",
    label: t("user.form.realname"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.mobilePlaceholder"),
    },
    fieldName: "mobile",
    label: t("user.form.mobile"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.emailPlaceholder"),
    },
    fieldName: "email",
    label: t("user.form.email"),
  },
  {
    component: "DatePicker",
    componentProps: {
      type: "date",
      placeholder: t("user.form.birthdayPlaceholder"),
      format: "YYYY-MM-DD",
      valueFormat: "YYYY-MM-DD",
    },
    fieldName: "birthday",
    label: t("user.form.birthday"),
  },
  {
    component: "RadioGroup",
    componentProps: {
      options: [
        { label: t("user.form.balanceStatusNormal"), value: 1 },
        { label: t("user.form.balanceStatusLocked"), value: 0 },
      ],
    },
    fieldName: "balance_status",
    label: t("user.form.balanceStatus"),
    help: t("user.form.balanceStatusHelp"),
  },
  {
    component: "RadioGroup",
    componentProps: {
      options: [
        { label: t("user.form.accountStatusEnabled"), value: 1 },
        { label: t("user.form.accountStatusDisabled"), value: 0 },
      ],
    },
    fieldName: "status",
    label: t("user.form.accountStatus"),
    help: t("user.form.accountStatusHelp"),
  },
  {
    component: "Input",
    componentProps: {
      placeholder: t("user.form.remarkPlaceholder"),
      type: "textarea",
      rows: 3,
    },
    fieldName: "remark",
    label: t("user.form.remark"),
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

// 获取会员级别选项
async function fetchUserGradeOptions() {
  try {
    const response = await getUserGradeOptionsApi();
    console.log("获取会员级别选项响应:", response);

    // 转换为表单选项格式，value使用ID，label使用名称
    userGradeOptions.value = response.grades.map((grade) => ({
      label: grade.name,
      value: grade.id.toString(), // 使用ID作为value
    }));

    // 创建ID到名称的映射表，用于显示
    userGradeMap.value.clear();
    response.grades.forEach((grade) => {
      userGradeMap.value.set(grade.id, grade.name);
    });

    console.log("转换后的会员级别选项:", userGradeOptions.value);
    console.log("会员级别映射表:", userGradeMap.value);
  } catch (error) {
    console.error("获取会员级别选项失败:", error);
    ElMessage.error(t("user.message.fetchGradesFailed"));
    // 使用默认选项作为后备
    userGradeOptions.value = [
      { label: t("user.grade.vip1"), value: "1" },
      { label: t("user.grade.vip2"), value: "2" },
      { label: t("user.grade.vip3"), value: "3" },
      { label: t("user.grade.normal"), value: "4" },
    ];
    // 设置默认映射
    userGradeMap.value.clear();
    userGradeMap.value.set(1, t("user.grade.vip1"));
    userGradeMap.value.set(2, t("user.grade.vip2"));
    userGradeMap.value.set(3, t("user.grade.vip3"));
    userGradeMap.value.set(4, t("user.grade.normal"));
  }
}

// 获取用户列表
async function fetchUsers() {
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
    const params: UserApi.UserListParams = {
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username || "",
      grade_id: searchForm.grade_id ? String(searchForm.grade_id) : "",
      start: searchForm.start || "",
      end: searchForm.end || "",
    };

    console.log("fetchUsers - 请求参数:", params);

    const response = await getUsersApi(params);

    console.log("fetchUsers - 响应数据:", response);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error) {
    console.error("获取用户列表失败:", error);
    ElMessage.error(t("user.message.fetchUsersFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索处理
function handleSearch() {
  pagination.current = 1;
  fetchUsers();
}

// 重置搜索
function handleReset() {
  searchForm.username = "";
  searchForm.grade_id = "";
  searchForm.start = "";
  searchForm.end = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchUsers();
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchUsers();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchUsers();
}

// 格式化时间
function formatDateTime(dateTime: string) {
  return formatDateTimeSafe(dateTime);
}

// 格式化金额
function formatAmount(amount: number) {
  if (amount === null || amount === undefined) return "0.00";
  return Number(amount).toFixed(2);
}

function toNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatDateTimeSafe(dateTime?: string) {
  if (!dateTime) return "-";
  const raw = String(dateTime).trim();
  if (!raw || raw === "0000-00-00 00:00:00") return "-";

  // 后端有时返回 2006/01/02 15:04:05 这种格式，直接规范化为横杠格式
  if (/^\d{4}\/\d{2}\/\d{2}\s\d{2}:\d{2}:\d{2}$/.test(raw)) {
    return raw.replace(/\//g, "-");
  }

  const date = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return raw.replace(/\//g, "-");

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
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

async function fetchWithdrawReviewBankCard(
  withdrawId: number,
): Promise<string> {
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
    const { count, list } =
      normalizeListResponse<WithdrawApi.WithdrawItem>(response);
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

// 操作按钮处理
async function handleView(row: UserApi.UserItem) {
  await userDetailDialogRef.value?.openByUser({
    userId: row.id,
    username: row.username,
  });
}

function handleEdit(row: UserApi.UserItem) {
  console.log("编辑用户:", row);
  currentEditUser.value = row;

  // 设置表单初始值，回显当前用户数据
  editFormApi.setValues({
    login_password: "", // 密码字段留空
    pay_password: "", // 密码字段留空
    grade_id: row.grade_id ? row.grade_id.toString() : undefined,
    agent_id: row.agent_id || undefined,
    realname: row.realname || "",
    mobile: row.mobile || "",
    email: row.email || "",
    qq: row.qq || "",
    birthday: row.birthday || "",
    sex: row.sex !== undefined ? row.sex : 0,
    focus_level: row.focus_level !== undefined ? row.focus_level : 1,
    balance_status: row.balance_status !== undefined ? row.balance_status : 1,
    status: row.status !== undefined ? row.status : 1,
    remark: row.remark || "",
  });

  editDialogVisible.value = true;
}

// 编辑用户表单提交
async function handleEditSubmit(values: Record<string, any>) {
  console.log("handleEditSubmit 被调用，参数:", values);

  if (!currentEditUser.value) {
    ElMessage.error(t("user.message.notFound"));
    return;
  }

  editFormLoading.value = true;
  try {
    const params: UserApi.UpdateUserParams = {
      id: currentEditUser.value.id,
    };

    // 只添加有值的字段
    if (values.login_password && values.login_password.trim() !== "") {
      params.login_password = values.login_password;
    }
    if (values.pay_password && values.pay_password.trim() !== "") {
      params.pay_password = values.pay_password;
    }
    if (
      values.grade_id !== undefined &&
      values.grade_id !== null &&
      values.grade_id !== ""
    ) {
      params.grade_id = parseInt(values.grade_id.toString());
    }
    if (values.agent_id !== undefined && values.agent_id !== null) {
      params.agent_id = values.agent_id;
    }
    if (values.realname && values.realname.trim() !== "") {
      params.realname = values.realname;
    }
    if (values.mobile && values.mobile.trim() !== "") {
      params.mobile = values.mobile;
    }
    if (values.email && values.email.trim() !== "") {
      params.email = values.email;
    }
    if (values.qq && values.qq.trim() !== "") {
      params.qq = values.qq;
    }
    if (values.birthday) {
      params.birthday = values.birthday;
    }
    if (values.sex !== undefined && values.sex !== null) {
      params.sex = values.sex;
    }
    if (values.focus_level !== undefined && values.focus_level !== null) {
      params.focus_level = values.focus_level;
    }
    if (values.balance_status !== undefined && values.balance_status !== null) {
      params.balance_status = values.balance_status;
    }
    if (values.status !== undefined && values.status !== null) {
      params.status = values.status;
    }
    if (values.remark && values.remark.trim() !== "") {
      params.remark = values.remark;
    }

    console.log("更新用户参数:", params);

    const response = await updateUserApi(params);
    console.log("更新用户响应:", response);

    ElMessage.success(t("user.message.editSuccess"));
    editDialogVisible.value = false;
    editFormApi.resetForm();
    currentEditUser.value = null;

    // 刷新列表
    fetchUsers();
  } catch (error: any) {
    console.error("编辑用户失败:", error);
    ElMessage.error(error.message || t("user.message.editFailed"));
  } finally {
    editFormLoading.value = false;
  }
}

// 取消编辑
function handleEditCancel() {
  editDialogVisible.value = false;
  editFormApi.resetForm();
  currentEditUser.value = null;
}

// 关闭详情弹窗
function handleDetailClose() {
  detailDialogVisible.value = false;
  userDetail.value = null;
  activeTab.value = "overview"; // 重置为默认标签页
  resetDetailTabState();
}

// 格式化金额
function formatCurrency(amount: number | undefined) {
  if (amount === null || amount === undefined) return "0.00";
  return Number(amount).toFixed(2);
}

// 根据等级ID获取等级名称
function getUserGradeName(gradeId: number | undefined) {
  if (!gradeId) return t("user.grade.notSet");
  return (
    userGradeMap.value.get(gradeId) || `${t("user.grade.level")}${gradeId}`
  );
}

// 页面加载时获取数据
onMounted(async () => {
  // 先获取会员级别选项，再获取用户列表
  await fetchUserGradeOptions();
  fetchUsers();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("user.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('user.search.usernamePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("user.search.grade")
          }}</span>
          <ElSelect
            v-model="searchForm.grade_id"
            :placeholder="t('user.search.gradePlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in userGradeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("user.search.registerTime")
          }}</span>
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('user.search.rangeSeparator')"
            :start-placeholder="t('user.search.startTime')"
            :end-placeholder="t('user.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 360px"
          />
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <ElButton @click="handleReset">{{ t("user.search.reset") }}</ElButton>
          <ElButton type="primary" @click="handleSearch">{{
            t("user.search.query")
          }}</ElButton>
        </div>
      </div>
    </ElCard>

    <!-- 数据表格 -->
    <ElCard shadow="never" class="user-table-card">
      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
        table-layout="auto"
        :scrollbar-always-on="false"
      >
        <ElTableColumn
          prop="id"
          label="会员ID"
          min-width="90"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('user.table.username')"
          min-width="110"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="agent_username"
          label="代理名称"
          min-width="110"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ row.agent_username || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn
          prop="grade_name"
          label="等级名称"
          min-width="110"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ row.grade_name || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn
          prop="status"
          label="账号状态"
          min-width="100"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="Number(row.status) === 1 ? 'success' : 'danger'" size="small">
              {{ Number(row.status) === 1 ? '启用' : '停用' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="balance_status"
          label="资金状态"
          min-width="100"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="Number(row.balance_status) === 1 ? 'success' : 'warning'" size="small">
              {{ Number(row.balance_status) === 1 ? '正常' : '锁定' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="last_login_time"
          :label="t('user.table.lastLoginTime')"
          min-width="140"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.last_login_time) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="register_time"
          :label="t('user.table.registerTime')"
          min-width="140"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatDateTime(row.register_time) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('user.table.actions')"
          width="150"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <div class="action-cell">
              <ElButton type="primary" size="small" @click="handleView(row)">
                {{ t("user.actions.view") }}
              </ElButton>
              <ElButton type="warning" size="small" @click="handleEdit(row)">
                {{ t("user.actions.edit") }}
              </ElButton>
            </div>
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

    <!-- 编辑用户弹窗 -->
    <ElDialog
      v-model="editDialogVisible"
      :title="t('user.dialog.editTitle')"
      width="600px"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
    >
      <div class="edit-form-container">
        <div class="user-info-header">
          <span class="user-id">{{ currentEditUser?.username || "" }}</span>
        </div>
        <EditForm />
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleEditCancel" :disabled="editFormLoading">
            {{ t("user.actions.cancel") }}
          </ElButton>
          <ElButton
            type="primary"
            :loading="editFormLoading"
            @click="editFormApi.submitForm()"
          >
            {{ t("user.actions.save") }}
          </ElButton>
        </div>
      </template>
    </ElDialog>
    <UserDetailDialog ref="userDetailDialogRef" />
  </div>
</template>

<style scoped lang="scss">
.el-card {
  :deep(.el-card__body) {
    padding: 16px 20px;
  }
}

// 编辑用户表单样式
.edit-form-container {
  .user-info-header {
    display: flex;
    align-items: center;
    margin-bottom: 20px;
    padding: 12px 16px;
    background-color: #f5f7fa;
    border-radius: 6px;
    border-left: 4px solid #409eff;

    .user-id {
      font-size: 16px;
      font-weight: 600;
      color: #1f2937;
    }
  }

  :deep(.vben-form) {
    .el-form-item {
      margin-bottom: 16px;
    }

    .el-form-item__label {
      font-weight: 500;
      color: #374151;
      margin-bottom: 6px;
      font-size: 14px;
      width: 120px !important;
      text-align: right;
      padding-right: 12px;
    }

    .el-form-item__content {
      flex: 1;
    }

    .el-form-item__help {
      color: #909399;
      font-size: 12px;
      line-height: 1.4;
      margin-top: 4px;
    }

    .el-input,
    .el-select,
    .el-date-editor {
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

.user-table-card {
  :deep(.el-card__body) {
    overflow-x: auto;
  }

  :deep(.el-table) {
    min-width: 1280px;
  }

  :deep(.el-table__fixed-right) {
    right: 0 !important;
    box-shadow: -6px 0 8px -6px rgba(0, 0, 0, 0.12);
  }
}

.action-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: nowrap;

  .el-button {
    margin-left: 0 !important;
    min-width: 52px;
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

</style>
