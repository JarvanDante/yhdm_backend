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
  ElSelect,
  ElOption,
  ElTag,
  ElDialog,
  ElForm,
  ElFormItem,
  ElDatePicker,
} from "element-plus";
import { requestClient } from "#/api/request";

interface FlowRequirement {
  id: number;
  site_id: number;
  user_id: number;
  username: string;
  source_type: number;
  trade_no: string;
  amount: number;
  bonus_amount: number;
  flow_multiple: number;
  required_flow: number;
  completed_flow: number;
  remaining_flow: number;
  status: number;
  progress: number;
  start_time: string;
  expire_time: string;
  complete_time: string;
  remark?: string;
  created_at: string;
  updated_at: string;
}

interface FlowOption {
  value: number;
  label: string;
}

const tableData = ref<FlowRequirement[]>([]);
const loading = ref(false);
const flowOptions = ref<FlowOption[]>([]);

const { t } = useI18n();

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  username: "",
  user_id: "",
  status: "",
  source_type: "",
  timeRange: [] as string[],
});

const sourceTypeOptions = computed(() => flowOptions.value);

const statusOptions = computed(() => [
  { label: t("flowRequirements.option.status.inProgress"), value: 1 },
  { label: t("flowRequirements.option.status.completed"), value: 2 },
  { label: t("flowRequirements.option.status.expired"), value: 3 },
  { label: t("flowRequirements.option.status.closed"), value: 4 },
]);

function formatSourceType(type: number) {
  const item = sourceTypeOptions.value.find((opt) => opt.value === type);
  return item?.label || "-";
}

function formatStatus(status: number) {
  const item = statusOptions.value.find((opt) => opt.value === status);
  return item?.label || "-";
}

function formatAmount(value: number) {
  if (value === undefined || value === null) return "-";
  return Number(value).toFixed(2);
}

async function fetchFlowRequirements() {
  loading.value = true;
  try {
    const [start_time, end_time] = searchForm.timeRange || [];
    const params = {
      username: searchForm.username || undefined,
      user_id: searchForm.user_id || undefined,
      status: searchForm.status !== "" ? Number(searchForm.status) : undefined,
      source_type:
        searchForm.source_type !== ""
          ? Number(searchForm.source_type)
          : undefined,
      start_time: start_time || undefined,
      end_time: end_time || undefined,
      page: pagination.current,
      size: pagination.pageSize,
    };

    const response = await requestClient.get<any>(
      "/balance/flow-requirements",
      {
        params,
      },
    );

    if (response?.success === false) {
      ElMessage.error(
        response?.message || t("flowRequirements.message.fetchFailed"),
      );
      return;
    }

    tableData.value = response.list || [];
    pagination.total = response.total || response.count || 0;
    pagination.current = response.current_page || pagination.current;
  } catch (error: any) {
    console.error("获取流水要求失败:", error);
    ElMessage.error(error.message || t("flowRequirements.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

async function fetchFlowOptions() {
  try {
    const response = await requestClient.get<any>("/balance/flow-options");
    if (response?.success === false) {
      ElMessage.error(
        response?.message || t("flowRequirements.message.optionsFailed"),
      );
      return;
    }
    flowOptions.value = response.list || [];
  } catch (error: any) {
    console.error("获取流水类型选项失败:", error);
    ElMessage.error(
      error.message || t("flowRequirements.message.optionsFailed"),
    );
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchFlowRequirements();
}

function handleReset() {
  searchForm.username = "";
  searchForm.user_id = "";
  searchForm.status = "";
  searchForm.source_type = "";
  searchForm.timeRange = [];
  pagination.current = 1;
  fetchFlowRequirements();
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchFlowRequirements();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchFlowRequirements();
}

const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const editFormRef = ref<InstanceType<typeof ElForm>>();

const editForm = reactive<{
  id?: number;
  status: number;
  remark: string;
  expire_time: string;
}>({
  id: undefined,
  status: 1,
  remark: "",
  expire_time: "",
});

const editRules = computed(() => ({
  status: [
    {
      required: true,
      message: t("flowRequirements.message.statusRequired"),
      trigger: "change",
    },
  ],
}));

function resetEditForm() {
  Object.assign(editForm, {
    id: undefined,
    status: 1,
    remark: "",
    expire_time: "",
  });
  editFormRef.value?.clearValidate();
}

function handleEdit(row: FlowRequirement) {
  Object.assign(editForm, {
    id: row.id,
    status: row.status,
    remark: row.remark || "",
    expire_time: row.expire_time || "",
  });
  editDialogVisible.value = true;
}

async function handleEditSubmit() {
  const valid = await editFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  editFormLoading.value = true;
  try {
    const response = await requestClient.post(
      "/balance/flow-requirement/update",
      {
        id: editForm.id,
        status: Number(editForm.status),
        remark: editForm.remark || "",
        expire_time: editForm.expire_time || "",
      },
    );

    if (response?.success === false) {
      ElMessage.error(
        response?.message || t("flowRequirements.message.updateFailed"),
      );
      return;
    }

    ElMessage.success(
      response?.message || t("flowRequirements.message.updateSuccess"),
    );
    editDialogVisible.value = false;
    fetchFlowRequirements();
  } catch (error: any) {
    console.error("更新失败:", error);
    ElMessage.error(
      error.message || t("flowRequirements.message.updateFailed"),
    );
  } finally {
    editFormLoading.value = false;
  }
}

function handleEditCancel() {
  editDialogVisible.value = false;
}

onMounted(() => {
  fetchFlowOptions();
  fetchFlowRequirements();
});
</script>

<template>
  <div class="p-4">
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">{{
              t("flowRequirements.search.username")
            }}</span>
            <ElInput
              v-model="searchForm.username"
              :placeholder="t('flowRequirements.search.usernamePlaceholder')"
              clearable
              style="width: 160px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">{{
              t("flowRequirements.search.userId")
            }}</span>
            <ElInput
              v-model="searchForm.user_id"
              :placeholder="t('flowRequirements.search.userIdPlaceholder')"
              clearable
              style="width: 140px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">{{
              t("flowRequirements.search.ruleType")
            }}</span>
            <ElSelect
              v-model="searchForm.source_type"
              :placeholder="t('flowRequirements.search.selectPlaceholder')"
              clearable
              style="width: 160px"
            >
              <ElOption
                v-for="item in sourceTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-item">
            <span class="search-label">{{
              t("flowRequirements.search.status")
            }}</span>
            <ElSelect
              v-model="searchForm.status"
              :placeholder="t('flowRequirements.search.selectPlaceholder')"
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

          <div class="search-item">
            <span class="search-label">{{
              t("flowRequirements.search.timeRange")
            }}</span>
            <ElDatePicker
              v-model="searchForm.timeRange"
              type="datetimerange"
              value-format="YYYY-MM-DD HH:mm:ss"
              :start-placeholder="t('flowRequirements.search.startTime')"
              :end-placeholder="t('flowRequirements.search.endTime')"
              range-separator="-"
              style="width: 320px"
            />
          </div>

          <div class="search-actions">
            <ElButton type="primary" @click="handleSearch">
              {{ t("flowRequirements.search.search") }}
            </ElButton>
            <ElButton @click="handleReset">
              {{ t("flowRequirements.search.reset") }}
            </ElButton>
          </div>
        </div>
      </div>
    </ElCard>

    <ElCard shadow="never">
      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn
          prop="username"
          :label="t('flowRequirements.table.username')"
          min-width="110"
        />
        <ElTableColumn
          prop="user_id"
          :label="t('flowRequirements.table.userId')"
          min-width="80"
        />
        <ElTableColumn
          prop="source_type"
          :label="t('flowRequirements.table.ruleType')"
          min-width="100"
        >
          <template #default="{ row }">
            {{ formatSourceType(row.source_type) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="trade_no"
          :label="t('flowRequirements.table.sourceOrder')"
          min-width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="amount"
          :label="t('flowRequirements.table.amount')"
          min-width="80"
        >
          <template #default="{ row }">
            {{ formatAmount(row.amount) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="bonus_amount"
          :label="t('flowRequirements.table.bonus')"
          min-width="80"
        >
          <template #default="{ row }">
            {{ formatAmount(row.bonus_amount) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="flow_multiple"
          :label="t('flowRequirements.table.multiple')"
          min-width="70"
        >
          <template #default="{ row }">
            <span style="color: red; font-weight: bold">{{
              Math.round(Number(row.flow_multiple || 0))
            }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="required_flow"
          :label="t('flowRequirements.table.requiredFlow')"
          min-width="90"
        >
          <template #default="{ row }">
            {{ formatAmount(row.required_flow) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="completed_flow"
          :label="t('flowRequirements.table.completed')"
          min-width="90"
        >
          <template #default="{ row }">
            {{ formatAmount(row.completed_flow) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="remaining_flow"
          :label="t('flowRequirements.table.remaining')"
          min-width="90"
        >
          <template #default="{ row }">
            {{ formatAmount(row.remaining_flow) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="progress"
          :label="t('flowRequirements.table.progress')"
          min-width="70"
        >
          <template #default="{ row }">
            <span style="color: #67c23a; font-weight: bold"
              >{{ Number(row.progress || 0).toFixed(2) }}%</span
            >
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="status"
          :label="t('flowRequirements.table.status')"
          min-width="90"
          align="center"
        >
          <template #default="{ row }">
            <ElTag
              :type="
                row.status === 2
                  ? 'success'
                  : row.status === 1
                    ? 'danger'
                    : 'info'
              "
              size="small"
            >
              {{ formatStatus(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="start_time"
          :label="t('flowRequirements.table.startTime')"
          min-width="140"
        />
        <ElTableColumn
          prop="expire_time"
          :label="t('flowRequirements.table.expireTime')"
          min-width="140"
        />
        <ElTableColumn
          prop="complete_time"
          :label="t('flowRequirements.table.completeTime')"
          min-width="140"
        />
        <ElTableColumn
          prop="remark"
          :label="t('flowRequirements.table.remark')"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('flowRequirements.table.createdAt')"
          min-width="140"
        />
        <ElTableColumn
          :label="t('flowRequirements.table.action')"
          width="90"
          align="center"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton type="primary" link size="small" @click="handleEdit(row)">
              {{ t("flowRequirements.table.edit") }}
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

    <ElDialog
      v-model="editDialogVisible"
      :title="t('flowRequirements.dialog.title')"
      width="520px"
      :close-on-click-modal="false"
    >
      <ElForm
        ref="editFormRef"
        :model="editForm"
        :rules="editRules"
        label-width="90px"
      >
        <ElFormItem prop="status" :label="t('flowRequirements.dialog.status')">
          <ElSelect
            v-model="editForm.status"
            :placeholder="t('flowRequirements.search.selectPlaceholder')"
            style="width: 100%"
          >
            <ElOption
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem
          prop="expire_time"
          :label="t('flowRequirements.dialog.expireTime')"
        >
          <ElDatePicker
            v-model="editForm.expire_time"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="t('flowRequirements.search.selectPlaceholder')"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem prop="remark" :label="t('flowRequirements.dialog.remark')">
          <ElInput
            v-model="editForm.remark"
            type="textarea"
            :rows="3"
            :placeholder="t('flowRequirements.dialog.remark')"
          />
        </ElFormItem>
      </ElForm>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleEditCancel">
            {{ t("flowRequirements.dialog.cancel") }}
          </ElButton>
          <ElButton
            type="primary"
            :loading="editFormLoading"
            @click="handleEditSubmit"
          >
            {{ t("flowRequirements.dialog.confirm") }}
          </ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.search-form {
  .search-row {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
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
    margin-left: auto;
    display: flex;
    gap: 8px;
  }
}
</style>
