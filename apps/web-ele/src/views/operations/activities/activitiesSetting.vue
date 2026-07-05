<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElButton,
  ElCard,
  ElInput,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInputNumber,
  ElDatePicker,
  ElTag,
  ElTooltip,
  ElRadioGroup,
  ElRadio,
  ElSelect,
  ElOption,
} from "element-plus";
import { requestClient } from "#/api/request";

interface SiteActivity {
  id: number;
  site_code: string;
  activity_id: number;
  name: string;
  code: string;
  description: string;
  start_time: string;
  end_time: string;
  fixed_params: string;
  status: number;
  sort: number;
  table: string;
  uri: string;
  created_at: string;
  updated_at: string;
}

interface ParamOption {
  label: string;
  value: string;
}

interface ActivityParamField {
  name: string;
  label: string;
  type: string;
  options?: ParamOption[];
}

const tableData = ref<SiteActivity[]>([]);
const loading = ref(false);

const searchForm = reactive({
  activity_id: "",
  code: "",
});

async function fetchList() {
  loading.value = true;
  try {
    const params: Record<string, any> = {};
    if (searchForm.activity_id) {
      params.activity_id = Number(searchForm.activity_id);
    }
    if (searchForm.code) {
      params.code = searchForm.code.trim();
    }

    const response = await requestClient.get<any>("/app/site-activity-list", {
      params,
    });

    tableData.value = response.list || [];
  } catch (error) {
    console.error("获取活动配置失败:", error);
    ElMessage.error("获取活动配置失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  fetchList();
}

function handleReset() {
  searchForm.activity_id = "";
  searchForm.code = "";
  fetchList();
}

const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const paramFields = ref<ActivityParamField[]>([]);
const paramValues = reactive<Record<string, string | number>>({});
const paramLoading = ref(false);

const editForm = reactive<Partial<SiteActivity>>({
  id: undefined,
  activity_id: undefined,
  code: "",
  name: "",
  description: "",
  status: 1,
  sort: 0,
  fixed_params: "",
});

const startTime = ref("");
const endTime = ref("");

function resetParamValues() {
  Object.keys(paramValues).forEach((key) => {
    delete paramValues[key];
  });
}

function applyParamValues(
  fields: ActivityParamField[],
  values: Record<string, string>,
) {
  const fieldList = [...(fields || [])];
  const signinPriority: Record<string, number> = {
    min_recharge_amount: 0,
    min_valid_bet_amount: 1,
  };
  fieldList.sort((a, b) => {
    const pa = signinPriority[a.name];
    const pb = signinPriority[b.name];
    const hasPa = pa !== undefined;
    const hasPb = pb !== undefined;
    if (hasPa && hasPb) return pa - pb;
    if (hasPa) return -1;
    if (hasPb) return 1;
    return 0;
  });

  paramFields.value = fieldList;
  resetParamValues();

  paramFields.value.forEach((field) => {
    const rawValue = values?.[field.name];
    if (field.type === "number" || field.type === "int") {
      paramValues[field.name] =
        rawValue !== undefined && rawValue !== "" ? Number(rawValue) : 0;
    } else {
      paramValues[field.name] = rawValue ?? "";
    }
  });
}

async function fetchActivityParams(activityId: number) {
  if (!activityId) {
    paramFields.value = [];
    resetParamValues();
    return;
  }

  paramLoading.value = true;
  try {
    const response = await requestClient.get<any>("/app/site-activity-params", {
      params: { activity_id: activityId },
    });

    applyParamValues(response.fields || [], response.values || {});
  } catch (error: any) {
    console.error("获取活动参数失败:", error);
    ElMessage.error(error?.message || "获取活动参数失败");
    paramFields.value = [];
    resetParamValues();
  } finally {
    paramLoading.value = false;
  }
}

function handleEdit(row: SiteActivity) {
  Object.assign(editForm, {
    id: row.id,
    activity_id: row.activity_id,
    code: row.code,
    name: row.name,
    description: row.description || "",
    status: row.status,
    sort: row.sort,
    fixed_params: row.fixed_params || "",
  });

  startTime.value = row.start_time || "";
  endTime.value = row.end_time || "";
  paramFields.value = [];
  resetParamValues();
  if (row.table) {
    fetchActivityParams(row.activity_id);
  }

  editDialogVisible.value = true;
}

function handleEditCancel() {
  editDialogVisible.value = false;
  paramFields.value = [];
  resetParamValues();
}

function validateFixedParams(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

async function handleEditSubmit() {
  if (!editForm.activity_id && !editForm.code) {
    ElMessage.warning("活动ID或编码不能为空");
    return;
  }

  const hasParamFields = paramFields.value.length > 0;
  if (!hasParamFields) {
    if (!validateFixedParams(editForm.fixed_params || "")) {
      ElMessage.warning("固定参数必须是合法的 JSON");
      return;
    }
  }

  editFormLoading.value = true;
  try {
    const payload: Record<string, any> = {
      activity_id: editForm.activity_id,
      code: editForm.code,
      description: editForm.description || "",
      start_time: startTime.value || "",
      end_time: endTime.value || "",
      status: editForm.status ?? 0,
      sort: editForm.sort ?? 0,
    };

    if (hasParamFields) {
      const paramValuesPayload: Record<string, string> = {};
      paramFields.value.forEach((field) => {
        const value = paramValues[field.name];
        if (value !== undefined && value !== null && value !== "") {
          paramValuesPayload[field.name] = String(value);
        }
      });
      payload.param_values = paramValuesPayload;
    } else {
      payload.fixed_params = (editForm.fixed_params || "").trim();
    }

    const response = await requestClient.post<any>(
      "/app/update-site-activity",
      payload,
    );

    ElMessage.success(response?.message || "更新成功");
    editDialogVisible.value = false;
    fetchList();
  } catch (error) {
    console.error("更新活动配置失败:", error);
    ElMessage.error("更新活动配置失败");
  } finally {
    editFormLoading.value = false;
  }
}

function formatFixedParams(value: string) {
  if (!value) return "-";
  const text = value.replace(/\s+/g, " ");
  return text.length > 80 ? `${text.slice(0, 80)}...` : text;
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
            <span class="search-label">活动ID</span>
            <ElInput
              v-model="searchForm.activity_id"
              placeholder="请输入活动ID"
              clearable
            />
          </div>
          <div class="search-item">
            <span class="search-label">活动编码</span>
            <ElInput
              v-model="searchForm.code"
              placeholder="请输入活动编码"
              clearable
            />
          </div>
          <ElButton type="primary" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </div>
      </div>
    </ElCard>

    <ElCard>
      <ElTable :data="tableData" v-loading="loading" border>
        <ElTableColumn prop="id" label="ID" width="40" />
        <ElTableColumn prop="activity_id" label="活动ID" width="70" />
        <ElTableColumn prop="name" label="活动名称" min-width="110" />
        <ElTableColumn prop="code" label="活动编码" width="95" />
        <ElTableColumn prop="start_time" label="开始时间" min-width="160" />
        <ElTableColumn prop="end_time" label="结束时间" min-width="160" />
        <ElTableColumn label="固定参数" min-width="240">
          <template #default="{ row }">
            <ElTooltip
              v-if="row.fixed_params"
              :content="row.fixed_params"
              placement="top"
            >
              <span class="text-ellipsis">
                {{ formatFixedParams(row.fixed_params) }}
              </span>
            </ElTooltip>
            <span v-else>-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="状态" width="70">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'info'">
              {{ row.status === 1 ? "启用" : "禁用" }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="sort" label="排序" width="60" />
        <ElTableColumn label="URI" min-width="130">
          <template #default="{ row }">
            <span>{{ row.uri || "-" }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="description" label="描述" min-width="180" />
        <ElTableColumn label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <ElButton type="primary" link @click="handleEdit(row)"
              >编辑</ElButton
            >
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>

    <ElDialog
      v-model="editDialogVisible"
      title="编辑活动配置"
      width="720px"
      :close-on-click-modal="false"
    >
      <ElForm :model="editForm" label-width="120px">
        <ElFormItem label="活动名称">
          <ElInput v-model="editForm.name" disabled />
        </ElFormItem>
        <ElFormItem label="活动编码">
          <ElInput v-model="editForm.code" disabled />
        </ElFormItem>
        <ElFormItem label="活动描述">
          <ElInput
            v-model="editForm.description"
            placeholder="请输入活动描述"
            clearable
          />
        </ElFormItem>
        <ElFormItem label="开始时间">
          <ElDatePicker
            v-model="startTime"
            type="datetime"
            placeholder="请选择开始时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="结束时间">
          <ElDatePicker
            v-model="endTime"
            type="datetime"
            placeholder="请选择结束时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </ElFormItem>
        <div
          v-if="paramFields.length > 0"
          v-loading="paramLoading"
          class="param-section"
        >
          <div class="param-section__title">
            <ElTag type="info">参数配置</ElTag>
            <span class="param-section__desc">参数表字段</span>
          </div>
          <ElFormItem
            v-for="field in paramFields"
            :key="field.name"
            :label="field.label"
            class="param-section__item"
          >
            <ElSelect
              v-if="field.type === 'select'"
              v-model="paramValues[field.name]"
              placeholder="请选择"
              style="width: 100%"
            >
              <ElOption
                v-for="opt in field.options || []"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </ElSelect>
            <ElInput
              v-else-if="field.type === 'text'"
              v-model="paramValues[field.name]"
              placeholder="请输入"
              clearable
            />
            <ElInputNumber
              v-else
              v-model="paramValues[field.name]"
              :min="0"
              :precision="field.type === 'number' ? 2 : 0"
              style="width: 100%"
            />
          </ElFormItem>
        </div>
        <ElFormItem v-else label="固定参数">
          <ElInput
            v-model="editForm.fixed_params"
            type="textarea"
            :rows="6"
            placeholder='JSON格式，例如 {"trigger_event":1}'
          />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElRadioGroup v-model="editForm.status">
            <ElRadio :label="1">启用</ElRadio>
            <ElRadio :label="0">禁用</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInputNumber
            v-model="editForm.sort"
            :min="0"
            :precision="0"
            style="width: 100%"
          />
        </ElFormItem>
      </ElForm>

      <template #footer>
        <ElButton @click="handleEditCancel">取消</ElButton>
        <ElButton
          type="primary"
          :loading="editFormLoading"
          @click="handleEditSubmit"
        >
          确定
        </ElButton>
      </template>
    </ElDialog>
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
}

:deep(.search-form .el-input) {
  width: 220px;
}

.text-ellipsis {
  display: inline-block;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.param-section {
  margin-bottom: 12px;
  padding: 12px 12px 4px;
  border: 1px dashed #d0d7de;
  border-radius: 6px;
  background: #f8fafc;
}

.param-section__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: #374151;
  font-weight: 600;
}

.param-section__desc {
  font-size: 12px;
  color: #6b7280;
}
</style>
