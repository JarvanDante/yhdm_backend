<script lang="ts" setup>
import type { EchartsUIType } from "@vben/plugins/echarts";

import { computed, onMounted, ref, watch } from "vue";
import { ElButton, ElCard, ElDatePicker, ElMessage, ElTag } from "element-plus";
import { EchartsUI, useEcharts } from "@vben/plugins/echarts";
import { requestClient } from "#/api/request";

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

interface TrendPoint {
  label: string;
  start_time: string;
  end_time: string;
  new_register_users: number;
  deposit_total: number;
  withdraw_total: number;
  valid_bet_amount: number;
  net_amount: number;
}

type MetricType = "count" | "amount" | "rate";

const loading = ref(false);
const trendLoading = ref(false);
const dateRange = ref<[string, string] | null>(null);
const lastUpdated = ref<string>("");
const activeQuick = ref<string>("today");

const reportData = ref<ReportData>({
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
});

const trendData = ref<TrendPoint[]>([]);

const metrics = computed(() => [
  {
    key: "recharge_users",
    label: "充值会员数",
    type: "count" as MetricType,
    unit: "人",
    icon: "👥",
    accent: "#3b82f6",
  },
  {
    key: "first_deposit_users",
    label: "首存用户数",
    type: "count" as MetricType,
    unit: "人",
    icon: "🆕",
    accent: "#6366f1",
  },
  {
    key: "first_deposit_amount",
    label: "首存总额",
    type: "amount" as MetricType,
    unit: "元",
    icon: "💎",
    accent: "#8b5cf6",
  },
  {
    key: "valid_bet_amount",
    label: "有效投注",
    type: "amount" as MetricType,
    unit: "元",
    icon: "🎯",
    accent: "#10b981",
  },
  {
    key: "net_amount",
    label: "输赢",
    type: "amount" as MetricType,
    unit: "元",
    icon: "📊",
    highlight: true,
    accent: "#f59e0b",
  },
  {
    key: "deposit_total",
    label: "充值总额",
    type: "amount" as MetricType,
    unit: "元",
    icon: "💰",
    accent: "#2563eb",
  },
  {
    key: "withdraw_total",
    label: "提现总额",
    type: "amount" as MetricType,
    unit: "元",
    icon: "💸",
    accent: "#ef4444",
  },
  {
    key: "bonus_total",
    label: "红利",
    type: "amount" as MetricType,
    unit: "元",
    icon: "🎁",
    accent: "#22c55e",
  },
  {
    key: "rebate_total",
    label: "返水",
    type: "amount" as MetricType,
    unit: "元",
    icon: "🔄",
    accent: "#14b8a6",
  },
  {
    key: "deposit_success_orders",
    label: "成功充值订单",
    type: "count" as MetricType,
    unit: "笔",
    icon: "✅",
    accent: "#0ea5e9",
  },
  {
    key: "deposit_orders",
    label: "充值订单数",
    type: "count" as MetricType,
    unit: "笔",
    icon: "📋",
    accent: "#0f766e",
  },
  {
    key: "deposit_success_rate",
    label: "充值成功率",
    type: "rate" as MetricType,
    unit: "%",
    icon: "📈",
    accent: "#f97316",
  },
]);

const heroMetrics = computed(() => [
  {
    key: "deposit_total",
    label: "充值总额",
    value: formatAmount(reportData.value.deposit_total),
    unit: "元",
    icon: "💰",
    color: "#2563eb",
  },
  {
    key: "withdraw_total",
    label: "提现总额",
    value: formatAmount(reportData.value.withdraw_total),
    unit: "元",
    icon: "💸",
    color: "#ef4444",
  },
  {
    key: "net_amount",
    label: "输赢",
    value: formatAmount(reportData.value.net_amount),
    unit: "元",
    icon: "📊",
    color: "#f59e0b",
  },
  {
    key: "valid_bet_amount",
    label: "有效投注",
    value: formatAmount(reportData.value.valid_bet_amount),
    unit: "元",
    icon: "🎯",
    color: "#10b981",
  },
]);

const insightChips = computed(() => [
  {
    label: "充值成功率",
    value: `${formatRate(reportData.value.deposit_success_rate)}%`,
    tone: reportData.value.deposit_success_rate >= 70 ? "good" : "warn",
  },
  {
    label: "充值会员",
    value: formatCount(reportData.value.recharge_users),
    tone: "neutral",
  },
  {
    label: "首存用户",
    value: formatCount(reportData.value.first_deposit_users),
    tone: "neutral",
  },
]);

const trendHint = computed(() => {
  const buckets = trendData.value.length;
  if (buckets >= 10 && activeQuick.value === "custom")
    return "跨度较大时按周聚合展示";
  return "趋势线展示充值、提现、有效投注、输赢";
});

function pad(num: number) {
  return num.toString().padStart(2, "0");
}

function formatDateTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateTime(value: string) {
  return new Date(value.replace(" ", "T"));
}
function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
}
function endOfDay(date: Date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
  );
}
function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86400000);
}

function setRange(start: Date, end: Date) {
  dateRange.value = [formatDateTime(start), formatDateTime(end)];
}

function applyQuickRange(type: string) {
  const now = new Date();
  activeQuick.value = type;
  if (type === "today") setRange(startOfDay(now), endOfDay(now));
  else if (type === "yesterday") {
    const y = addDays(now, -1);
    setRange(startOfDay(y), endOfDay(y));
  } else if (type === "last7")
    setRange(startOfDay(addDays(now, -6)), endOfDay(now));
  else if (type === "last30")
    setRange(startOfDay(addDays(now, -29)), endOfDay(now));
}

function buildTrendRanges(start: string, end: string) {
  const startDate = parseDateTime(start);
  const endDate = parseDateTime(end);
  const totalDays =
    Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  const step = totalDays > 31 ? 7 : 1;
  const ranges: { label: string; start_time: string; end_time: string }[] = [];
  let cursor = startOfDay(startDate);
  const last = endOfDay(endDate);
  while (cursor <= last) {
    const rangeEnd = endOfDay(addDays(cursor, step - 1));
    const actualEnd = rangeEnd > last ? last : rangeEnd;
    const label =
      step === 1
        ? formatDate(cursor)
        : `${formatDate(cursor)}~${formatDate(actualEnd)}`;
    ranges.push({
      label,
      start_time: formatDateTime(cursor),
      end_time: formatDateTime(actualEnd),
    });
    cursor = addDays(cursor, step);
  }
  return ranges;
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}
function formatCount(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    Number(value || 0),
  );
}
function formatRate(value: number) {
  return `${Number(value || 0).toFixed(2)}`;
}
function getMetricValue(key: string) {
  return (reportData.value as Record<string, number>)[key] ?? 0;
}

function formatMetricValue(metric: { key: string; type: MetricType }) {
  const value = getMetricValue(metric.key);
  if (metric.type === "count") return formatCount(value);
  if (metric.type === "rate") return formatRate(value);
  return formatAmount(value);
}

const rangeText = computed(() => {
  if (!dateRange.value) return "-";
  return `${dateRange.value[0]} ~ ${dateRange.value[1]}`;
});

const trendChartRef = ref<EchartsUIType>();
const registerChartRef = ref<EchartsUIType>();
const pieChartRef = ref<EchartsUIType>();
const { renderEcharts: renderTrend } = useEcharts(trendChartRef);
const { renderEcharts: renderRegister } = useEcharts(registerChartRef);
const { renderEcharts: renderPie } = useEcharts(pieChartRef);

function getTrendOption() {
  const labels = trendData.value.map((i) => i.label);
  const depositSeries = trendData.value.map((i) => i.deposit_total);
  const withdrawSeries = trendData.value.map((i) => i.withdraw_total);
  const betSeries = trendData.value.map((i) => i.valid_bet_amount);
  const netSeries = trendData.value.map((i) => i.net_amount);
  return {
    grid: {
      left: "2%",
      right: "2%",
      top: "12%",
      bottom: "6%",
      containLabel: true,
    },
    tooltip: {
      trigger: "axis",
      backgroundColor: "rgba(15,23,42,0.85)",
      borderColor: "transparent",
      textStyle: { color: "#fff", fontSize: 12 },
    },
    legend: {
      top: 0,
      left: "center",
      data: ["充值总额", "提现总额", "有效投注", "输赢"],
      itemWidth: 12,
      itemHeight: 3,
      itemGap: 20,
      textStyle: { color: "#64748b", fontSize: 12 },
    },
    xAxis: {
      type: "category",
      data: labels,
      boundaryGap: false,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#e2e8f0" } },
      axisLabel: { color: "#94a3b8", fontSize: 11 },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLabel: { color: "#94a3b8" },
    },
    series: [
      {
        name: "充值总额",
        type: "line",
        data: depositSeries,
        smooth: true,
        symbol: "circle",
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { width: 2.5, color: "#3b82f6" },
        itemStyle: { color: "#3b82f6" },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(59,130,246,0.2)" },
              { offset: 1, color: "rgba(59,130,246,0)" },
            ],
          },
        },
      },
      {
        name: "提现总额",
        type: "line",
        data: withdrawSeries,
        smooth: true,
        symbol: "circle",
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { width: 2.5, color: "#ef4444" },
        itemStyle: { color: "#ef4444" },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(239,68,68,0.15)" },
              { offset: 1, color: "rgba(239,68,68,0)" },
            ],
          },
        },
      },
      {
        name: "有效投注",
        type: "line",
        data: betSeries,
        smooth: true,
        symbol: "circle",
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { width: 2.5, color: "#10b981" },
        itemStyle: { color: "#10b981" },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(16,185,129,0.2)" },
              { offset: 1, color: "rgba(16,185,129,0)" },
            ],
          },
        },
      },
      {
        name: "输赢",
        type: "line",
        data: netSeries,
        smooth: true,
        symbol: "circle",
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { width: 2.5, color: "#f59e0b" },
        itemStyle: { color: "#f59e0b" },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(245,158,11,0.15)" },
              { offset: 1, color: "rgba(245,158,11,0)" },
            ],
          },
        },
      },
    ],
  };
}

function getRegisterOption() {
  const labels = trendData.value.map((item) => item.label);
  const registerSeries = trendData.value.map((item) => item.new_register_users);
  return {
    grid: {
      left: "2%",
      right: "2%",
      top: "12%",
      bottom: "8%",
      containLabel: true,
    },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      backgroundColor: "rgba(15,23,42,0.85)",
      borderColor: "transparent",
      textStyle: { color: "#fff", fontSize: 12 },
    },
    legend: {
      top: 0,
      left: "center",
      data: ["新注册会员"],
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: "#64748b", fontSize: 12 },
    },
    xAxis: {
      type: "category",
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#e2e8f0" } },
      axisLabel: { color: "#94a3b8", fontSize: 11 },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLabel: { color: "#94a3b8" },
    },
    series: [
      {
        name: "新注册会员",
        type: "bar",
        data: registerSeries,
        barMaxWidth: 28,
        itemStyle: {
          borderRadius: [8, 8, 2, 2],
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(99,102,241,0.95)" },
              { offset: 1, color: "rgba(79,70,229,0.75)" },
            ],
          },
        },
      },
    ],
  };
}

function getPieOption() {
  const pieValues = [
    { name: "充值总额", value: Math.max(0, reportData.value.deposit_total) },
    { name: "提现总额", value: Math.max(0, reportData.value.withdraw_total) },
    { name: "红利", value: Math.max(0, reportData.value.bonus_total) },
    { name: "返水", value: Math.max(0, reportData.value.rebate_total) },
  ];
  const total = pieValues.reduce((s, i) => s + i.value, 0);
  const data = total > 0 ? pieValues : [{ name: "暂无数据", value: 1 }];
  const colors =
    total > 0 ? ["#3b82f6", "#ef4444", "#22c55e", "#a855f7"] : ["#e5e7eb"];
  return {
    tooltip: {
      trigger: "item",
      backgroundColor: "rgba(15,23,42,0.85)",
      borderColor: "transparent",
      textStyle: { color: "#fff", fontSize: 12 },
    },
    legend: {
      bottom: 0,
      left: "center",
      textStyle: { color: "#64748b", fontSize: 12 },
    },
    series: [
      {
        name: "资金构成",
        type: "pie",
        radius: ["45%", "72%"],
        center: ["50%", "45%"],
        avoidLabelOverlap: false,
        data,
        color: colors,
        label: {
          show: total > 0,
          formatter: "{b}\n{d}%",
          fontSize: 11,
          color: "#475569",
        },
        labelLine: { show: total > 0, lineStyle: { color: "#cbd5e1" } },
        itemStyle: { borderRadius: 8, borderWidth: 3, borderColor: "#fff" },
        emphasis: {
          itemStyle: { shadowBlur: 20, shadowColor: "rgba(0,0,0,0.15)" },
        },
      },
    ],
  };
}

async function fetchReport() {
  if (!dateRange.value || dateRange.value.length !== 2) {
    ElMessage.warning("请选择时间范围");
    return;
  }
  loading.value = true;
  try {
    const params = {
      start_time: dateRange.value[0],
      end_time: dateRange.value[1],
    };
    const response = await requestClient.get<ReportData>(
      "/balance/global-report",
      { params },
    );
    reportData.value = {
      ...reportData.value,
      ...(response || {}),
    } as ReportData;
    lastUpdated.value = formatDateTime(new Date());
  } catch (error: any) {
    console.error("获取全局报表失败:", error);
    ElMessage.error(error?.message || "获取全局报表失败");
  } finally {
    loading.value = false;
  }
}

async function fetchTrend() {
  if (!dateRange.value || dateRange.value.length !== 2) return;
  trendLoading.value = true;
  try {
    const ranges = buildTrendRanges(dateRange.value[0], dateRange.value[1]);
    const results: TrendPoint[] = [];
    for (const range of ranges) {
      try {
        const response = await requestClient.get<ReportData>(
          "/balance/global-report",
          {
            params: { start_time: range.start_time, end_time: range.end_time },
          },
        );
        results.push({
          label: range.label,
          start_time: range.start_time,
          end_time: range.end_time,
          new_register_users: response?.new_register_users ?? 0,
          deposit_total: response?.deposit_total ?? 0,
          withdraw_total: response?.withdraw_total ?? 0,
          valid_bet_amount: response?.valid_bet_amount ?? 0,
          net_amount: response?.net_amount ?? 0,
        });
      } catch (_err) {
        results.push({
          label: range.label,
          start_time: range.start_time,
          end_time: range.end_time,
          new_register_users: 0,
          deposit_total: 0,
          withdraw_total: 0,
          valid_bet_amount: 0,
          net_amount: 0,
        });
      }
    }
    trendData.value = results;
  } finally {
    trendLoading.value = false;
  }
}

async function fetchAll() {
  await Promise.all([fetchReport(), fetchTrend()]);
}
function handleSearch() {
  activeQuick.value = "custom";
  fetchAll();
}
function handleQuickRange(type: string) {
  applyQuickRange(type);
  fetchAll();
}
function handleReset() {
  applyQuickRange("today");
  fetchAll();
}

watch(
  () => trendData.value,
  () => {
    renderTrend(getTrendOption());
    renderRegister(getRegisterOption());
  },
  { deep: true },
);
watch(
  () => reportData.value,
  () => {
    renderPie(getPieOption());
  },
  { deep: true },
);
onMounted(() => {
  handleReset();
});
</script>

<template>
  <div class="report-page">
    <!-- 背景装饰 -->
    <div class="bg-orb bg-orb-1" aria-hidden="true"></div>
    <div class="bg-orb bg-orb-2" aria-hidden="true"></div>

    <!-- 顶部搜索区 -->
    <div class="top-shell">
      <div class="top-shell-header">
        <div class="top-shell-left">
          <div class="page-title">📊 全局报表</div>
          <div class="page-desc">站点资金与用户核心指标快览</div>
        </div>
        <div class="top-shell-right">
          <ElTag
            effect="dark"
            round
            size="small"
            style="
              background: linear-gradient(135deg, #3b82f6, #6366f1);
              border: none;
            "
            >ClickHouse</ElTag
          >
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-row">
          <div class="filter-item">
            <span class="filter-label">时间范围</span>
            <ElDatePicker
              v-model="dateRange"
              type="datetimerange"
              range-separator="~"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              format="YYYY-MM-DD HH:mm:ss"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 380px"
            />
          </div>
          <div class="quick-btns">
            <button
              v-for="q in [
                { k: 'today', l: '今天' },
                { k: 'yesterday', l: '昨天' },
                { k: 'last7', l: '近7天' },
                { k: 'last30', l: '近30天' },
              ]"
              :key="q.k"
              class="quick-btn"
              :class="{ active: activeQuick === q.k }"
              @click="handleQuickRange(q.k)"
            >
              {{ q.l }}
            </button>
          </div>
          <div class="filter-actions">
            <ElButton type="primary" @click="handleSearch">查询</ElButton>
            <ElButton @click="handleReset">重置</ElButton>
          </div>
        </div>
        <div class="info-bar">
          <div class="info-item">
            <span class="info-label">统计区间</span
            ><span class="info-value">{{ rangeText }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">最后更新</span
            ><span class="info-value">{{ lastUpdated || "-" }}</span>
          </div>
          <div class="insight-chips">
            <span
              v-for="chip in insightChips"
              :key="chip.label"
              class="chip"
              :class="`chip-${chip.tone}`"
              >{{ chip.label }} <strong>{{ chip.value }}</strong></span
            >
          </div>
        </div>
      </div>
    </div>

    <!-- 核心指标卡片 -->
    <div class="hero-grid">
      <div
        v-for="m in heroMetrics"
        :key="m.key"
        class="hero-card"
        :class="{
          'hero-negative':
            m.key === 'net_amount' && Number(reportData.net_amount) < 0,
        }"
        :style="{ '--hc': m.color }"
      >
        <div class="hero-icon">{{ m.icon }}</div>
        <div class="hero-info">
          <div class="hero-label">{{ m.label }}</div>
          <div class="hero-value">
            {{ m.value }} <span class="hero-unit">{{ m.unit }}</span>
          </div>
        </div>
        <div class="hero-glow"></div>
      </div>
    </div>

    <!-- 详细指标网格 -->
    <div class="section-title">📋 详细指标</div>
    <div class="stats-grid" v-loading="loading">
      <div
        v-for="m in metrics"
        :key="m.key"
        class="stat-card"
        :style="{ '--accent': m.accent }"
      >
        <div class="stat-icon">{{ m.icon }}</div>
        <div class="stat-body">
          <div class="stat-label">{{ m.label }}</div>
          <div
            class="stat-value"
            :class="{
              'is-negative':
                m.key === 'net_amount' && Number(getMetricValue(m.key)) < 0,
              'is-positive':
                m.key === 'net_amount' && Number(getMetricValue(m.key)) >= 0,
            }"
          >
            {{ formatMetricValue(m) }}
            <span class="stat-unit">{{ m.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <div class="chart-grid">
      <div class="chart-card">
        <div class="chart-header">
          <div>
            <div class="chart-title">📈 趋势折线</div>
            <div class="chart-subtitle">{{ trendHint }}</div>
          </div>
          <ElTag size="small" effect="plain" round
            >{{ trendData.length }} 个区间</ElTag
          >
        </div>
        <div class="chart-body" v-loading="trendLoading">
          <EchartsUI ref="trendChartRef" style="height: 320px" />
        </div>
      </div>
      <div class="chart-card">
        <div class="chart-header">
          <div>
            <div class="chart-title">🍩 资金占比</div>
            <div class="chart-subtitle">充值 / 提现 / 红利 / 返水</div>
          </div>
        </div>
        <div class="chart-body">
          <EchartsUI ref="pieChartRef" style="height: 320px" />
        </div>
      </div>
      <div class="chart-card chart-card-full">
        <div class="chart-header">
          <div>
            <div class="chart-title">📊 每日新注册会员</div>
            <div class="chart-subtitle">按当前筛选区间分桶统计</div>
          </div>
        </div>
        <div class="chart-body" v-loading="trendLoading">
          <EchartsUI ref="registerChartRef" style="height: 280px" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.report-page {
  position: relative;
  padding: 24px;
  min-height: 100vh;
  background: #f8fafc;
  overflow: hidden;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
  filter: blur(80px);
}
.bg-orb-1 {
  top: -80px;
  right: -60px;
  width: 400px;
  height: 400px;
  background: rgba(59, 130, 246, 0.08);
}
.bg-orb-2 {
  bottom: 10%;
  left: -100px;
  width: 350px;
  height: 350px;
  background: rgba(168, 85, 247, 0.06);
}

/* 顶部搜索区 */
.top-shell {
  position: relative;
  z-index: 1;
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 24px;
  border: 1px solid #e2e8f0;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 24px rgba(0, 0, 0, 0.03);
}
.top-shell-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.page-title {
  font-size: 22px;
  font-weight: 700;
  color: #0f172a;
}
.page-desc {
  font-size: 13px;
  color: #94a3b8;
  margin-top: 4px;
}

.filter-bar {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.filter-label {
  font-size: 13px;
  color: #64748b;
  white-space: nowrap;
  font-weight: 500;
}
.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.quick-btns {
  display: flex;
  gap: 6px;
}
.quick-btn {
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #64748b;
  cursor: pointer;
  transition: all 0.2s;
  &:hover {
    border-color: #3b82f6;
    color: #3b82f6;
  }
  &.active {
    background: linear-gradient(135deg, #3b82f6, #2563eb);
    color: #fff;
    border-color: transparent;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
  }
}

.info-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  align-items: center;
  padding-top: 16px;
  border-top: 1px solid #f1f5f9;
}
.info-item {
  display: flex;
  align-items: center;
  gap: 6px;
}
.info-label {
  font-size: 11px;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  font-weight: 600;
}
.info-value {
  font-size: 13px;
  color: #334155;
  font-weight: 600;
}
.insight-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  strong {
    font-weight: 700;
  }
}
.chip-good {
  background: rgba(34, 197, 94, 0.08);
  border-color: rgba(34, 197, 94, 0.2);
  color: #16a34a;
}
.chip-warn {
  background: rgba(245, 158, 11, 0.08);
  border-color: rgba(245, 158, 11, 0.2);
  color: #b45309;
}

/* 核心指标 */
.hero-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}
.hero-card {
  position: relative;
  overflow: hidden;
  padding: 20px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid #e2e8f0;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 24px rgba(0, 0, 0, 0.03);
  display: flex;
  align-items: center;
  gap: 14px;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
  }
}
.hero-glow {
  position: absolute;
  right: -30px;
  top: -30px;
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: var(--hc, #3b82f6);
  opacity: 0.06;
}
.hero-icon {
  font-size: 28px;
  flex-shrink: 0;
}
.hero-info {
  flex: 1;
  min-width: 0;
}
.hero-label {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.hero-value {
  margin-top: 6px;
  font-size: 24px;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hero-unit {
  font-size: 12px;
  font-weight: 500;
  color: #94a3b8;
}
.hero-negative .hero-value {
  color: #ef4444;
}

/* 详细指标 */
.section-title {
  position: relative;
  z-index: 1;
  font-size: 16px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 16px;
}
.stats-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.stat-card {
  position: relative;
  overflow: hidden;
  padding: 16px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  display: flex;
  align-items: center;
  gap: 12px;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 100%;
    background: var(--accent, #e2e8f0);
    border-radius: 3px 0 0 3px;
  }
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.06);
  }
}
.stat-icon {
  font-size: 22px;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stat-body {
  flex: 1;
  min-width: 0;
}
.stat-label {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
}
.stat-value {
  margin-top: 4px;
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.stat-unit {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 500;
}
.stat-value.is-negative {
  color: #ef4444;
}
.stat-value.is-positive {
  color: #22c55e;
}

/* 图表 */
.chart-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 16px;
}
.chart-card {
  background: #fff;
  border-radius: 16px;
  padding: 20px;
  border: 1px solid #e2e8f0;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 24px rgba(0, 0, 0, 0.03);
}
.chart-card-full {
  grid-column: 1 / -1;
}
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.chart-title {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}
.chart-subtitle {
  font-size: 12px;
  color: #94a3b8;
  margin-top: 2px;
}
.chart-body {
  min-height: 320px;
}

/* 响应式 */
@media (max-width: 1200px) {
  .hero-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .chart-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 768px) {
  .hero-grid {
    grid-template-columns: 1fr;
  }
  .report-page {
    padding: 16px;
  }
}

:deep(.el-button) {
  border-radius: 8px;
}
:deep(.el-button--primary) {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
  &:hover {
    opacity: 0.9;
  }
}
</style>
