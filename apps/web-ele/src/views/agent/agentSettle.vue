<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from "vue";
import {
  ElButton,
  ElCard,
  ElDatePicker,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElPagination,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
} from "element-plus";
import { requestClient } from "#/api/request";

interface OptionItem {
  value: number;
  name: string;
}

interface AgentOption {
  value: number;
  label: string;
}

interface SettlementItem {
  id: number;
  stat_date: string;
  agent_id: number;
  agent_name: string;
  member_count: number;
  bet_amount: number;
  valid_amount: number;
  net_amount: number;
  rate: number;
  commission_amount: number;
  settle_status: number;
  settle_status_name: string;
  settled_at?: string;
  created_at?: string;
  updated_at?: string;
}

const API = {
  list: "/app/agent-settlement-daily",
  calc: "/app/calc-agent-settlement-daily",
  settleOne: "/app/settle-agent-settlement-daily",
  settleBatch: "/app/settle-agent-settlement-batch",
  agentOptions: "/app/options-agent",
};

const loading = ref(false);
const settling = ref(false);
const calculating = ref(false);
const tableData = ref<SettlementItem[]>([]);
const statusOptions = ref<OptionItem[]>([]);
const agentOptions = ref<AgentOption[]>([]);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  agent_id: "",
  settle_status: "",
  date_range: [] as string[],
});

const summary = reactive({
  member_count: 0,
  bet_amount: 0,
  valid_amount: 0,
  net_amount: 0,
  commission_amount: 0,
});

const canBatchSettle = computed(() => tableData.value.some((row) => Number(row.settle_status) === 0));

function formatAmount(value: number | string | undefined) {
  const num = Number(value || 0);
  return num.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function statusTagType(status: number) {
  if (status === 1) return "success";
  if (status === 2) return "info";
  return "warning";
}

function buildDateParams() {
  const [start_date, end_date] = searchForm.date_range || [];
  return {
    start_date: start_date || undefined,
    end_date: end_date || undefined,
  };
}

async function fetchAgentOptions() {
  try {
    const res = await requestClient.get<any>(API.agentOptions);
    agentOptions.value = res.list || [];
  } catch (e) {
    console.error("获取代理选项失败", e);
  }
}

function fillSummaryFromList() {
  summary.member_count = tableData.value.reduce((acc, cur) => acc + Number(cur.member_count || 0), 0);
  summary.bet_amount = tableData.value.reduce((acc, cur) => acc + Number(cur.bet_amount || 0), 0);
  summary.valid_amount = tableData.value.reduce((acc, cur) => acc + Number(cur.valid_amount || 0), 0);
  summary.net_amount = tableData.value.reduce((acc, cur) => acc + Number(cur.net_amount || 0), 0);
  summary.commission_amount = tableData.value.reduce((acc, cur) => acc + Number(cur.commission_amount || 0), 0);
}

async function fetchList() {
  loading.value = true;
  try {
    const params = {
      page: pagination.current,
      size: pagination.pageSize,
      agent_id: searchForm.agent_id !== "" ? Number(searchForm.agent_id) : undefined,
      settle_status:
        searchForm.settle_status !== "" ? Number(searchForm.settle_status) : undefined,
      ...buildDateParams(),
    };

    const res = await requestClient.get<any>(API.list, { params });
    tableData.value = res.list || [];
    pagination.total = res.total || 0;
    pagination.current = res.current_page || 1;

    if (statusOptions.value.length === 0) {
      statusOptions.value =
        res.status_list || [
          { value: 0, name: "待结算" },
          { value: 1, name: "已结算" },
          { value: 2, name: "已作废" },
        ];
    }

    if (res.summary) {
      summary.member_count = Number(res.summary.member_count || 0);
      summary.bet_amount = Number(res.summary.bet_amount || 0);
      summary.valid_amount = Number(res.summary.valid_amount || 0);
      summary.net_amount = Number(res.summary.net_amount || 0);
      summary.commission_amount = Number(res.summary.commission_amount || 0);
    } else {
      fillSummaryFromList();
    }
  } catch (e: any) {
    ElMessage.error(e.message || "获取代理结算列表失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchList();
}

function handleReset() {
  searchForm.agent_id = "";
  searchForm.settle_status = "";
  searchForm.date_range = [];
  pagination.current = 1;
  fetchList();
}

async function handleCalcDaily() {
  const [start_date, end_date] = searchForm.date_range || [];
  if (!start_date || !end_date) {
    ElMessage.warning("请先选择统计日期范围");
    return;
  }

  calculating.value = true;
  try {
    await requestClient.post(API.calc, {
      start_date,
      end_date,
      agent_id: searchForm.agent_id !== "" ? Number(searchForm.agent_id) : undefined,
    });
    ElMessage.success("统计计算任务已触发");
    fetchList();
  } catch (e: any) {
    ElMessage.error(e.message || "触发统计失败");
  } finally {
    calculating.value = false;
  }
}

async function handleSettleOne(row: SettlementItem) {
  if (Number(row.settle_status) !== 0) {
    ElMessage.warning("该记录不是待结算状态");
    return;
  }

  try {
    await ElMessageBox.confirm(
      `确认结算【${row.agent_name}】 ${row.stat_date} 的佣金 ${formatAmount(row.commission_amount)} 吗？`,
      "确认结算",
      { type: "warning" }
    );

    settling.value = true;
    await requestClient.post(API.settleOne, { id: row.id });
    ElMessage.success("结算成功");
    fetchList();
  } catch (e: any) {
    if (e !== "cancel") {
      ElMessage.error(e.message || "结算失败");
    }
  } finally {
    settling.value = false;
  }
}

async function handleBatchSettle() {
  if (!canBatchSettle.value) {
    ElMessage.warning("当前列表无待结算记录");
    return;
  }

  const [start_date, end_date] = searchForm.date_range || [];
  if (!start_date || !end_date) {
    ElMessage.warning("请先选择批量结算的日期范围");
    return;
  }

  try {
    await ElMessageBox.confirm(
      `确认对 ${start_date} ~ ${end_date} 的待结算记录执行批量结算吗？`,
      "批量结算确认",
      { type: "warning" }
    );

    settling.value = true;
    await requestClient.post(API.settleBatch, {
      start_date,
      end_date,
      agent_id: searchForm.agent_id !== "" ? Number(searchForm.agent_id) : undefined,
    });
    ElMessage.success("批量结算完成");
    fetchList();
  } catch (e: any) {
    if (e !== "cancel") {
      ElMessage.error(e.message || "批量结算失败");
    }
  } finally {
    settling.value = false;
  }
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchList();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchList();
}

onMounted(() => {
  fetchAgentOptions();
  fetchList();
});
</script>

<template>
  <div class="p-4">
    <ElCard class="mb-4" shadow="never">
      <div class="search-row">
        <ElDatePicker
          v-model="searchForm.date_range"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 280px"
        />

        <ElSelect
          v-model="searchForm.agent_id"
          placeholder="代理"
          clearable
          filterable
          style="width: 220px"
        >
          <ElOption
            v-for="item in agentOptions"
            :key="item.value"
            :label="item.label"
            :value="String(item.value)"
          />
        </ElSelect>

        <ElSelect
          v-model="searchForm.settle_status"
          placeholder="结算状态"
          clearable
          style="width: 160px"
        >
          <ElOption
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.name"
            :value="String(item.value)"
          />
        </ElSelect>

        <ElButton type="primary" @click="handleSearch">查询</ElButton>
        <ElButton @click="handleReset">重置</ElButton>
        <ElButton type="success" :loading="calculating" @click="handleCalcDaily">
          生成统计
        </ElButton>
        <ElButton
          type="warning"
          :loading="settling"
          :disabled="!canBatchSettle"
          @click="handleBatchSettle"
        >
          批量结算
        </ElButton>
      </div>
    </ElCard>

    <div class="summary-grid mb-4">
      <ElCard shadow="never">
        <div class="summary-item">
          <div class="label">会员数</div>
          <div class="value">{{ summary.member_count }}</div>
        </div>
      </ElCard>
      <ElCard shadow="never">
        <div class="summary-item">
          <div class="label">总投注</div>
          <div class="value">{{ formatAmount(summary.bet_amount) }}</div>
        </div>
      </ElCard>
      <ElCard shadow="never">
        <div class="summary-item">
          <div class="label">有效投注</div>
          <div class="value">{{ formatAmount(summary.valid_amount) }}</div>
        </div>
      </ElCard>
      <ElCard shadow="never">
        <div class="summary-item">
          <div class="label">总输赢</div>
          <div class="value" :class="Number(summary.net_amount) >= 0 ? 'up' : 'down'">
            {{ formatAmount(summary.net_amount) }}
          </div>
        </div>
      </ElCard>
      <ElCard shadow="never">
        <div class="summary-item">
          <div class="label">预计佣金</div>
          <div class="value primary">{{ formatAmount(summary.commission_amount) }}</div>
        </div>
      </ElCard>
    </div>

    <ElCard shadow="never">
      <ElTable :data="tableData" v-loading="loading" border stripe>
        <ElTableColumn prop="stat_date" label="统计日期" width="110" />
        <ElTableColumn prop="agent_id" label="代理ID" width="90" />
        <ElTableColumn prop="agent_name" label="代理名称" min-width="140" />
        <ElTableColumn prop="member_count" label="会员数" width="90" align="right" />
        <ElTableColumn prop="bet_amount" label="投注金额" min-width="120" align="right">
          <template #default="{ row }">{{ formatAmount(row.bet_amount) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="valid_amount" label="有效投注" min-width="120" align="right">
          <template #default="{ row }">{{ formatAmount(row.valid_amount) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="net_amount" label="会员输赢" min-width="120" align="right">
          <template #default="{ row }">
            <span :class="Number(row.net_amount) >= 0 ? 'up' : 'down'">{{ formatAmount(row.net_amount) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="rate" label="佣金比例" width="100" align="right">
          <template #default="{ row }">{{ Number(row.rate || 0).toFixed(2) }}%</template>
        </ElTableColumn>
        <ElTableColumn prop="commission_amount" label="佣金金额" min-width="120" align="right">
          <template #default="{ row }">{{ formatAmount(row.commission_amount) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="settle_status_name" label="结算状态" width="110" align="center">
          <template #default="{ row }">
            <ElTag :type="statusTagType(Number(row.settle_status))">
              {{ row.settle_status_name || (Number(row.settle_status) === 1 ? '已结算' : '待结算') }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="settled_at" label="结算时间" width="170" />
        <ElTableColumn label="操作" width="120" fixed="right" align="center">
          <template #default="{ row }">
            <ElButton
              type="primary"
              link
              :disabled="Number(row.settle_status) !== 0"
              :loading="settling"
              @click="handleSettleOne(row)"
            >
              结算
            </ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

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

<style scoped>
.search-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.summary-item .label {
  color: #909399;
  font-size: 13px;
}

.summary-item .value {
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
}

.primary {
  color: #409eff;
}

.up {
  color: #67c23a;
}

.down {
  color: #f56c6c;
}

@media (max-width: 1400px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
