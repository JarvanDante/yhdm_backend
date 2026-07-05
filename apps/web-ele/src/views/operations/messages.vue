<script lang="ts" setup>
import { ref, reactive, onMounted, computed, watch } from "vue";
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
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { requestClient } from "#/api/request";

interface MessageTemplate {
  id: number;
  event_code: string;
  title: string;
  content: string;
  status: number;
  created_at: string;
  updated_at: string;
}

interface Option {
  name: string;
  value: number;
}

const allData = ref<MessageTemplate[]>([]);
const loading = ref(false);

const statusOptions = ref<Option[]>([
  { name: "启用", value: 1 },
  { name: "关闭", value: 0 },
]);

const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

const searchForm = reactive({
  event_code: "",
  title: "",
  status: "",
});

const editDialogVisible = ref(false);
const editFormLoading = ref(false);

const editForm = reactive<Partial<MessageTemplate>>({
  id: undefined,
  event_code: "",
  title: "",
  content: "",
  status: 1,
});

const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() =>
  isEdit.value ? "编辑消息模板" : "添加消息模板"
);

const filteredData = computed(() => {
  let data = allData.value;
  if (searchForm.event_code.trim()) {
    const key = searchForm.event_code.trim().toLowerCase();
    data = data.filter((item) =>
      (item.event_code || "").toLowerCase().includes(key)
    );
  }
  if (searchForm.title.trim()) {
    const key = searchForm.title.trim().toLowerCase();
    data = data.filter((item) =>
      (item.title || "").toLowerCase().includes(key)
    );
  }
  if (searchForm.status !== "") {
    data = data.filter((item) => item.status === Number(searchForm.status));
  }
  return data;
});

const pagedData = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize;
  return filteredData.value.slice(start, start + pagination.pageSize);
});

watch(
  () => filteredData.value.length,
  (len) => {
    pagination.total = len;
    if (pagination.current > Math.ceil(len / pagination.pageSize)) {
      pagination.current = 1;
    }
  }
);

async function fetchMessages() {
  loading.value = true;
  try {
    const params = {
      page: 1,
      size: 1000,
    };
    const response = await requestClient.get<any>("/app/messages", { params });

    allData.value = response.message_list || [];

    if (response.status_list && response.status_list.length > 0) {
      statusOptions.value = response.status_list;
    }
  } catch (error) {
    console.error("获取消息模板列表失败:", error);
    ElMessage.error("获取消息模板列表失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
}

function handleReset() {
  searchForm.event_code = "";
  searchForm.title = "";
  searchForm.status = "";
  pagination.current = 1;
}

function handleAdd() {
  Object.assign(editForm, {
    id: undefined,
    event_code: "",
    title: "",
    content: "",
    status: 1,
  });
  editDialogVisible.value = true;
}

function handleEdit(row: MessageTemplate) {
  Object.assign(editForm, {
    id: row.id,
    event_code: row.event_code,
    title: row.title,
    content: row.content,
    status: row.status,
  });
  editDialogVisible.value = true;
}

async function handleEditSubmit() {
  if (!editForm.event_code || !editForm.event_code.trim()) {
    ElMessage.warning("请输入业务触发编码");
    return;
  }
  if (!editForm.title || !editForm.title.trim()) {
    ElMessage.warning("请输入标题");
    return;
  }
  if (!editForm.content || !editForm.content.trim()) {
    ElMessage.warning("请输入内容");
    return;
  }

  editFormLoading.value = true;
  try {
    const params = {
      event_code: editForm.event_code,
      title: editForm.title,
      content: editForm.content,
      status: editForm.status,
    };

    if (isEdit.value) {
      await requestClient.post("/app/update-message", {
        id: editForm.id,
        ...params,
      });
      ElMessage.success("更新成功");
    } else {
      await requestClient.post("/app/create-message", params);
      ElMessage.success("添加成功");
    }

    editDialogVisible.value = false;
    fetchMessages();
  } catch (error: any) {
    console.error(isEdit.value ? "更新失败:" : "添加失败:", error);
    ElMessage.error(error.message || (isEdit.value ? "更新失败" : "添加失败"));
  } finally {
    editFormLoading.value = false;
  }
}

function handleEditCancel() {
  editDialogVisible.value = false;
}

async function handleDelete(row: MessageTemplate) {
  try {
    await ElMessageBox.confirm(
      `确定要删除消息模板 "${row.title}" 吗？此操作不可恢复。`,
      "确认删除",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
      }
    );

    loading.value = true;
    await requestClient.post("/app/delete-message", { id: row.id });
    ElMessage.success("删除成功");
    fetchMessages();
  } catch (error: any) {
    if (error !== "cancel") {
      console.error("删除失败:", error);
      ElMessage.error(error.message || "删除失败");
    }
  } finally {
    loading.value = false;
  }
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
}

function handleCurrentChange(page: number) {
  pagination.current = page;
}

function getStatusName(status: number) {
  const match = statusOptions.value.find((item) => item.value === status);
  return match ? match.name : status === 1 ? "启用" : "关闭";
}

onMounted(() => {
  fetchMessages();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">编码</span>
            <ElInput
              v-model="searchForm.event_code"
              placeholder="请输入业务触发编码"
              clearable
              style="width: 200px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">标题</span>
            <ElInput
              v-model="searchForm.title"
              placeholder="请输入标题"
              clearable
              style="width: 200px"
            />
          </div>

          <div class="search-item">
            <span class="search-label">状态</span>
            <ElSelect
              v-model="searchForm.status"
              placeholder="请选择"
              clearable
              style="width: 150px"
            >
              <ElOption
                v-for="item in statusOptions"
                :key="item.value"
                :label="item.name"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-actions">
            <ElButton type="primary" @click="handleSearch">搜索</ElButton>
            <ElButton @click="handleReset">重置</ElButton>
          </div>
        </div>
      </div>
    </ElCard>

    <!-- 数据表格 -->
    <ElCard shadow="never">
      <div class="mb-4">
        <ElButton type="primary" @click="handleAdd">添加消息模板</ElButton>
      </div>

      <ElTable
        :data="pagedData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn prop="event_code" label="业务触发编码" min-width="160" />
        <ElTableColumn prop="title" label="标题" min-width="160" />
        <ElTableColumn
          prop="content"
          label="内容"
          min-width="220"
          show-overflow-tooltip
        />
        <ElTableColumn prop="created_at" label="创建时间" width="160" />
        <ElTableColumn prop="updated_at" label="更新时间" width="160" />
        <ElTableColumn label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ getStatusName(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="150" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton type="primary" link size="small" @click="handleEdit(row)">
              编辑
            </ElButton>
            <ElButton type="danger" link size="small" @click="handleDelete(row)">
              删除
            </ElButton>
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

    <!-- 编辑/添加弹窗 -->
    <ElDialog
      v-model="editDialogVisible"
      :title="dialogTitle"
      width="520px"
      :close-on-click-modal="false"
    >
      <ElForm :model="editForm" label-width="110px">
        <ElFormItem label="业务触发编码">
          <ElInput
            v-model="editForm.event_code"
            placeholder="请输入业务触发编码"
            clearable
          />
        </ElFormItem>

        <ElFormItem label="标题">
          <ElInput v-model="editForm.title" placeholder="请输入标题" clearable />
        </ElFormItem>

        <ElFormItem label="内容">
          <ElInput
            v-model="editForm.content"
            type="textarea"
            placeholder="请输入内容"
            :rows="4"
          />
        </ElFormItem>

        <ElFormItem label="状态">
          <ElRadioGroup v-model="editForm.status">
            <ElRadio
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.value"
            >
              {{ item.name }}
            </ElRadio>
          </ElRadioGroup>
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
    white-space: nowrap;
  }

  .search-actions {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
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

:deep(.el-dialog) {
  .el-dialog__body {
    padding: 20px;
  }

  .el-form-item {
    margin-bottom: 18px;

    .el-form-item__label {
      font-weight: 500;
      color: #606266;
    }

    .el-input,
    .el-textarea,
    .el-select {
      width: 100%;
    }
  }
}
</style>
