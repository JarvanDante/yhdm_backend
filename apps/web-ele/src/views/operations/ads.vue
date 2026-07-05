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
  ElImage,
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

// 广告数据类型
interface Ad {
  id: number;
  title: string;
  image: string;
  link: string;
  position: number;
  position_name: string;
  sort: number;
  status: number;
  status_name: string;
  created_at: string;
  updated_at: string;
  start_time?: string;
  expired_time?: string;
}

// 选项类型
interface Option {
  name: string;
  value: number;
}

// 表格数据
const tableData = ref<Ad[]>([]);
const loading = ref(false);

// 选项列表
const positionOptions = ref<Option[]>([]);
const statusOptions = ref<Option[]>([]);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单
const searchForm = reactive({
  status: "",
  position: "",
  title: "",
});

// 获取广告列表
async function fetchAds() {
  loading.value = true;
  try {
    const params = {
      page: pagination.current,
      size: pagination.pageSize,
      status: searchForm.status !== "" ? searchForm.status : undefined,
      position: searchForm.position !== "" ? searchForm.position : undefined,
    };

    console.log("请求参数:", params);

    const response = await requestClient.get<any>("/app/ads", { params });

    console.log("响应数据:", response);

    // requestClient 返回的是 data 对象
    tableData.value = (response.list || []).sort(
      (a: Ad, b: Ad) => (b.sort ?? 0) - (a.sort ?? 0)
    );
    pagination.total = response.total || 0;
    pagination.current = response.current_page || 1;

    // 更新选项列表（只在第一次加载时）
    if (response.position_list && positionOptions.value.length === 0) {
      positionOptions.value = response.position_list;
    }
    if (response.status_list && statusOptions.value.length === 0) {
      statusOptions.value = response.status_list;
    }
  } catch (error) {
    console.error("获取广告列表失败:", error);
    ElMessage.error("获取广告列表失败");
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchAds();
}

// 重置
function handleReset() {
  searchForm.status = "";
  searchForm.position = "";
  searchForm.title = "";
  pagination.current = 1;
  fetchAds();
}

// 添加轮播图
function handleAdd() {
  // 重置表单
  Object.assign(editForm, {
    id: undefined,
    title: "",
    image: "",
    link: "",
    position: undefined,
    status: 1,
    sort: 0,
  });

  startTime.value = "";
  endTime.value = "";

  editDialogVisible.value = true;
}

// 编辑弹窗
const editDialogVisible = ref(false);
const editFormLoading = ref(false);
const uploadLoading = ref(false);

// 编辑表单数据
const editForm = reactive<Partial<Ad>>({
  id: undefined,
  title: "",
  image: "",
  link: "",
  position: undefined,
  status: 1,
  sort: 0,
});

// 开始时间和结束时间（用于显示）
const startTime = ref("");
const endTime = ref("");

// 判断是新增还是编辑
const isEdit = computed(() => !!editForm.id);
const dialogTitle = computed(() =>
  isEdit.value ? "编辑轮播图" : "添加轮播图"
);

// 编辑
function handleEdit(row: Ad) {
  console.log("编辑广告:", row);

  // 设置表单初始值
  Object.assign(editForm, {
    id: row.id,
    title: row.title,
    image: row.image,
    link: row.link,
    position: row.position,
    status: row.status,
    sort: row.sort,
  });

  // 设置时间
  startTime.value = row.start_time || row.created_at || "";
  endTime.value = row.expired_time || row.updated_at || "";

  editDialogVisible.value = true;
}

// 上传图片
async function handleImageUpload(file: File) {
  uploadLoading.value = true;
  try {
    const formData = new FormData();
    formData.append("image", file);

    const response = await requestClient.post<any>(
      "/app/upload-image",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    console.log("上传响应:", response);

    // requestClient 返回的是 data 对象，图片 URL 在 response.image 中
    const imageUrl = response.image;
    if (imageUrl) {
      editForm.image = imageUrl;
      ElMessage.success("图片上传成功");
    } else {
      throw new Error("未获取到图片地址");
    }
  } catch (error: any) {
    console.error("图片上传失败:", error);
    ElMessage.error(error.message || "图片上传失败");
  } finally {
    uploadLoading.value = false;
  }
}

// 处理文件选择
function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  // 验证文件类型
  const validTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "image/webp",
  ];
  if (!validTypes.includes(file.type)) {
    ElMessage.error("只支持 JPG、PNG、GIF、WebP 格式的图片");
    return;
  }

  // 验证文件大小（5MB）
  if (file.size / 1024 / 1024 > 5) {
    ElMessage.error("图片大小不能超过 5MB");
    return;
  }

  handleImageUpload(file);

  // 清空input，允许重复选择同一文件
  target.value = "";
}

// 触发文件选择
function triggerFileUpload() {
  const input = document.getElementById("image-upload") as HTMLInputElement;
  if (input) {
    input.click();
  }
}

// 提交编辑
async function handleEditSubmit() {
  if (!editForm.title || !editForm.title.trim()) {
    ElMessage.warning("请输入轮播图名称");
    return;
  }

  if (!editForm.image) {
    ElMessage.warning("请上传显示图片");
    return;
  }

  if (!editForm.position) {
    ElMessage.warning("请选择轮播图位置");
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
      image: editForm.image,
      link: editForm.link || "",
      position: editForm.position,
      status: editForm.status,
      sort: editForm.sort || 0,
      start_time: startTime.value,
      expired_time: endTime.value,
    };

    console.log(isEdit.value ? "更新参数:" : "创建参数:", params);

    if (isEdit.value) {
      // 编辑模式，需要传 id
      await requestClient.post("/app/update-ad", {
        id: editForm.id,
        ...params,
      });
      ElMessage.success("更新成功");
    } else {
      // 新增模式
      await requestClient.post("/app/create-ad", params);
      ElMessage.success("添加成功");
    }

    editDialogVisible.value = false;
    fetchAds();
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
async function handleDelete(row: Ad) {
  try {
    await ElMessageBox.confirm(
      `确定要删除广告 "${row.title}" 吗？此操作不可恢复。`,
      "确认删除",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
      }
    );

    loading.value = true;

    await requestClient.post("/app/delete-ad", {
      id: row.id,
    });

    ElMessage.success("删除成功");
    fetchAds();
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
  fetchAds();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchAds();
}

// 页面加载时获取数据
onMounted(() => {
  fetchAds();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="search-form">
        <div class="search-row">
          <div class="search-item">
            <span class="search-label">位置</span>
            <ElSelect
              v-model="searchForm.position"
              placeholder="请选择轮播图位置"
              clearable
              style="width: 200px"
            >
              <ElOption
                v-for="item in positionOptions"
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

          <div class="search-item">
            <span class="search-label">名称</span>
            <ElInput
              v-model="searchForm.title"
              placeholder="请输入名称"
              clearable
              style="width: 180px"
            />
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
        <ElButton type="primary" @click="handleAdd">添加轮播图</ElButton>
      </div>

      <ElTable
        :data="tableData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
      >
        <ElTableColumn prop="title" label="轮播图名称" min-width="150" />
        <ElTableColumn
          prop="position_name"
          label="轮播图位置"
          min-width="120"
        />
        <ElTableColumn label="显示图片" width="150" align="center">
          <template #default="{ row }">
            <ElImage
              v-if="row.image"
              :src="row.image"
              :preview-src-list="[row.image]"
              :preview-teleported="true"
              fit="cover"
              style="
                width: 100px;
                height: 50px;
                border-radius: 4px;
                cursor: pointer;
              "
            />
            <span v-else>-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="link"
          label="链接地址"
          min-width="180"
          show-overflow-tooltip
        />
        <ElTableColumn prop="sort" label="顺序" width="90" align="center" />
        <ElTableColumn prop="start_time" label="开始时间" width="160" />
        <ElTableColumn prop="expired_time" label="过期时间" width="160" />
        <ElTableColumn
          prop="status_name"
          label="状态"
          width="100"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ row.status_name }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="150" align="center" fixed="right">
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
        <ElFormItem label="轮播图位置">
          <ElSelect
            v-model="editForm.position"
            placeholder="请选择轮播图位置"
            style="width: 100%"
          >
            <ElOption
              v-for="item in positionOptions"
              :key="item.value"
              :label="item.name"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="轮播图名称">
          <ElInput
            v-model="editForm.title"
            placeholder="请输入轮播图名称"
            clearable
          />
        </ElFormItem>

        <ElFormItem label="显示图片">
          <div class="image-upload-container">
            <ElImage
              v-if="editForm.image"
              :src="editForm.image"
              :preview-src-list="[editForm.image]"
              :preview-teleported="true"
              fit="cover"
              style="
                width: 250px;
                height: 125px;
                border-radius: 4px;
                margin-bottom: 10px;
              "
            />
            <div>
              <input
                type="file"
                id="image-upload"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                style="display: none"
                @change="handleFileChange"
              />
              <ElButton :loading="uploadLoading" @click="triggerFileUpload">
                {{ editForm.image ? "重新上传" : "上传图片" }}
              </ElButton>
              <span style="margin-left: 10px; font-size: 12px; color: #999">
                支持 JPG、PNG、GIF、WebP 格式，大小不超过 5MB
              </span>
            </div>
          </div>
        </ElFormItem>

        <ElFormItem label="链接地址(选填)">
          <ElInput
            v-model="editForm.link"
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

.image-upload-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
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
    .el-date-picker {
      width: 100%;
    }
  }
}
</style>
