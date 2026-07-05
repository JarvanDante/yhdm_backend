<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
} from "element-plus";
import { requestClient } from "#/api/request";

// 游戏记录数据类型
interface GameRecord {
  id: string;
  username: string;
  user_id: string;
  order_id: string;
  round_id: string;
  game_name: string;
  game_code: string;
  game_type: string;
  platform_code: string;
  bet_amount: string;
  win_amount: string;
  currency: string;
  bet_time: string;
  settle_time: string;
  status: number;
  site_id: number;
  created_at: string;
  updated_at: string;
  raw_data: string;
  remark: string;
}

// 表格数据
const tableData = ref<GameRecord[]>([]);
const loading = ref(false);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单
const searchForm = reactive({
  site_id: 1,
  platform: "", // 默认为空，表示查询所有平台
  start_date: "",
  end_date: "",
  username: "",
  type: 1,
  keywords: "",
});

// 日期范围
const dateRange = ref<[Date, Date] | null>(null);

// 游戏平台选项
const platformOptions = ref<Array<{ label: string; value: string }>>([]);

// 游戏类型选项
const gameTypeOptions = [
  { label: "电子", value: 1 },
  { label: "真人", value: 2 },
  { label: "体育", value: 3 },
  { label: "彩票", value: 4 },
  { label: "棋牌", value: 5 },
];

// 获取游戏平台列表
async function fetchGamePlatforms() {
  try {
    const response = await requestClient.get<any>("/game/game-platforms");

    if (response.platforms && Array.isArray(response.platforms)) {
      // 添加"全部平台"选项
      platformOptions.value = [
        { label: "全部平台", value: "" },
        ...response.platforms.map((platform: any) => ({
          label: platform.name,
          value: platform.platform,
        })),
      ];
    }
  } catch (error) {
    console.error("获取游戏平台列表失败:", error);
    ElMessage.error("获取游戏平台列表失败");
  }
}

// 获取游戏记录列表
async function fetchGameRecords() {
  loading.value = true;
  try {
    const params = {
      site_id: searchForm.site_id,
      platform: searchForm.platform,
      start_date: searchForm.start_date,
      end_date: searchForm.end_date,
      page: pagination.current,
      size: pagination.pageSize,
      username: searchForm.username,
      type: searchForm.type,
      keywords: searchForm.keywords,
    };

    console.log("请求参数:", params);

    const response = await requestClient.post<any>("/game/game-record", params);

    console.log("响应数据:", response);

    // requestClient 返回的是 data 对象
    tableData.value = response.data || [];
    pagination.total = response.total || 0;
    pagination.current = response.current_page || 1;
  } catch (error) {
    console.error("获取游戏记录失败:", error);
    ElMessage.error("获取游戏记录失败");
  } finally {
    loading.value = false;
  }
}

// 处理日期范围变化
function handleDateRangeChange(value: [Date, Date] | null) {
  if (value && value.length === 2) {
    searchForm.start_date = formatDateTime(value[0], "start");
    searchForm.end_date = formatDateTime(value[1], "end");
  } else {
    searchForm.start_date = "";
    searchForm.end_date = "";
  }
}

// 格式化日期时间
function formatDateTime(date: Date, type: "start" | "end"): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  if (type === "start") {
    return `${year}-${month}-${day} 00:00:00`;
  } else {
    return `${year}-${month}-${day} 23:59:59`;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchGameRecords();
}

// 重置
function handleReset() {
  searchForm.platform = "";
  searchForm.start_date = "";
  searchForm.end_date = "";
  searchForm.username = "";
  searchForm.type = 1;
  searchForm.keywords = "";
  dateRange.value = null;
  pagination.current = 1;
  fetchGameRecords();
}

// 导出Excel
function handleExport() {
  ElMessage.info("导出功能待实现");
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchGameRecords();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchGameRecords();
}

// 格式化金额
function formatAmount(amount: number): string {
  return amount?.toFixed(2) || "0.00";
}

// 格式化状态
function formatStatus(status: number): string {
  const statusMap: Record<number, string> = {
    1: "已结算",
    0: "待结算",
    2: "已取消",
  };
  return statusMap[status] || "未知";
}

// 页面加载时获取数据
onMounted(() => {
  fetchGamePlatforms();
  fetchGameRecords();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">会员账号</span>
            <ElInput
              v-model="searchForm.username"
              placeholder="会员账号"
              clearable
              style="width: 120px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">游戏单号</span>
            <ElInput
              v-model="searchForm.keywords"
              placeholder="游戏单号"
              clearable
              style="width: 180px"
            />
          </div>

          <div class="search-item">
            <ElDatePicker
              v-model="dateRange"
              type="datetimerange"
              range-separator="-"
              start-placeholder="2026/01/10 00:00:00"
              end-placeholder="2026/01/10 23:59:59"
              format="YYYY/MM/DD HH:mm:ss"
              value-format="YYYY-MM-DD HH:mm:ss"
              @change="handleDateRangeChange"
              style="width: 400px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">游戏平台:</span>
            <ElSelect
              v-model="searchForm.platform"
              placeholder="请选择游戏平台"
              style="width: 180px"
            >
              <ElOption
                v-for="item in platformOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-item">
            <span class="search-label">游戏类型:</span>
            <ElSelect
              v-model="searchForm.type"
              placeholder="请选择游戏类型"
              style="width: 150px"
            >
              <ElOption
                v-for="item in gameTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-item">
            <span class="search-label">游戏厂商:</span>
            <ElInput placeholder="请选择" readonly style="width: 150px" />
          </div>

          <div class="search-actions">
            <ElButton type="primary" @click="handleSearch">搜索</ElButton>
            <ElButton @click="handleReset">重置</ElButton>
            <ElButton type="success" @click="handleExport">导出Excel</ElButton>
          </div>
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
      >
        <ElTableColumn prop="username" label="会员账号" min-width="120" />
        <ElTableColumn
          prop="order_id"
          label="游戏单号"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn prop="game_name" label="游戏名称" min-width="100" />
        <ElTableColumn
          prop="game_type"
          label="游戏类型"
          min-width="80"
          align="center"
        />
        <ElTableColumn prop="platform_code" label="游戏厂商" min-width="100" />
        <ElTableColumn
          prop="bet_amount"
          label="投注金额"
          min-width="100"
          align="right"
        >
          <template #default="{ row }">
            {{ formatAmount(Number(row.bet_amount)) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="bet_amount"
          label="有效金额"
          min-width="100"
          align="right"
        >
          <template #default="{ row }">
            {{ formatAmount(Number(row.bet_amount)) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="win_amount"
          label="输赢金额"
          min-width="100"
          align="right"
        >
          <template #default="{ row }">
            <span :class="Number(row.win_amount) < 0 ? 'text-red' : ''">
              {{ formatAmount(Number(row.win_amount)) }}
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="currency"
          label="币种"
          min-width="80"
          align="center"
        />
        <ElTableColumn prop="bet_time" label="投注时间" min-width="160" />
        <ElTableColumn
          prop="status"
          label="注单状态"
          min-width="100"
          align="center"
        >
          <template #default="{ row }">
            {{ formatStatus(row.status) }}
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
.search-form {
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .search-item {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .search-label {
    font-size: 14px;
    color: #606266;
    white-space: nowrap;
  }

  .search-actions {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
}

.text-red {
  color: #f56c6c;
}

:deep(.el-table) {
  .el-table__header-wrapper {
    th {
      font-weight: 600;
    }
  }
}

:deep(.el-card) {
  .el-card__body {
    padding: 16px 20px;
  }
}
</style>
