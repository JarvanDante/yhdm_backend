<script lang="ts" setup>
import {
  ElMessage,
  ElDialog,
  ElButton,
  ElInput,
  ElSelect,
  ElOption,
} from "element-plus";
import { ref, reactive, onMounted } from "vue";
import { useI18n } from "@vben/locales";
import { requestClient } from "#/api/request";

const { t } = useI18n();

// 用户余额查询相关
const balanceDialogVisible = ref(false);
const balanceLoading = ref(false);
const userBalance = ref<any>(null);
const queryUserId = ref<number | string>("");

// 操作表单数据
const operationForm = reactive({
  operationType: "", // 操作类型
  operationAmount: "", // 操作金额
  operationReason: "", // 操作原因
});

// 操作类型选项
const operationTypeOptions = ref<Array<{ label: string; value: string }>>([]);

// 获取操作类型列表
async function fetchOperationTypes() {
  try {
    const response = await requestClient.get<any>("/balance/options-manual");
    // requestClient 配置了 responseReturn: "data"，所以返回的已经是 data 对象
    // 返回格式: {list: {1: "加款-充值", 2: "加款-红利", ...}}
    const listData = response?.list || {};
    // 转换为 ElSelect 需要的格式
    operationTypeOptions.value = Object.entries(listData).map(
      ([key, value]) => ({
        label: value as string,
        value: key,
      })
    );
    console.log("操作类型列表:", operationTypeOptions.value);
  } catch (error) {
    console.error("获取操作类型列表失败:", error);
    ElMessage.error(t("balanceOperate.message.fetchOperationTypesFailed"));
  }
}

// 页面加载时获取操作类型列表
onMounted(() => {
  fetchOperationTypes();
});

// 查询用户余额
async function handleQueryBalance() {
  if (!queryUserId.value) {
    ElMessage.warning(t("balanceOperate.message.userIdRequired"));
    return;
  }

  balanceLoading.value = true;
  balanceDialogVisible.value = true;

  try {
    const response = await requestClient.post<any>(
      "/balance/query-user-balance",
      {
        user_id: Number(queryUserId.value),
      }
    );
    // 根据返回的数据结构提取用户信息
    // requestClient 返回的 response 结构: {code: 0, msg: "success", data: {...}}
    // response.data 就是用户信息对象
    userBalance.value = response.data || {};
    console.log("用户余额信息:", userBalance.value);
    // 重置操作表单
    resetOperationForm();
  } catch (error) {
    console.error("查询用户余额失败:", error);
    ElMessage.error(t("balanceOperate.message.queryBalanceFailed"));
    balanceDialogVisible.value = false;
  } finally {
    balanceLoading.value = false;
  }
}

// 重置操作表单
function resetOperationForm() {
  operationForm.operationType = "";
  operationForm.operationAmount = "";
  operationForm.operationReason = "";
}

// 确定操作
async function handleConfirmOperation() {
  if (!operationForm.operationType) {
    ElMessage.warning(t("balanceOperate.message.operationTypeRequired"));
    return;
  }

  if (!operationForm.operationAmount) {
    ElMessage.warning(t("balanceOperate.message.operationAmountRequired"));
    return;
  }

  if (!operationForm.operationReason) {
    ElMessage.warning(t("balanceOperate.message.operationReasonRequired"));
    return;
  }

  try {
    const response = await requestClient.post<any>(
      "/balance/manual-user-balance",
      {
        user_id: userBalance.value?.user_id,
        type: Number(operationForm.operationType),
        money: Number(operationForm.operationAmount),
        remark: operationForm.operationReason,
      }
    );

    ElMessage.success(t("balanceOperate.message.operationSuccess"));
    balanceDialogVisible.value = false;
  } catch (error) {
    console.error("操作失败:", error);
    ElMessage.error(t("balanceOperate.message.operationFailed"));
  }
}

// 关闭余额弹窗
function handleBalanceDialogClose() {
  balanceDialogVisible.value = false;
  userBalance.value = null;
  resetOperationForm();
}

// 格式化金额
function formatAmount(amount: number) {
  if (amount === null || amount === undefined) return "0.00";
  return Number(amount).toFixed(2);
}
</script>

<template>
  <div class="p-4">
    <!-- 用户余额查询卡片 -->
    <div class="bg-white rounded-lg shadow-sm">
      <div class="p-6">
        <div class="flex items-center gap-4">
          <div class="flex items-center gap-2">
            <span class="text-sm text-gray-600 whitespace-nowrap">{{
              t("balanceOperate.search.userId")
            }}</span>
            <ElInput
              v-model="queryUserId"
              :placeholder="t('balanceOperate.search.userIdPlaceholder')"
              clearable
              style="width: 150px"
              @keyup.enter="handleQueryBalance"
            />
            <ElButton type="primary" @click="handleQueryBalance">{{
              t("balanceOperate.search.query")
            }}</ElButton>
          </div>
        </div>
      </div>
    </div>

    <!-- 用户余额弹窗 -->
    <ElDialog
      v-model="balanceDialogVisible"
      :title="t('balanceOperate.dialog.title')"
      width="450px"
      :close-on-click-modal="false"
      @close="handleBalanceDialogClose"
    >
      <div v-loading="balanceLoading" class="operation-content">
        <!-- 用户信息展示 -->
        <div class="info-section">
          <div class="info-row">
            <span class="label">{{ t("balanceOperate.dialog.username") }}</span>
            <span class="value">{{ userBalance?.username || "-" }}</span>
          </div>
          <div class="info-row">
            <span class="label">{{ t("balanceOperate.dialog.balance") }}</span>
            <span class="value">{{
              formatAmount(userBalance?.balance || 0)
            }}</span>
          </div>
          <div class="info-row">
            <span class="label">{{
              t("balanceOperate.dialog.balanceFrozen")
            }}</span>
            <span class="value">{{
              formatAmount(userBalance?.balance_frozen || 0)
            }}</span>
          </div>
        </div>

        <!-- 操作表单 -->
        <div class="form-section">
          <div class="form-row">
            <label class="form-label">{{
              t("balanceOperate.dialog.operationType")
            }}</label>
            <ElSelect
              v-model="operationForm.operationType"
              :placeholder="t('balanceOperate.dialog.operationTypePlaceholder')"
              clearable
              class="form-input"
            >
              <ElOption
                v-for="item in operationTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </ElSelect>
          </div>

          <div class="form-row">
            <label class="form-label">{{
              t("balanceOperate.dialog.operationAmount")
            }}</label>
            <ElInput
              v-model="operationForm.operationAmount"
              :placeholder="
                t('balanceOperate.dialog.operationAmountPlaceholder')
              "
              type="number"
              class="form-input"
            />
          </div>

          <div class="form-row">
            <label class="form-label">{{
              t("balanceOperate.dialog.operationReason")
            }}</label>
            <ElInput
              v-model="operationForm.operationReason"
              :placeholder="
                t('balanceOperate.dialog.operationReasonPlaceholder')
              "
              type="textarea"
              :rows="3"
              class="form-input"
            />
          </div>
        </div>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="handleBalanceDialogClose">{{
            t("balanceOperate.dialog.cancel")
          }}</ElButton>
          <ElButton type="primary" @click="handleConfirmOperation">{{
            t("balanceOperate.dialog.confirm")
          }}</ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.operation-content {
  padding: 20px 0;

  .info-section {
    margin-bottom: 24px;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
    max-width: 400px;

    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0;

      &:not(:last-child) {
        margin-bottom: 8px;
      }

      .label {
        color: #606266;
        font-weight: 500;
        font-size: 14px;
        min-width: 80px;
      }

      .value {
        color: #303133;
        font-weight: 600;
        font-size: 14px;
        text-align: right;
      }
    }
  }

  .form-section {
    .form-row {
      display: flex;
      align-items: center;
      margin-bottom: 16px;
      gap: 12px;

      &:last-child {
        margin-bottom: 0;
      }

      .form-label {
        color: #606266;
        font-weight: 500;
        font-size: 14px;
        min-width: 80px;
        flex-shrink: 0;
      }

      .form-input {
        flex: 1;
        max-width: 300px;

        :deep(.el-input__wrapper),
        :deep(.el-select__wrapper) {
          border-radius: 4px;
        }

        :deep(.el-textarea__inner) {
          resize: vertical;
          min-height: 80px;
          border-radius: 4px;
        }
      }
    }
  }
}

.dialog-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
