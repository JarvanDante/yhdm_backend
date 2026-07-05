<script lang="ts" setup>
import { ref, reactive, onMounted, computed } from "vue";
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
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { requestClient } from "#/api/request";

interface Item {
  id: number;
  agent_id: number;
  agent_name: string;
  domain: string;
  status: number;
  status_name: string;
  created_at: string;
  updated_at: string;
}

interface OptionItem {
  value: number;
  name: string;
}

const loading = ref(false);
const tableData = ref<Item[]>([]);
const statusOptions = ref<OptionItem[]>([]);
const agentOptions = ref<Array<{ value: number; label: string }>>([]);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  status: "",
  domain: "",
  agent_id: "",
});

async function fetchAgentOptions() {
  try {
    const res = await requestClient.get<any>("/app/options-agent");
    agentOptions.value = res.list || [];
  } catch (e) {
    console.error("获取代理下拉失败", e);
  }
}

async function fetchList() {
  loading.value = true;
  try {
    const params = {
      page: pagination.current,
      size: pagination.pageSize,
      status: searchForm.status !== "" ? Number(searchForm.status) : undefined,
      domain: searchForm.domain || undefined,
      agent_id: searchForm.agent_id !== "" ? Number(searchForm.agent_id) : undefined,
    };

    const res = await requestClient.get<any>("/app/agent-domains", { params });
    tableData.value = res.list || [];
    pagination.total = res.total || 0;
    pagination.current = res.current_page || 1;
    if (statusOptions.value.length === 0) statusOptions.value = res.status_list || [];
  } catch (e: any) {
    ElMessage.error(e.message || "获取代理域名失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
  fetchList();
}

function handleReset() {
  searchForm.status = "";
  searchForm.domain = "";
  searchForm.agent_id = "";
  pagination.current = 1;
  fetchList();
}

const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const editForm = reactive<any>({
  id: undefined,
  agent_id: undefined,
  domain: "",
  status: 1,
});
const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() => (isEdit.value ? "编辑代理域名" : "新增代理域名"));

function handleAdd() {
  Object.assign(editForm, { id: undefined, agent_id: undefined, domain: "", status: 1 });
  editDialogVisible.value = true;
}

function handleEdit(row: Item) {
  // 若当前代理不在下拉选项中（如被禁用），补一个回显选项，避免仅显示ID
  const rowAgentId = Number(row.agent_id);
  if (!agentOptions.value.some((it) => Number(it.value) === rowAgentId)) {
    agentOptions.value.push({
      value: rowAgentId,
      label: row.agent_name || `代理${rowAgentId}`,
    });
  }

  Object.assign(editForm, {
    id: row.id,
    agent_id: rowAgentId,
    domain: row.domain,
    status: row.status,
  });
  editDialogVisible.value = true;
}

async function handleSubmit() {
  if (!editForm.agent_id || !editForm.domain) {
    ElMessage.warning("请填写代理ID和域名");
    return;
  }

  editFormLoading.value = true;
  try {
    const payload = {
      agent_id: Number(editForm.agent_id),
      domain: String(editForm.domain).trim(),
      status: Number(editForm.status),
    };

    if (isEdit.value) {
      await requestClient.post("/app/update-agent-domain", { id: editForm.id, ...payload });
      ElMessage.success("更新成功");
    } else {
      await requestClient.post("/app/create-agent-domain", payload);
      ElMessage.success("新增成功");
    }

    editDialogVisible.value = false;
    fetchList();
  } catch (e: any) {
    ElMessage.error(e.message || (isEdit.value ? "更新失败" : "新增失败"));
  } finally {
    editFormLoading.value = false;
  }
}

async function handleDelete(row: Item) {
  try {
    await ElMessageBox.confirm(`确认删除域名【${row.domain}】吗？`, "提示", { type: "warning" });
    await requestClient.post("/app/delete-agent-domain", { id: row.id });
    ElMessage.success("删除成功");
    fetchList();
  } catch (e: any) {
    if (e !== "cancel") ElMessage.error(e.message || "删除失败");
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
        <ElSelect v-model="searchForm.agent_id" clearable filterable placeholder="代理" style="width: 220px">
          <ElOption v-for="item in agentOptions" :key="item.value" :label="item.label" :value="String(item.value)" />
        </ElSelect>
        <ElInput v-model="searchForm.domain" placeholder="请输入域名" clearable style="width: 260px" />
        <ElSelect v-model="searchForm.status" placeholder="状态" clearable style="width: 160px">
          <ElOption v-for="item in statusOptions" :key="item.value" :label="item.name" :value="String(item.value)" />
        </ElSelect>
        <ElButton type="primary" @click="handleSearch">查询</ElButton>
        <ElButton @click="handleReset">重置</ElButton>
      </div>
    </ElCard>

    <ElCard shadow="never">
      <div class="mb-4">
        <ElButton type="primary" @click="handleAdd">新增域名</ElButton>
      </div>

      <ElTable :data="tableData" v-loading="loading" border stripe>
        <ElTableColumn prop="id" label="ID" width="80" />
        <ElTableColumn prop="agent_id" label="代理ID" width="100" />
        <ElTableColumn prop="agent_name" label="代理名称" min-width="140" />
        <ElTableColumn prop="domain" label="域名" min-width="260" />
        <ElTableColumn prop="status_name" label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'">{{ row.status_name }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="created_at" label="创建时间" width="170" />
        <ElTableColumn prop="updated_at" label="更新时间" width="170" />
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
        <ElFormItem label="代理">
          <ElSelect v-model="editForm.agent_id" filterable placeholder="请选择代理" style="width: 100%">
            <ElOption v-for="item in agentOptions" :key="item.value" :label="item.label" :value="item.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="域名">
          <ElInput v-model="editForm.domain" placeholder="如 a01.jhh5.com 或 *.jhh5.com" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElRadioGroup v-model="editForm.status">
            <ElRadio v-for="item in statusOptions" :key="item.value" :label="item.value">{{ item.name }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="editDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editFormLoading" @click="handleSubmit">确定</ElButton>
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
