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
  ElDatePicker,
  ElSelect,
  ElOption,
  ElTag,
} from "element-plus";
import {
  getBalanceChangesApi,
  getChangeOptionsApi,
} from "#/api/core/balanceChange";
import type { BalanceChangeApi } from "#/api/core/balanceChange";

const { t } = useI18n();

// 表格数据
const tableData = ref<BalanceChangeApi.BalanceChangeItem[]>([]);
const loading = ref(false);

// 交易类型选项
const tradeTypeOptions = ref<Record<string, string>>({});

// 账变类型选项
const changeTypeOptions = computed(() => [
  { label: t("balanceChange.changeType.all"), value: "" },
  { label: t("balanceChange.changeType.deposit"), value: 1 },
  { label: t("balanceChange.changeType.withdrawal"), value: 2 },
]);

// 搜索表单
const searchForm = reactive({
  username: "",
  change_type: "" as number | string,
  trade_type: "" as number | string,
  start_time: "",
  end_time: "",
});

// 日期范围
const dateRange = ref<[string, string] | null>(null);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 交易类型选项列表
const tradeTypeOptionsList = computed(() => {
  const list = [{ label: t("balanceChange.tradeType.all"), value: "" }];
  for (const [key, value] of Object.entries(tradeTypeOptions.value)) {
    list.push({ label: value, value: Number(key) });
  }
  return list;
});

// 页面加载时获取数据
onMounted(async () => {
  await fetchTradeTypeOptions();
  fetchData();
});

// 获取交易类型选项
async function fetchTradeTypeOptions() {
  try {
    const response = await getChangeOptionsApi();
    console.log("交易类型选项响应:", response);
    // 响应数据可能在 data.list 或 data 中
    const respData = (response as any).data || response;
    tradeTypeOptions.value = respData.list || respData || {};
  } catch (error) {
    console.error("获取交易类型选项失败:", error);
  }
}

// 获取数据
async function fetchData() {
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

    const params: BalanceChangeApi.BalanceChangeParams = {
      username: searchForm.username || undefined,
      change_type: searchForm.change_type
        ? Number(searchForm.change_type)
        : undefined,
      trade_type: searchForm.trade_type
        ? Number(searchForm.trade_type)
        : undefined,
      start_time: searchForm.start_time || undefined,
      end_time: searchForm.end_time || undefined,
      page: pagination.current,
      size: pagination.pageSize,
    };

    console.log("请求参数:", params);
    const response = await getBalanceChangesApi(params);
    console.log("响应数据:", response);

    // 处理响应数据
    const respData = (response as any).data || response;
    tableData.value = respData.list || respData || [];
    pagination.total = respData.count || respData.total || 0;
  } catch (error) {
    console.error("获取数据失败:", error);
    ElMessage.error(t("balanceChange.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchData();
}

// 重置
function handleReset() {
  searchForm.username = "";
  searchForm.change_type = "";
  searchForm.trade_type = "";
  searchForm.start_time = "";
  searchForm.end_time = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchData();
}

// 分页大小改变
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchData();
}

// 页码改变
function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchData();
}

// 格式化账变类型
function formatChangeType(type: number) {
  if (type === 1) return t("balanceChange.changeType.deposit");
  if (type === 2) return t("balanceChange.changeType.withdrawal");
  return "-";
}

// 获取账变类型的颜色类
function getChangeTypeClass(type: number) {
  if (type === 1) return "change-type-in"; // 入款 - 绿色
  if (type === 2) return "change-type-out"; // 出款 - 红色
  return "";
}

// 获取交易类型的标签类型（用于 ElTag）
function getTradeTypeTagType(type: number) {
  // 根据交易类型返回不同的颜色
  // 使用循环来分配颜色，确保不同的交易类型有不同的颜色
  const colorArray = ["success", "warning", "danger", "info", "primary"];
  const index = (type - 1) % colorArray.length;
  return colorArray[index];
}

// 格式化交易类型
function formatTradeType(type: number) {
  return tradeTypeOptions.value[type] || "-";
}

// 格式化金额
function formatMoney(money: number) {
  if (money === undefined || money === null) return "-";
  const prefix = money >= 0 ? "+" : "";
  return prefix + money.toFixed(2);
}

// 格式化时间
function formatDateTime(dateTime: string) {
  if (!dateTime) return "-";
  return dateTime;
}

// 金额样式
function getMoneyClass(money: number) {
  if (money > 0) return "text-green-600";
  if (money < 0) return "text-red-600";
  return "";
}
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("balanceChange.search.changeType")
          }}</span>
          <ElSelect
            v-model="searchForm.change_type"
            :placeholder="t('balanceChange.search.changeTypePlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in changeTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("balanceChange.search.tradeType")
          }}</span>
          <ElSelect
            v-model="searchForm.trade_type"
            :placeholder="t('balanceChange.search.tradeTypePlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in tradeTypeOptionsList"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("balanceChange.search.operationTime")
          }}</span>
          <ElDatePicker
            v-model="dateRange"
            type="datetimerange"
            :range-separator="t('balanceChange.search.rangeSeparator')"
            :start-placeholder="t('balanceChange.search.startTime')"
            :end-placeholder="t('balanceChange.search.endTime')"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            clearable
            style="width: 360px"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("balanceChange.search.username")
          }}</span>
          <ElInput
            v-model="searchForm.username"
            :placeholder="t('balanceChange.search.usernamePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <ElButton type="primary" @click="handleSearch">{{
            t("balanceChange.search.query")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("balanceChange.search.reset")
          }}</ElButton>
          <ElButton>{{ t("balanceChange.search.export") }}</ElButton>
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
          :label="t('balanceChange.table.tradeNo')"
          min-width="220"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="username"
          :label="t('balanceChange.table.username')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="change_type"
          :label="t('balanceChange.table.changeType')"
          min-width="80"
        >
          <template #default="{ row }">
            <span :class="getChangeTypeClass(row.change_type)">
              {{ formatChangeType(row.change_type) }}
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="trade_type"
          :label="t('balanceChange.table.tradeType')"
          min-width="100"
        >
          <template #default="{ row }">
            <ElTag :type="getTradeTypeTagType(row.trade_type)">
              {{ formatTradeType(row.trade_type) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="balance_old"
          :label="t('balanceChange.table.balanceOld')"
          min-width="120"
        >
          <template #default="{ row }">
            {{ row.balance_old?.toFixed(2) || "-" }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="money"
          :label="t('balanceChange.table.money')"
          min-width="120"
        >
          <template #default="{ row }">
            <span :class="getMoneyClass(row.money)">
              {{ formatMoney(row.money) }}
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="balance_new"
          :label="t('balanceChange.table.balanceNew')"
          min-width="120"
        >
          <template #default="{ row }">
            {{ row.balance_new?.toFixed(2) || "-" }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="remark"
          :label="t('balanceChange.table.remark')"
          min-width="200"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('balanceChange.table.createdAt')"
          min-width="160"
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

.text-green-600 {
  color: #16a34a;
}

.text-red-600 {
  color: #dc2626;
}

// 账变类型颜色
.change-type-in {
  color: #16a34a; // 绿色 - 入款
  font-weight: 600;
}

.change-type-out {
  color: #dc2626; // 红色 - 出款
  font-weight: 600;
}
</style>
