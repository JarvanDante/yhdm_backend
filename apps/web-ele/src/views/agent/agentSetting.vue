<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
import {
  ElMessage,
  ElMessageBox,
  ElCard,
  ElButton,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElInput,
  ElSelect,
  ElOption,
  ElTag,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInputNumber,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { requestClient } from "#/api/request";

interface AgentItem {
  id: number;
  parent_id: number;
  agent_code: string;
  agent_name: string;
  status: number;
  status_name: string;
  settle_type: number;
  settle_type_name: string;
  rate: number;
  remark: string;
  created_at: string;
  updated_at: string;
}

interface OptionItem {
  value: number;
  name: string;
}

const loading = ref(false);
const tableData = ref<AgentItem[]>([]);
const statusOptions = ref<OptionItem[]>([]);
const settleTypeOptions = ref<OptionItem[]>([]);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  status: "",
  name: "",
});

async function fetchAgents() {
  loading.value = true;
  try {
    const params = {
      page: pagination.current,
      size: pagination.pageSize,
      status: searchForm.status !== "" ? Number(searchForm.status) : undefined,
      name: searchForm.name || undefined,
    };

    const res = await requestClient.get<any>("/app/agents", { params });
    tableData.value = res.list || [];
    pagination.total = res.total || 0;
    pagination.current = res.current_page || 1;

    if (statusOptions.value.length === 0) {
      statusOptions.value = res.status_list || [];
    }
    if (settleTypeOptions.value.length === 0) {
      settleTypeOptions.value = res.settle_type_list || [];
    }
  } catch (e: any) {
    ElMessage.error(e.message || "获取代理列表失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchAgents();
}

function handleReset() {
  searchForm.status = "";
  searchForm.name = "";
  pagination.current = 1;
  fetchAgents();
}

const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const editForm = reactive<any>({
  id: undefined,
  parent_id: 0,
  agent_code: "",
  agent_name: "",
  status: 1,
  settle_type: 1,
  rate: 0,
  remark: "",
});
const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() => (isEdit.value ? "编辑代理" : "新增代理"));

function handleAdd() {
  Object.assign(editForm, {
    id: undefined,
    parent_id: 0,
    agent_code: "",
    agent_name: "",
    status: 1,
    settle_type: 1,
    rate: 0,
    remark: "",
  });
  editDialogVisible.value = true;
}

function handleEdit(row: AgentItem) {
  Object.assign(editForm, { ...row });
  editDialogVisible.value = true;
}

async function handleEditSubmit() {
  if (!editForm.agent_code || !editForm.agent_name) {
    ElMessage.warning("请填写代理编码和代理名称");
    return;
  }

  editFormLoading.value = true;
  try {
    const payload = {
      parent_id: Number(editForm.parent_id || 0),
      agent_code: String(editForm.agent_code).trim(),
      agent_name: String(editForm.agent_name).trim(),
      status: Number(editForm.status),
      settle_type: Number(editForm.settle_type),
      rate: Number(editForm.rate || 0),
      remark: String(editForm.remark || ""),
    };

    if (isEdit.value) {
      await requestClient.post("/app/update-agent", { id: editForm.id, ...payload });
      ElMessage.success("更新成功");
    } else {
      await requestClient.post("/app/create-agent", payload);
      ElMessage.success("新增成功");
    }

    editDialogVisible.value = false;
    fetchAgents();
  } catch (e: any) {
    ElMessage.error(e.message || (isEdit.value ? "更新失败" : "新增失败"));
  } finally {
    editFormLoading.value = false;
  }
}

async function handleDelete(row: AgentItem) {
  try {
    await ElMessageBox.confirm(`确认删除代理【${row.agent_name}】吗？`, "提示", {
      type: "warning",
    });
    await requestClient.post("/app/delete-agent", { id: row.id });
    ElMessage.success("删除成功");
    fetchAgents();
  } catch (e: any) {
    if (e !== "cancel") {
      ElMessage.error(e.message || "删除失败");
    }
  }
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchAgents();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchAgents();
}

onMounted(() => {
  fetchAgents();
});
</script>

<template>
  <div class="p-4">
    <ElCard class="mb-4" shadow="never">
      <div class="search-row">
        <ElSelect v-model="searchForm.status" placeholder="状态" clearable style="width: 160px">
          <ElOption v-for="item in statusOptions" :key="item.value" :label="item.name" :value="String(item.value)" />
        </ElSelect>
        <ElInput v-model="searchForm.name" placeholder="请输入代理名称" clearable style="width: 220px" />
        <ElButton type="primary" @click="handleSearch">搜索</ElButton>
        <ElButton @click="handleReset">重置</ElButton>
      </div>
    </ElCard>

    <ElCard shadow="never">
      <div class="mb-4">
        <ElButton type="primary" @click="handleAdd">新增代理</ElButton>
      </div>
      <ElTable :data="tableData" v-loading="loading" border stripe>
        <ElTableColumn prop="id" label="ID" width="80" />
        <ElTableColumn prop="agent_code" label="代理编码" min-width="140" />
        <ElTableColumn prop="agent_name" label="代理名称" min-width="140" />
        <ElTableColumn prop="parent_id" label="上级ID" width="100" />
        <ElTableColumn prop="settle_type_name" label="结算方式" width="120" />
        <ElTableColumn prop="rate" label="比例" width="100" />
        <ElTableColumn prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        <ElTableColumn prop="status_name" label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'">{{ row.status_name }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="created_at" label="创建时间" width="170" />
        <ElTableColumn label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <ElButton type="primary" link @click="handleEdit(row)">编辑</ElButton>
            <ElButton type="danger" link @click="handleDelete(row)">删除</ElButton>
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

    <ElDialog v-model="editDialogVisible" :title="dialogTitle" width="560px" :close-on-click-modal="false">
      <ElForm :model="editForm" label-width="100px">
        <ElFormItem label="上级代理ID">
          <ElInputNumber v-model="editForm.parent_id" :min="0" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="代理编码">
          <ElInput v-model="editForm.agent_code" placeholder="请输入代理编码" />
        </ElFormItem>
        <ElFormItem label="代理名称">
          <ElInput v-model="editForm.agent_name" placeholder="请输入代理名称" />
        </ElFormItem>
        <ElFormItem label="结算方式">
          <ElSelect v-model="editForm.settle_type" style="width: 100%">
            <ElOption v-for="item in settleTypeOptions" :key="item.value" :label="item.name" :value="item.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="比例">
          <ElInputNumber v-model="editForm.rate" :min="0" :max="100" :step="0.01" :precision="4" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElRadioGroup v-model="editForm.status">
            <ElRadio v-for="item in statusOptions" :key="item.value" :label="item.value">{{ item.name }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput v-model="editForm.remark" type="textarea" :rows="3" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="editDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editFormLoading" @click="handleEditSubmit">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
.search-row {
  display: flex;
  gap: 10px;
  align-items: center;
}
</style>
