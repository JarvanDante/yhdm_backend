<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElButton,
  ElCard,
  ElInput,
  ElDatePicker,
  ElPagination,
} from "element-plus";
import { requestClient } from "#/api/request";

interface RegisterBonusRecord {
  id: number;
  user_id: number;
  username: string;
  date: string;
  bonus_amount: number;
  trade_no: string;
  register_ip: string;
  device_id: string;
  created_at: string;
}

const tableData = ref<RegisterBonusRecord[]>([]);
const loading = ref(false);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  user_id: "",
  username: "",
  trade_no: "",
  timeRange: [] as string[],
});

function formatAmount(value: number) {
  if (value === undefined || value === null) return "-";
  return Number(value).toFixed(2);
}

async function fetchList() {
  loading.value = true;
  try {
    const [start_time, end_time] = searchForm.timeRange || [];
    const params = {
      user_id: searchForm.user_id ? Number(searchForm.user_id) : undefined,
      username: searchForm.username ? searchForm.username.trim() : undefined,
      trade_no: searchForm.trade_no ? searchForm.trade_no.trim() : undefined,
      start_time: start_time || undefined,
      end_time: end_time || undefined,
      page: pagination.current,
      size: pagination.pageSize,
    };

    const response = await requestClient.get<any>(
      "/balance/register-bonus-records",
      {
        params,
      },
    );

    tableData.value = response.list || [];
    pagination.total = response.total || response.count || 0;
  } catch (error: any) {
    console.error("获取注册送活动发放记录失败:", error);
    ElMessage.error(error?.message || "获取注册送活动发放记录失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchList();
}

function handleReset() {
  searchForm.user_id = "";
  searchForm.username = "";
  searchForm.trade_no = "";
  searchForm.timeRange = [];
  pagination.current = 1;
  fetchList();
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
  fetchList();
});
</script>

<template>
  <div class="p-4">
    <ElCard class="mb-4">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">用户ID</span>
            <ElInput
              v-model="searchForm.user_id"
              placeholder="请输入用户ID"
              clearable
            />
          </div>
          <div class="search-item">
            <span class="search-label">用户名</span>
            <ElInput
              v-model="searchForm.username"
              placeholder="请输入用户名"
              clearable
            />
          </div>
          <div class="search-item">
            <span class="search-label">流水号</span>
            <ElInput
              v-model="searchForm.trade_no"
              placeholder="请输入流水号"
              clearable
            />
          </div>
          <div class="search-item">
            <span class="search-label">时间范围</span>
            <ElDatePicker
              v-model="searchForm.timeRange"
              type="datetimerange"
              value-format="YYYY-MM-DD HH:mm:ss"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              range-separator="-"
              style="width: 320px"
            />
          </div>
          <div class="search-actions">
            <ElButton type="primary" @click="handleSearch">搜索</ElButton>
            <ElButton @click="handleReset">重置</ElButton>
          </div>
        </div>
      </div>
    </ElCard>

    <ElCard>
      <ElTable :data="tableData" v-loading="loading" border>
        <ElTableColumn prop="id" label="ID" width="70" />
        <ElTableColumn prop="user_id" label="用户ID" width="90" />
        <ElTableColumn prop="username" label="用户名" min-width="120" />
        <ElTableColumn prop="date" label="活动日期" min-width="120" />
        <ElTableColumn label="金额" width="120">
          <template #default="{ row }">
            {{ formatAmount(row.bonus_amount) }}
          </template>
        </ElTableColumn>
        <ElTableColumn prop="trade_no" label="流水号" min-width="160" />
        <ElTableColumn prop="register_ip" label="注册IP" min-width="140" />
        <ElTableColumn prop="device_id" label="设备ID" min-width="160" />
        <ElTableColumn prop="created_at" label="发放时间" min-width="160" />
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
    min-width: 70px;
  }

  .search-actions {
    display: flex;
    gap: 8px;
    align-items: center;
  }
}

:deep(.search-form .el-input) {
  width: 200px;
}
</style>
