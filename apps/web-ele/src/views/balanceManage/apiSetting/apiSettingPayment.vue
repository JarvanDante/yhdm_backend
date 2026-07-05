<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue";
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElTag,
  ElDialog,
  ElInput,
  ElSelect,
  ElOption,
  ElForm,
  ElFormItem,
  ElInputNumber,
  ElRadioGroup,
  ElRadio,
  ElUpload,
  ElImage,
} from "element-plus";
import {
  getSitePayments,
  updateSitePayment,
  uploadImageApi,
  type SitePaymentInfo,
} from "#/api/core/balance";

// 表格数据
const tableData = ref<SitePaymentInfo[]>([]);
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
  payment_id: undefined as number | undefined,
  status: undefined as number | undefined,
});

// 支付类型选项
const paymentTypeOptions = [
  { label: "在线支付", value: 1 },
  { label: "银行支付", value: 2 },
];

// 状态选项
const statusOptions = [
  { label: "禁用", value: 0 },
  { label: "启用", value: 1 },
];

// 编辑弹窗
const editDialogVisible = ref(false);
const editFormLoading = ref(false);

// 编辑表单数据
const editForm = reactive({
  id: 0,
  status: 1,
  sort: 1,
  each_min: 0,
  each_max: 0,
  money_list: "",
  is_input: 1,
  remark: "",
  logo: "",
});

// 获取支付接口列表
async function fetchPaymentList() {
  loading.value = true;
  try {
    const params = {
      payment_id: searchForm.payment_id,
      status: searchForm.status,
      page: pagination.current,
      size: pagination.pageSize,
    };

    const response = await getSitePayments(params);

    tableData.value = response.list || [];
    pagination.total = response.count || 0;
  } catch (error: any) {
    console.error("获取支付接口列表失败:", error);
    ElMessage.error(error.message || "获取支付接口列表失败");
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.current = 1;
  fetchPaymentList();
}

// 重置
function handleReset() {
  searchForm.payment_id = undefined;
  searchForm.status = undefined;
  pagination.current = 1;
  fetchPaymentList();
}

// 编辑
function handleEdit(row: SitePaymentInfo) {
  console.log("编辑支付接口:", row);

  // 设置表单初始值
  editForm.id = row.id;
  editForm.status = row.status;
  editForm.sort = row.sort;
  editForm.each_min = row.each_min;
  editForm.each_max = row.each_max;
  editForm.money_list = row.money_list || "";
  editForm.is_input = row.is_input;
  editForm.remark = "";
  editForm.logo = row.logo || "";

  editDialogVisible.value = true;
}

// 提交编辑
async function handleEditSubmit() {
  if (editForm.each_min < 0) {
    ElMessage.warning("单笔最低金额不能小于0");
    return;
  }

  if (editForm.each_max < 0) {
    ElMessage.warning("单笔最高金额不能小于0");
    return;
  }

  if (editForm.each_min > editForm.each_max) {
    ElMessage.warning("单笔最低金额不能大于单笔最高金额");
    return;
  }

  editFormLoading.value = true;
  try {
    const params = {
      id: editForm.id,
      status: editForm.status,
      sort: editForm.sort,
      each_min: editForm.each_min,
      each_max: editForm.each_max,
      money_list: editForm.money_list,
      is_input: editForm.is_input,
      remark: editForm.remark,
      logo: editForm.logo,
    };

    await updateSitePayment(params);

    ElMessage.success("更新成功");
    editDialogVisible.value = false;
    fetchPaymentList();
  } catch (error: any) {
    console.error("更新失败:", error);
    ElMessage.error(error.message || "更新失败");
  } finally {
    editFormLoading.value = false;
  }
}

// 取消编辑
function handleEditCancel() {
  editDialogVisible.value = false;
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchPaymentList();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchPaymentList();
}

// 格式化支付类型
function formatPaymentType(gateway: number) {
  const typeMap: Record<number, string> = {
    1: "在线支付",
    2: "银行支付",
  };
  return typeMap[gateway] || "-";
}

// 格式化状态
function formatStatus(status: number) {
  return status === 1 ? "启用" : "禁用";
}

// 文件上传处理
const handleLogoUpload = async (file: File) => {
  console.log("上传文件信息:", {
    name: file.name,
    size: file.size,
    sizeKB: (file.size / 1024).toFixed(2) + " KB",
    sizeMB: (file.size / 1024 / 1024).toFixed(2) + " MB",
    type: file.type,
  });

  // 文件类型验证
  const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/svg+xml"];
  if (!validTypes.includes(file.type)) {
    ElMessage.error("只支持 JPG、JPEG、PNG、SVG 格式的图片");
    return false;
  }

  // 文件大小验证 (2MB)
  const isLt2M = file.size / 1024 / 1024 < 2;
  console.log("文件大小验证:", {
    fileSize: file.size,
    fileSizeMB: file.size / 1024 / 1024,
    isLt2M: isLt2M,
  });

  if (!isLt2M) {
    ElMessage.error(
      `图片大小不能超过 2MB，当前大小：${(file.size / 1024 / 1024).toFixed(2)} MB`,
    );
    return false;
  }

  try {
    const loadingMessage = ElMessage.info("图片上传中...");

    const response = await uploadImageApi(file);
    console.log("图片上传响应:", response);

    loadingMessage.close();

    if (response && response.image) {
      editForm.logo = response.image;
      ElMessage.success("图片上传成功");
    } else {
      ElMessage.error("图片上传失败");
    }
  } catch (error: any) {
    console.error("图片上传失败:", error);
    ElMessage.error(error.message || "图片上传失败");
  }

  return false; // 阻止自动上传
};

// 图片加载错误处理
const handleImageError = (event: Event) => {
  const img = event.target as HTMLImageElement;
  console.error("图片加载失败:", editForm.logo);
  // 不隐藏图片，让浏览器显示默认的破图图标
  // 或者可以设置一个默认图片
};

// 页面加载时获取数据
onMounted(() => {
  fetchPaymentList();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">支付类型:</span>
          <ElSelect
            v-model="searchForm.payment_id"
            placeholder="请选择支付类型"
            clearable
            style="width: 180px"
          >
            <ElOption
              v-for="item in paymentTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">状态:</span>
          <ElSelect
            v-model="searchForm.status"
            placeholder="请选择状态"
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

        <div class="flex items-center gap-2">
          <ElButton type="primary" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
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
        table-layout="auto"
      >
        <ElTableColumn prop="id" label="ID" width="80" align="center" />
        <ElTableColumn
          prop="gateway"
          label="支付类型"
          width="100"
          align="center"
        >
          <template #default="{ row }">
            {{ formatPaymentType(row.gateway) }}
          </template>
        </ElTableColumn>
        <ElTableColumn
          prop="name"
          label="支付名称"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="code"
          label="支付代码"
          min-width="120"
          show-overflow-tooltip
        />
        <ElTableColumn prop="logo" label="Logo" width="120" align="center">
          <template #default="{ row }">
            <ElImage
              v-if="row.logo"
              :src="row.logo"
              :preview-src-list="[row.logo]"
              :preview-teleported="true"
              fit="contain"
              style="
                width: 80px;
                height: 40px;
                border-radius: 4px;
                cursor: pointer;
              "
            />
            <span v-else class="text-gray-400">-</span>
          </template>
        </ElTableColumn>
        min-width="120" show-overflow-tooltip />
        <ElTableColumn prop="sort" label="排序" width="80" align="center" />
        <ElTableColumn
          prop="each_min"
          label="单笔最低"
          width="100"
          align="right"
        />
        <ElTableColumn
          prop="each_max"
          label="单笔最高"
          width="100"
          align="right"
        />
        <ElTableColumn
          prop="money_list"
          label="可选金额"
          min-width="150"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="is_input"
          label="是否输入金额"
          width="120"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.is_input === 1 ? 'success' : 'info'" size="small">
              {{ row.is_input === 1 ? "是" : "否" }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="status" label="状态" width="80" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ formatStatus(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton type="primary" link size="small" @click="handleEdit(row)">
              编辑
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

    <!-- 编辑弹窗 -->
    <ElDialog
      v-model="editDialogVisible"
      title="编辑支付接口"
      width="600px"
      :close-on-click-modal="false"
    >
      <ElForm :model="editForm" label-width="120px">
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
        <ElFormItem label="单笔最低">
          <ElInputNumber
            v-model="editForm.each_min"
            :min="0"
            :precision="2"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="单笔最高">
          <ElInputNumber
            v-model="editForm.each_max"
            :min="0"
            :precision="2"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="可选金额">
          <ElInput
            v-model="editForm.money_list"
            placeholder="请输入金额列表，逗号分隔，如：100,200,500"
          />
        </ElFormItem>
        <ElFormItem label="是否输入金额">
          <ElRadioGroup v-model="editForm.is_input">
            <ElRadio :label="1">是</ElRadio>
            <ElRadio :label="0">否</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="LOGO地址">
          <div class="logo-upload-wrapper">
            <ElUpload
              :before-upload="handleLogoUpload"
              :show-file-list="false"
              accept="image/*"
              class="logo-uploader"
            >
              <div class="upload-area">
                <img
                  v-if="editForm.logo"
                  :src="editForm.logo"
                  alt="LOGO预览"
                  class="logo-preview"
                  @error="handleImageError"
                />
                <div v-else class="upload-placeholder">
                  <span class="upload-icon">+</span>
                </div>
              </div>
            </ElUpload>
            <div v-if="editForm.logo" class="logo-url-box">
              {{ editForm.logo }}
            </div>
            <div class="upload-tip">
              支持 JPG、JPEG、PNG、SVG 格式，大小不超过 2MB
            </div>
          </div>
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput
            v-model="editForm.remark"
            type="textarea"
            :rows="3"
            placeholder="请输入备注信息"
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
.el-card {
  :deep(.el-card__body) {
    padding: 16px 20px;
  }
}

:deep(.el-table) {
  .el-table__header-wrapper {
    th {
      font-weight: 600;
    }
  }

  .el-table__body-wrapper {
    .el-table__row {
      &:hover {
        background-color: #f5f7fa;
      }
    }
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
    .el-textarea {
      width: 100%;
    }

    .el-textarea__inner {
      resize: vertical;
    }
  }
}

.logo-upload-wrapper {
  display: inline-block;

  .logo-uploader {
    .upload-area {
      width: 150px;
      height: 100px;
      border: 2px dashed #dcdfe6;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: border-color 0.3s;
      background-color: #fafafa;
      position: relative;
      overflow: hidden;

      &:hover {
        border-color: #409eff;
      }

      .logo-preview {
        width: 100%;
        height: 100%;
        object-fit: contain;
        border-radius: 4px;
      }

      .upload-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;

        .upload-icon {
          font-size: 32px;
          color: #8c939d;
          font-weight: 300;
          line-height: 1;
        }
      }
    }
  }

  .logo-url-box {
    margin-top: 8px;
    padding: 8px 12px;
    background-color: #f5f7fa;
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    font-size: 12px;
    color: #606266;
    word-break: break-all;
    line-height: 1.5;
    max-width: 400px;
  }

  .upload-tip {
    margin-top: 8px;
    font-size: 12px;
    color: #909399;
    line-height: 1.5;
  }
}
</style>
