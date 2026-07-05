<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElMessageBox,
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
  ElInputNumber,
} from "element-plus";
import { requestClient } from "#/api/request";

interface FlowRule {
  id: number;
  site_id?: number;
  rule_name: string;
  rule_type: number;
  flow_multiple: number;
  expire_days: number;
  status: number;
  sort: number;
  remark?: string;
  created_at: string;
  updated_at: string;
}

interface FlowOption {
  value: number;
  label: string;
}

const { t } = useI18n();

const tableData = ref<FlowRule[]>([]);
const loading = ref(false);
const flowOptions = ref<FlowOption[]>([]);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  rule_name: "",
  rule_type: "",
  status: "",
});

const ruleTypeOptions = computed(() => flowOptions.value);

const statusOptions = computed(() => [
  { label: t("flowRule.option.status.enabled"), value: 1 },
  { label: t("flowRule.option.status.disabled"), value: 0 },
]);

async function fetchFlowRules() {
  loading.value = true;
  try {
    const params = {
      rule_name: searchForm.rule_name || undefined,
      rule_type:
        searchForm.rule_type !== "" ? Number(searchForm.rule_type) : undefined,
      status: searchForm.status !== "" ? Number(searchForm.status) : undefined,
      page: pagination.current,
      size: pagination.pageSize,
    };

    const response = await requestClient.get<any>("/balance/flow-rules", {
      params,
    });

    tableData.value = response.list || [];
    pagination.total = response.total || response.count || 0;
    pagination.current = response.current_page || pagination.current;
  } catch (error: any) {
    console.error("获取流水规则失败:", error);
    ElMessage.error(error.message || t("flowRule.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

async function fetchFlowOptions() {
  try {
    const response = await requestClient.get<any>("/balance/flow-options");
    if (response?.success === false) {
      ElMessage.error(response?.message || t("flowRule.message.fetchFailed"));
      return;
    }
    flowOptions.value = response.list || [];
  } catch (error: any) {
    console.error("获取流水类型选项失败:", error);
    ElMessage.error(error.message || t("flowRule.message.fetchFailed"));
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchFlowRules();
}

function handleReset() {
  searchForm.rule_name = "";
  searchForm.rule_type = "";
  searchForm.status = "";
  pagination.current = 1;
  fetchFlowRules();
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchFlowRules();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchFlowRules();
}

function formatRuleType(type: number) {
  const item = ruleTypeOptions.value.find((opt) => opt.value === type);
  return item?.label || "-";
}

function formatStatus(status: number) {
  const item = statusOptions.value.find((opt) => opt.value === status);
  return item?.label || "-";
}

const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const editFormRef = ref<InstanceType<typeof ElForm>>();

const editForm = reactive<Partial<FlowRule>>({
  id: undefined,
  rule_name: "",
  rule_type: 1,
  flow_multiple: 1,
  expire_days: 0,
  status: 1,
  sort: 0,
  remark: "",
});

const editRules = computed(() => ({
  rule_name: [
    {
      required: true,
      message: t("flowRule.message.ruleNameRequired"),
      trigger: "blur",
    },
  ],
  rule_type: [
    {
      required: true,
      message: t("flowRule.message.ruleTypeRequired"),
      trigger: "change",
    },
  ],
  flow_multiple: [
    {
      required: true,
      message: t("flowRule.message.flowMultipleRequired"),
      trigger: "blur",
    },
    {
      type: "number",
      min: 0,
      message: t("flowRule.message.flowMultipleMin"),
      trigger: "blur",
    },
  ],
  expire_days: [
    {
      type: "number",
      min: 0,
      message: t("flowRule.message.expireDaysMin"),
      trigger: "blur",
    },
  ],
  sort: [
    {
      type: "number",
      min: 0,
      message: t("flowRule.message.sortMin"),
      trigger: "blur",
    },
  ],
}));

const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() =>
  isEdit.value ? t("flowRule.dialog.editTitle") : t("flowRule.dialog.addTitle")
);

function resetEditForm() {
  Object.assign(editForm, {
    id: undefined,
    rule_name: "",
    rule_type: 1,
    flow_multiple: 1,
    expire_days: 0,
    status: 1,
    sort: 0,
    remark: "",
  });
  editFormRef.value?.clearValidate();
}

function handleAdd() {
  resetEditForm();
  editDialogVisible.value = true;
}

function handleEdit(row: FlowRule) {
  Object.assign(editForm, {
    id: row.id,
    rule_name: row.rule_name,
    rule_type: row.rule_type,
    flow_multiple: row.flow_multiple,
    expire_days: row.expire_days,
    status: row.status,
    sort: row.sort,
    remark: row.remark || "",
  });
  editDialogVisible.value = true;
}

async function handleEditSubmit() {
  const valid = await editFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  editFormLoading.value = true;
  try {
    const params = {
      rule_name: editForm.rule_name,
      rule_type: Number(editForm.rule_type),
      flow_multiple: Number(editForm.flow_multiple),
      expire_days: Number(editForm.expire_days || 0),
      status: Number(editForm.status ?? 1),
      sort: Number(editForm.sort || 0),
      remark: editForm.remark || "",
    };

    if (isEdit.value) {
      const response = await requestClient.post("/balance/flow-rule/update", {
        id: editForm.id,
        ...params,
      });
      if (!response?.success) {
        ElMessage.error(
          response?.message || t("flowRule.message.updateFailed")
        );
        return;
      }
      ElMessage.success(response?.message || t("flowRule.message.updateSuccess"));
    } else {
      const response = await requestClient.post("/balance/flow-rule/create", params);
      if (!response?.success) {
        ElMessage.error(
          response?.message || t("flowRule.message.createFailed")
        );
        return;
      }
      ElMessage.success(response?.message || t("flowRule.message.createSuccess"));
    }

    editDialogVisible.value = false;
    fetchFlowRules();
  } catch (error: any) {
    console.error(isEdit.value ? "更新失败:" : "添加失败:", error);
    ElMessage.error(
      error.message ||
        (isEdit.value
          ? t("flowRule.message.updateFailed")
          : t("flowRule.message.createFailed"))
    );
  } finally {
    editFormLoading.value = false;
  }
}

function handleEditCancel() {
  editDialogVisible.value = false;
}

async function handleDelete(row: FlowRule) {
  try {
    await ElMessageBox.confirm(
      t("flowRule.message.deleteConfirm", { name: row.rule_name }),
      t("flowRule.button.delete"),
      {
        confirmButtonText: t("flowRule.button.confirm"),
        cancelButtonText: t("flowRule.button.cancel"),
        type: "warning",
      }
    );

    loading.value = true;

    await requestClient.post("/balance/flow-rule/delete", {
      id: row.id,
    });

    ElMessage.success(t("flowRule.message.deleteSuccess"));
    fetchFlowRules();
  } catch (error: any) {
    if (error !== "cancel") {
      console.error("删除失败:", error);
      ElMessage.error(error.message || t("flowRule.message.deleteFailed"));
    }
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchFlowOptions();
  fetchFlowRules();
});
</script>

<template>
  <div class="p-4">
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">{{ t("flowRule.search.ruleType") }}</span>
            <ElSelect
              v-model="searchForm.rule_type"
              :placeholder="t('flowRule.search.ruleTypePlaceholder')"
              clearable
              style="width: 160px"
            >
              <ElOption
                v-for="item in ruleTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-item">
            <span class="search-label">{{ t("flowRule.search.status") }}</span>
            <ElSelect
              v-model="searchForm.status"
              :placeholder="t('flowRule.search.statusPlaceholder')"
              clearable
              style="width: 120px"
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
            <span class="search-label">{{ t("flowRule.search.ruleName") }}</span>
            <ElInput
              v-model="searchForm.rule_name"
              :placeholder="t('flowRule.search.ruleNamePlaceholder')"
              clearable
              style="width: 200px"
            />
          </div>

          <div class="search-actions">
            <ElButton type="primary" @click="handleSearch">
              {{ t("flowRule.search.query") }}
            </ElButton>
            <ElButton @click="handleReset">{{ t("flowRule.search.reset") }}</ElButton>
          </div>
        </div>
      </div>
    </ElCard>

    <ElCard shadow="never">
      <div class="mb-4">
        <ElButton type="primary" @click="handleAdd">
          {{ t("flowRule.button.add") }}
        </ElButton>
      </div>

      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn
          prop="rule_name"
          :label="t('flowRule.table.ruleName')"
          min-width="140"
        />
        <ElTableColumn
          prop="rule_type"
          :label="t('flowRule.table.ruleType')"
          min-width="120"
        >
          <template #default="{ row }">
            {{ formatRuleType(row.rule_type) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="flow_multiple"
          :label="t('flowRule.table.flowMultiple')"
          min-width="100"
        >
          <template #default="{ row }">
            {{ Number(row.flow_multiple).toFixed(2) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="expire_days"
          :label="t('flowRule.table.expireDays')"
          min-width="90"
        >
          <template #default="{ row }">
            {{ row.expire_days }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="status"
          :label="t('flowRule.table.status')"
          min-width="90"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ formatStatus(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="sort"
          :label="t('flowRule.table.sort')"
          min-width="80"
        />
        <ElTableColumn
          prop="remark"
          :label="t('flowRule.table.remark')"
          min-width="200"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="created_at"
          :label="t('flowRule.table.createdAt')"
          min-width="160"
        />
        <ElTableColumn
          :label="t('flowRule.table.actions')"
          width="150"
          align="center"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton type="primary" link size="small" @click="handleEdit(row)">
              {{ t("flowRule.button.edit") }}
            </ElButton>
            <ElButton type="danger" link size="small" @click="handleDelete(row)">
              {{ t("flowRule.button.delete") }}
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
      :title="dialogTitle"
      width="600px"
      :close-on-click-modal="false"
    >
      <ElForm ref="editFormRef" :model="editForm" :rules="editRules" label-width="110px">
        <ElFormItem prop="rule_name" :label="t('flowRule.dialog.ruleName')">
          <ElInput
            v-model="editForm.rule_name"
            :placeholder="t('flowRule.search.ruleNamePlaceholder')"
          />
        </ElFormItem>

        <ElFormItem prop="rule_type" :label="t('flowRule.dialog.ruleType')">
          <ElSelect
            v-model="editForm.rule_type"
            :placeholder="t('flowRule.search.ruleTypePlaceholder')"
            style="width: 100%"
          >
            <ElOption
              v-for="item in ruleTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem prop="flow_multiple" :label="t('flowRule.dialog.flowMultiple')">
          <ElInputNumber
            v-model="editForm.flow_multiple"
            :min="0"
            :step="0.1"
            :precision="2"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem prop="expire_days" :label="t('flowRule.dialog.expireDays')">
          <ElInputNumber
            v-model="editForm.expire_days"
            :min="0"
            :step="1"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem prop="status" :label="t('flowRule.dialog.status')">
          <ElSelect
            v-model="editForm.status"
            :placeholder="t('flowRule.search.statusPlaceholder')"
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

        <ElFormItem prop="sort" :label="t('flowRule.dialog.sort')">
          <ElInputNumber
            v-model="editForm.sort"
            :min="0"
            :step="1"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem prop="remark" :label="t('flowRule.dialog.remark')">
          <ElInput
            v-model="editForm.remark"
            type="textarea"
            :rows="3"
            :placeholder="t('flowRule.dialog.remark')"
          />
        </ElFormItem>
      </ElForm>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleEditCancel">
            {{ t("flowRule.button.cancel") }}
          </ElButton>
          <ElButton type="primary" :loading="editFormLoading" @click="handleEditSubmit">
            {{ t("flowRule.button.confirm") }}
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
