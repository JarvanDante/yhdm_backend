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
  ElDatePicker,
  ElInputNumber,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { requestClient } from "#/api/request";

// 公告数据类型
interface Notice {
  id: number;
  type: number;
  type_name?: string;
  sort: number;
  title: string;
  content: string;
  url: string;
  start_time: string;
  expired_time: string;
  status: number;
  status_name?: string;
  is_top?: number;
}

// 选项类型
interface Option {
  name: string;
  value: number;
}

// 表格数据
const tableData = ref<Notice[]>([]);
const loading = ref(false);

// 选项列表
const typeOptions = ref<Option[]>([]);
const statusOptions = ref<Option[]>([]);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单
const searchForm = reactive({
  type: "",
  status: "",
});

// 编辑弹窗
const editDialogVisible = ref(false);
const editFormLoading = ref(false);

// 编辑表单数据
const editForm = reactive<Partial<Notice>>({
  id: undefined,
  title: "",
  content: "",
  url: "",
  type: undefined,
  status: 1,
  sort: 0,
  is_top: 0,
});

// 开始时间和结束时间
const startTime = ref("");
const endTime = ref("");

// 判断是新增还是编辑
const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() => (isEdit.value ? "编辑公告" : "添加公告"));

// 获取公告列表
async function fetchNotices() {
  loading.value = true;
  try {
    const params = {
      page: pagination.current,
      size: pagination.pageSize,
      type: searchForm.type !== "" ? searchForm.type : undefined,
      status: searchForm.status !== "" ? searchForm.status : undefined,
    };

    console.log("请求参数:", params);

    const response = await requestClient.get<any>("/app/notices", { params });

    console.log("响应数据:", response);

    // requestClient 返回的是 data 对象
    tableData.value = response.list || [];
    pagination.total = response.total || 0;
    pagination.current = response.current_page || 1;

    // 更新选项列表（只在第一次加载时）
    if (response.type_list && typeOptions.value.length === 0) {
      typeOptions.value = response.type_list;
    }
    if (response.status_list && statusOptions.value.length === 0) {
      statusOptions.value = response.status_list;
    }
  } catch (error) {
    console.error("获取公告列表失败:", error);
    ElMessage.error("获取公告列表失败");
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchNotices();
}

// 重置
function handleReset() {
  searchForm.type = "";
  searchForm.status = "";
  pagination.current = 1;
  fetchNotices();
}

// 添加公告
function handleAdd() {
  // 重置表单
  Object.assign(editForm, {
    id: undefined,
    title: "",
    content: "",
    url: "",
    type: undefined,
    status: 1,
    sort: 0,
    is_top: 0,
  });

  startTime.value = "";
  endTime.value = "";

  editDialogVisible.value = true;
}

// 编辑
function handleEdit(row: Notice) {
  console.log("编辑公告:", row);

  // 设置表单初始值
  Object.assign(editForm, {
    id: row.id,
    title: row.title,
    content: row.content,
    url: row.url,
    type: row.type,
    status: row.status,
    sort: row.sort,
    is_top: row.is_top || 0,
  });

  // 设置时间
  startTime.value = row.start_time || "";
  endTime.value = row.expired_time || "";

  editDialogVisible.value = true;
}

// 提交编辑
async function handleEditSubmit() {
  if (!editForm.title || !editForm.title.trim()) {
    ElMessage.warning("请输入标题");
    return;
  }

  if (!editForm.content || !editForm.content.trim()) {
    ElMessage.warning("请输入公告内容");
    return;
  }

  if (!editForm.type) {
    ElMessage.warning("请选择类型");
    return;
  }

  if (!startTime.value) {
    ElMessage.warning("请选择开始时间");
    return;
  }

  if (!endTime.value) {
    ElMessage.warning("请选择过期时间");
    return;
  }

  editFormLoading.value = true;
  try {
    const params = {
      title: editForm.title,
      content: editForm.content,
      url: editForm.url || "",
      type: editForm.type,
      status: editForm.status,
      sort: editForm.sort || 0,
      is_top: editForm.is_top || 0,
      start_time: startTime.value,
      expired_time: endTime.value,
    };

    console.log(isEdit.value ? "更新参数:" : "创建参数:", params);

    if (isEdit.value) {
      // 编辑模式，需要传 id
      await requestClient.post("/app/update-notice", {
        id: editForm.id,
        ...params,
      });
      ElMessage.success("更新成功");
    } else {
      // 新增模式
      await requestClient.post("/app/create-notice", params);
      ElMessage.success("添加成功");
    }

    editDialogVisible.value = false;
    fetchNotices();
  } catch (error: any) {
    console.error(isEdit.value ? "更新失败:" : "添加失败:", error);
    ElMessage.error(error.message || (isEdit.value ? "更新失败" : "添加失败"));
  } finally {
    editFormLoading.value = false;
  }
}

// 取消编辑
function handleEditCancel() {
  editDialogVisible.value = false;
}

// 删除
async function handleDelete(row: Notice) {
  try {
    await ElMessageBox.confirm(
      `确定要删除公告 "${row.title}" 吗？此操作不可恢复。`,
      "确认删除",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
      }
    );

    loading.value = true;

    await requestClient.post("/app/delete-notice", {
      id: row.id,
    });

    ElMessage.success("删除成功");
    fetchNotices();
  } catch (error: any) {
    if (error !== "cancel") {
      console.error("删除失败:", error);
      ElMessage.error(error.message || "删除失败");
    }
  } finally {
    loading.value = false;
  }
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchNotices();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchNotices();
}

// 页面加载时获取数据
onMounted(() => {
  fetchNotices();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">类型</span>
            <ElSelect
              v-model="searchForm.type"
              placeholder="请选择类型"
              clearable
              style="width: 150px"
            >
              <ElOption
                v-for="item in typeOptions"
                :key="item.value"
                :label="item.name"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="search-item">
            <span class="search-label">状态</span>
            <ElSelect
              v-model="searchForm.status"
              placeholder="请选择状态"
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
        <ElButton type="primary" @click="handleAdd">添加公告</ElButton>
      </div>

      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn prop="id" label="ID" width="70" align="center" />
        <ElTableColumn
          prop="title"
          label="标题"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="content"
          label="公告内容"
          min-width="200"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="type_name"
          label="类型"
          width="100"
          align="center"
        />
        <ElTableColumn
          prop="url"
          label="链接地址"
          min-width="120"
          show-overflow-tooltip
        />
        width="120" show-overflow-tooltip />
        <ElTableColumn prop="start_time" label="开始时间" width="150" />
        <ElTableColumn prop="expired_time" label="结束时间" width="150" />
        <ElTableColumn prop="status" label="状态" width="80" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ row.status === 1 ? "启用" : "禁用" }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="sort" label="排序" width="70" align="center" />
        <ElTableColumn label="操作" width="130" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton type="primary" link size="small" @click="handleEdit(row)">
              编辑
            </ElButton>
            <ElButton
              type="danger"
              link
              size="small"
              @click="handleDelete(row)"
            >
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
      width="600px"
      :close-on-click-modal="false"
    >
      <ElForm :model="editForm" label-width="120px">
        <ElFormItem label="标题">
          <ElInput
            v-model="editForm.title"
            placeholder="请输入标题"
            clearable
          />
        </ElFormItem>

        <ElFormItem label="公告内容">
          <ElInput
            v-model="editForm.content"
            type="textarea"
            :rows="4"
            placeholder="请输入公告内容"
            clearable
          />
        </ElFormItem>

        <ElFormItem label="链接地址(选填)">
          <ElInput
            v-model="editForm.url"
            placeholder="请输入链接地址"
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

        <ElFormItem label="过期时间">
          <ElDatePicker
            v-model="endTime"
            type="datetime"
            placeholder="请选择过期时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem label="显示顺序">
          <ElInputNumber
            v-model="editForm.sort"
            :min="0"
            :precision="0"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem label="类型">
          <ElSelect
            v-model="editForm.type"
            placeholder="请选择类型"
            style="width: 100%"
          >
            <ElOption
              v-for="item in typeOptions"
              :key="item.value"
              :label="item.name"
              :value="item.value"
            />
          </ElSelect>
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
    .el-input-number,
    .el-select,
    .el-date-picker,
    .el-textarea {
      width: 100%;
    }
  }
}
</style>
