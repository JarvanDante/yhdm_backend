<script lang="ts" setup>
import { ref, onMounted } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElMessageBox,
  ElButton,
  ElCard,
  ElTable,
  ElTableColumn,
  ElInput,
  ElTag,
} from "element-plus";
import {
  getUserGradeListApi,
  saveUserGradesApi,
  deleteUserGradeApi,
  transformToFrontend,
  transformToBackend,
} from "#/api/core/userGrade";
import type { UserGradeApi } from "#/api/core/userGrade";

const { t } = useI18n();

// 用户等级数据
const gradeData = ref<UserGradeApi.UserGradeItem[]>([]);
const loading = ref(false);

// 编辑状态
const editingCell = ref<{ row: number; field: string } | null>(null);
const tempValue = ref("");

// 页面加载时获取数据
onMounted(() => {
  loadGradeData();
});

// 加载等级数据
const loadGradeData = async () => {
  try {
    loading.value = true;
    const response = await getUserGradeListApi();
    console.log("获取等级列表响应:", response);

    // API返回格式: {code: 200, data: Array, message: '获取数据成功'}
    const dataList = response.data || [];

    // 将后端数据转换为前端格式
    if (dataList && dataList.length > 0) {
      gradeData.value = dataList.map(transformToFrontend);
      console.log("转换后的等级数据:", gradeData.value);
    } else {
      console.log("没有数据，使用默认数据");
      initDefaultGradeData();
    }
  } catch (error) {
    console.error("加载等级数据失败:", error);
    ElMessage.error(t("userGrade.message.loadFailed"));
    initDefaultGradeData();
  } finally {
    loading.value = false;
  }
};

// 初始化默认等级数据
const initDefaultGradeData = () => {
  gradeData.value = Array.from({ length: 11 }, (_, index) => ({
    id: index + 1,
    gradeName: `VIP${index + 1}`,
    upgradeCondition: 100,
    depositBonus: 200,
    withdrawBonus: 200,
    lottery: index === 0 ? 0.0111 : 0.01,
    sports: index === 0 ? 0.0112 : 0.02,
    live: index === 0 ? 0.0113 : 0.03,
    esports: index === 0 ? 0.0114 : 0.04,
    poker: 0.0,
    sort: index + 1,
    status: 1,
  }));
};

// 开始编辑
const startEdit = (rowIndex: number, field: string, currentValue: any) => {
  editingCell.value = { row: rowIndex, field };

  // 对于百分比字段，显示时转换为百分比
  if (["lottery", "sports", "live", "esports", "poker"].includes(field)) {
    tempValue.value = (currentValue * 100).toFixed(4);
  } else {
    tempValue.value = currentValue.toString();
  }
};

// 保存编辑
const saveEdit = () => {
  if (!editingCell.value) return;

  const { row, field } = editingCell.value;
  let newValue: number | string;

  // 对于字符串字段
  if (field === "gradeName") {
    newValue = tempValue.value;
  }
  // 对于百分比字段，输入时转换为小数
  else if (["lottery", "sports", "live", "esports", "poker"].includes(field)) {
    newValue = parseFloat(tempValue.value) / 100 || 0;
  } else {
    newValue = parseInt(tempValue.value) || 0;
  }

  // 更新数据
  (gradeData.value[row] as any)[field] = newValue;
  editingCell.value = null;
  tempValue.value = "";
  // 不显示提示，只在保存时显示
};

// 取消编辑
const cancelEdit = () => {
  editingCell.value = null;
  tempValue.value = "";
};

// 保存所有设置
const saveAllSettings = async () => {
  try {
    loading.value = true;

    // 将前端数据结构转换为后端期望的格式
    const backendData = gradeData.value.map(transformToBackend);

    const requestParams: UserGradeApi.SaveUserGradeParams = {
      site_id: 1, // 默认站点ID为1
      data: backendData,
      fields_disable: "",
      auto_providing: "",
    };

    const response = await saveUserGradesApi(requestParams);
    console.log("保存响应:", response);

    // API返回格式可能是:
    // 1. {code: 200, message: '保存成功'}
    // 2. {code: 0, data: {code: 200, message: "保存成功"}, msg: "success"}
    const respCode = (response as any).code;
    const isSuccess = respCode === 0 || respCode === 200;

    if (isSuccess) {
      const message =
        (response as any).data?.message ||
        (response as any).message ||
        (response as any).msg ||
        t("userGrade.message.saveSuccess");
      ElMessage.success(message);
      // 重新加载数据
      await loadGradeData();
    } else {
      const errorMessage =
        (response as any).data?.message ||
        (response as any).message ||
        (response as any).msg ||
        t("userGrade.message.saveFailed");
      ElMessage.error(errorMessage);
    }
  } catch (error) {
    console.error("保存失败:", error);
    ElMessage.error(t("userGrade.message.saveFailed"));
  } finally {
    loading.value = false;
  }
};

// 重置设置
const resetSettings = async () => {
  try {
    await ElMessageBox.confirm(
      t("userGrade.dialog.resetConfirm"),
      t("userGrade.dialog.resetTitle"),
      {
        confirmButtonText: t("userGrade.dialog.confirm"),
        cancelButtonText: t("userGrade.dialog.cancel"),
        type: "warning",
      },
    );

    // 重置为默认值
    gradeData.value.forEach((item) => {
      item.upgradeCondition = 888;
      item.depositBonus = 888;
      item.withdrawBonus = 888;
      item.lottery = 0.0;
      item.sports = 0.0;
      item.live = 0.0;
      item.esports = 0.0;
      item.poker = 0.0;
    });

    ElMessage.success(t("userGrade.message.resetSuccess"));
  } catch {
    // 用户取消操作
  }
};

// 删除等级
const handleDelete = async (row: UserGradeApi.UserGradeItem) => {
  try {
    await ElMessageBox.confirm(
      t("userGrade.dialog.deleteConfirm", { name: row.gradeName }),
      t("userGrade.dialog.deleteTitle"),
      {
        confirmButtonText: t("userGrade.dialog.confirm"),
        cancelButtonText: t("userGrade.dialog.cancel"),
        type: "warning",
      },
    );

    loading.value = true;
    const response = await deleteUserGradeApi({
      site_id: 1,
      id: row.id,
    });
    console.log("删除响应:", response);

    // 判断是否成功
    const respCode = (response as any).code;
    const isSuccess = respCode === 0 || respCode === 200;

    if (isSuccess) {
      const message =
        (response as any).data?.message ||
        (response as any).message ||
        (response as any).msg ||
        t("userGrade.message.deleteSuccess");
      ElMessage.success(message);
      // 重新加载数据
      await loadGradeData();
    } else {
      const errorMessage =
        (response as any).data?.message ||
        (response as any).message ||
        (response as any).msg ||
        t("userGrade.message.deleteFailed");
      ElMessage.error(errorMessage);
    }
  } catch (error) {
    if (error !== "cancel") {
      console.error("删除失败:", error);
      ElMessage.error(t("userGrade.message.deleteFailed"));
    }
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="p-4">
    <!-- 页面标题和操作按钮 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex justify-between items-center">
        <div>
          <h2 class="text-xl font-semibold text-gray-800 mb-2">
            {{ t("userGrade.title") }}
          </h2>
          <p class="text-sm text-gray-600">
            {{ t("userGrade.subtitle") }}
          </p>
        </div>
        <div class="flex gap-3">
          <ElButton type="primary" @click="saveAllSettings" :loading="loading">
            {{ t("userGrade.actions.save") }}
          </ElButton>
          <ElButton @click="resetSettings" :disabled="loading">
            {{ t("userGrade.actions.reset") }}
          </ElButton>
        </div>
      </div>
    </ElCard>

    <!-- 等级配置表格 -->
    <ElCard shadow="never">
      <ElTable
        :data="gradeData"
        v-loading="loading"
        stripe
        border
        style="width: 100%"
        :header-cell-style="{ background: '#f5f7fa', color: '#606266' }"
        table-layout="auto"
      >
        <ElTableColumn
          prop="gradeName"
          :label="t('userGrade.table.gradeName')"
          width="100"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index &&
                editingCell?.field === 'gradeName'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'gradeName', row.gradeName)"
            >
              <ElTag type="primary" size="small">{{ row.gradeName }}</ElTag>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="upgradeCondition"
          :label="t('userGrade.table.upgradeCondition')"
          width="150"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index &&
                editingCell?.field === 'upgradeCondition'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.yuan")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="
                startEdit($index, 'upgradeCondition', row.upgradeCondition)
              "
            >
              <span
                >{{ row.upgradeCondition }} {{ t("userGrade.unit.yuan") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="depositBonus"
          :label="t('userGrade.table.depositBonus')"
          width="150"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index &&
                editingCell?.field === 'depositBonus'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.yuan")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'depositBonus', row.depositBonus)"
            >
              <span>{{ row.depositBonus }} {{ t("userGrade.unit.yuan") }}</span>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="withdrawBonus"
          :label="t('userGrade.table.withdrawBonus')"
          width="120"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index &&
                editingCell?.field === 'withdrawBonus'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.yuan")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'withdrawBonus', row.withdrawBonus)"
            >
              <span
                >{{ row.withdrawBonus }} {{ t("userGrade.unit.yuan") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="esports"
          :label="t('userGrade.table.esports')"
          width="140"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index && editingCell?.field === 'esports'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.percent")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'esports', row.esports)"
            >
              <span
                >{{ (row.esports * 100).toFixed(4)
                }}{{ t("userGrade.unit.percent") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="lottery"
          :label="t('userGrade.table.lottery')"
          width="120"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index && editingCell?.field === 'lottery'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.percent")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'lottery', row.lottery)"
            >
              <span
                >{{ (row.lottery * 100).toFixed(4)
                }}{{ t("userGrade.unit.percent") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="sports"
          :label="t('userGrade.table.sports')"
          width="120"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index && editingCell?.field === 'sports'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.percent")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'sports', row.sports)"
            >
              <span
                >{{ (row.sports * 100).toFixed(4)
                }}{{ t("userGrade.unit.percent") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="live"
          :label="t('userGrade.table.live')"
          width="140"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index && editingCell?.field === 'live'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.percent")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'live', row.live)"
            >
              <span
                >{{ (row.live * 100).toFixed(4)
                }}{{ t("userGrade.unit.percent") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn
          prop="poker"
          :label="t('userGrade.table.poker')"
          width="120"
          align="center"
        >
          <template #default="{ row, $index }">
            <div
              v-if="
                editingCell?.row === $index && editingCell?.field === 'poker'
              "
              class="flex items-center gap-1"
            >
              <ElInput
                v-model="tempValue"
                size="small"
                @blur="saveEdit"
                @keyup.enter="saveEdit"
                @keyup.escape="cancelEdit"
                style="width: 80px"
              />
              <span class="text-xs text-gray-500">{{
                t("userGrade.unit.percent")
              }}</span>
            </div>
            <div
              v-else
              class="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded"
              @click="startEdit($index, 'poker', row.poker)"
            >
              <span
                >{{ (row.poker * 100).toFixed(4)
                }}{{ t("userGrade.unit.percent") }}</span
              >
            </div>
          </template>
        </ElTableColumn>

        <!-- 操作列 -->
        <ElTableColumn
          :label="t('userGrade.table.actions')"
          width="100"
          align="center"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton type="danger" size="small" @click="handleDelete(row)">
              {{ t("userGrade.actions.delete") }}
            </ElButton>
          </template>
        </ElTableColumn>
      </ElTable>

      <!-- 说明信息 -->
      <div class="mt-4 p-4 bg-blue-50 border-l-4 border-blue-400 rounded">
        <div class="flex items-center mb-2">
          <span class="text-sm text-blue-700">{{
            t("userGrade.tips.editHint")
          }}</span>
        </div>
        <div class="flex items-center">
          <span class="text-sm text-blue-700">{{
            t("userGrade.tips.percentHint")
          }}</span>
        </div>
      </div>
    </ElCard>
  </div>
</template>

<style scoped lang="scss">
// 自定义样式
.el-table {
  .el-table__cell {
    padding: 12px 0;
  }
}

// 编辑状态样式
.cursor-pointer {
  transition: all 0.2s ease;

  &:hover {
    background-color: #f0f9ff !important;
  }
}
</style>
