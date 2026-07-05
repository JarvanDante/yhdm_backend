<script lang="ts" setup>
import {
  ElMessage,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElButton,
  ElCard,
  ElDialog,
  ElTag,
  ElInput,
  ElSelect,
  ElOption,
  ElImage,
} from "element-plus";
import { useVbenForm, z } from "#/adapter/form";
import { ref, onMounted, computed, reactive } from "vue";
import { requestClient } from "#/api/request";
import { useUserStore } from "@vben/stores";
import { useI18n } from "@vben/locales";

const { t } = useI18n();

// 获取用户store
const userStore = useUserStore();

// 获取site_id（优先从userInfo获取，否则默认为1）
const siteId = computed(() => {
  const userInfo = userStore.userInfo as any;
  return userInfo?.site_id || userInfo?.siteId || 1;
});

// 表格数据
const tableData = ref<any[]>([]);
const loading = ref(false);

// 分页参数
const pagination = reactive({
  current: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 50, 100],
});

// 搜索表单数据
const searchForm = reactive({
  platform: "",
  vendor: "",
  name: "",
  code: "",
  style: "",
  hot: "" as number | string,
  recommend: "" as number | string,
  is_new: "" as number | string,
  status: 1 as number | string, // 默认值为1（启用）
});

// 平台选项
const platformOptions = ref([{ label: "全部", value: "" }]);

// 获取游戏平台列表
async function fetchGamePlatforms() {
  try {
    const response = await requestClient.get("/game/game-platforms", {
      params: {
        site_id: siteId.value,
        type: 0, // 0表示不过滤类型
      },
    });

    // 添加"全部"选项
    const options = [{ label: "全部", value: "" }];

    // 添加从接口获取的平台选项
    if (response.platforms && response.platforms.length > 0) {
      response.platforms.forEach((platform: any) => {
        options.push({
          label: platform.platform,
          value: platform.platform,
        });
      });
    }

    platformOptions.value = options;
  } catch (error: any) {
    console.error("获取游戏平台列表失败:", error);
    // 失败时使用默认选项
    platformOptions.value = [
      { label: "全部", value: "" },
      { label: "ONE", value: "ONE" },
      { label: "IG_JILI", value: "IG_JILI" },
    ];
  }
}

// 游戏类型选项
const styleOptions = [
  { label: "全部", value: "" },
  { label: "老虎机", value: "SLOTS" },
  { label: "真人", value: "LIVE" },
  { label: "捕鱼", value: "FISH" },
  { label: "棋牌", value: "CARD" },
  { label: "体育", value: "SPORT" },
  { label: "电竞", value: "ESPORT" },
];

// 热门选项
const hotOptions = [
  { label: "全部", value: "" },
  { label: "否", value: 0 },
  { label: "是", value: 1 },
];

// 推荐选项
const recommendOptions = [
  { label: "全部", value: "" },
  { label: "否", value: 0 },
  { label: "是", value: 1 },
];

// 新游戏选项
const isNewOptions = [
  { label: "全部", value: "" },
  { label: "否", value: 0 },
  { label: "是", value: 1 },
];

// 状态选项
const statusOptions = [
  { label: "全部", value: "" },
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 },
];

// 编辑表单
const editFormSchema = computed(() => [
  {
    component: "Input",
    fieldName: "id",
    label: t("gameManage.form.gameId"),
    componentProps: {
      disabled: true,
    },
  },
  {
    component: "Input",
    fieldName: "vendor",
    label: t("gameManage.form.vendor"),
    componentProps: {
      placeholder: t("gameManage.form.vendorPlaceholder"),
    },
    rules: z.string().min(1, t("gameManage.form.vendorRequired")),
  },
  {
    component: "Input",
    fieldName: "name",
    label: t("gameManage.form.gameName"),
    componentProps: {
      placeholder: t("gameManage.form.gameNamePlaceholder"),
    },
    rules: z.string().min(1, t("gameManage.form.gameNameRequired")),
  },
  {
    component: "Input",
    fieldName: "code",
    label: t("gameManage.form.gameCode"),
    componentProps: {
      placeholder: t("gameManage.form.gameCodePlaceholder"),
    },
    rules: z.string().min(1, t("gameManage.form.gameCodeRequired")),
  },
  {
    component: "Select",
    fieldName: "style",
    label: t("gameManage.form.gameType"),
    componentProps: {
      placeholder: t("gameManage.form.gameTypePlaceholder"),
      options: [
        { label: t("gameManage.options.gameType.SLOTS"), value: "SLOTS" },
        { label: t("gameManage.options.gameType.LIVE"), value: "LIVE" },
        { label: t("gameManage.options.gameType.FISH"), value: "FISH" },
        { label: t("gameManage.options.gameType.CARD"), value: "CARD" },
        { label: t("gameManage.options.gameType.SPORT"), value: "SPORT" },
        { label: t("gameManage.options.gameType.ESPORT"), value: "ESPORT" },
      ],
    },
    rules: z.string().min(1, t("gameManage.form.gameTypeRequired")),
  },
  {
    component: "RadioGroup",
    fieldName: "hot",
    label: t("gameManage.form.hot"),
    componentProps: {
      options: [
        { label: t("gameManage.options.no"), value: 0 },
        { label: t("gameManage.options.yes"), value: 1 },
      ],
    },
    defaultValue: 0,
  },
  {
    component: "RadioGroup",
    fieldName: "recommend",
    label: t("gameManage.form.recommend"),
    componentProps: {
      options: [
        { label: t("gameManage.options.no"), value: 0 },
        { label: t("gameManage.options.yes"), value: 1 },
      ],
    },
    defaultValue: 0,
  },
  {
    component: "RadioGroup",
    fieldName: "is_new",
    label: t("gameManage.form.isNew"),
    componentProps: {
      options: [
        { label: t("gameManage.options.no"), value: 0 },
        { label: t("gameManage.options.yes"), value: 1 },
      ],
    },
    defaultValue: 0,
  },
  {
    component: "Input",
    fieldName: "sort",
    label: t("gameManage.form.sort"),
    componentProps: {
      type: "number",
      placeholder: t("gameManage.form.sortPlaceholder"),
    },
    defaultValue: 0,
  },
  {
    component: "RadioGroup",
    fieldName: "status",
    label: t("gameManage.form.status"),
    componentProps: {
      options: [
        { label: t("gameManage.options.disabled"), value: 0 },
        { label: t("gameManage.options.enabled"), value: 1 },
      ],
    },
    defaultValue: 1,
  },
]);

const [EditForm, editFormApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: "w-full",
    },
  },
  layout: "horizontal",
  showDefaultActions: false,
  schema: editFormSchema,
  handleSubmit: handleEditSubmit,
});

// 编辑对话框
const editDialogVisible = ref(false);
const currentEditRow = ref<any>(null);

// 获取游戏列表
async function fetchGameList() {
  loading.value = true;
  try {
    const params = {
      site_id: siteId.value,
      page: pagination.current,
      size: pagination.pageSize,
      platform: searchForm.platform || undefined,
      vendor: searchForm.vendor || undefined,
      name: searchForm.name || undefined,
      code: searchForm.code || undefined,
      style: searchForm.style || undefined,
      hot: searchForm.hot !== "" ? Number(searchForm.hot) : undefined,
      recommend:
        searchForm.recommend !== "" ? Number(searchForm.recommend) : undefined,
      is_new: searchForm.is_new !== "" ? Number(searchForm.is_new) : undefined,
      status: searchForm.status !== "" ? Number(searchForm.status) : undefined,
    };

    const response = await requestClient.get("/game/backend-game-list", {
      params,
    });

    // requestClient 已配置 responseReturn: "data"，所以 response 就是 data 对象
    tableData.value = response.list || [];
    pagination.total = response.total || 0;
  } catch (error: any) {
    ElMessage.error(error.message || t("gameManage.message.fetchListFailed"));
    tableData.value = [];
    pagination.total = 0;
  } finally {
    loading.value = false;
  }
}

// 分页处理
function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  fetchGameList();
}

function handleCurrentChange(page: number) {
  pagination.current = page;
  fetchGameList();
}

// 查询
function handleSearch() {
  pagination.current = 1;
  fetchGameList();
}

// 重置
function handleReset() {
  searchForm.platform = "";
  searchForm.vendor = "";
  searchForm.name = "";
  searchForm.code = "";
  searchForm.style = "";
  searchForm.hot = "";
  searchForm.recommend = "";
  searchForm.is_new = "";
  searchForm.status = 1; // 重置为默认值1
  pagination.current = 1;
  fetchGameList();
}

// 编辑
function handleEdit(row: any) {
  currentEditRow.value = row;
  editFormApi.setValues({
    id: row.id,
    vendor: row.vendor,
    name: row.name,
    code: row.code,
    style: row.style,
    hot: row.hot,
    recommend: row.recommend,
    is_new: row.is_new,
    sort: row.sort,
    status: row.status,
  });
  editDialogVisible.value = true;
}

// 提交编辑
async function handleEditSubmit(values: Record<string, any>) {
  try {
    const params = {
      id: values.id,
      site_id: siteId.value,
      vendor: values.vendor,
      name: values.name,
      code: values.code,
      style: values.style,
      hot: values.hot,
      recommend: values.recommend,
      is_new: values.is_new,
      sort: values.sort,
      status: values.status,
    };

    await requestClient.post("/game/update-game-list-item", params);

    ElMessage.success(t("gameManage.message.updateSuccess"));
    editDialogVisible.value = false;
    fetchGameList();
  } catch (error: any) {
    ElMessage.error(error.message || t("gameManage.message.updateFailed"));
  }
}

// 页面加载时查询
onMounted(() => {
  fetchGamePlatforms(); // 先获取平台列表
  handleSearch();
});
</script>

<template>
  <div class="p-4">
    <!-- 搜索表单 -->
    <ElCard class="mb-4" shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.platform")
          }}</span>
          <ElSelect
            v-model="searchForm.platform"
            :placeholder="t('gameManage.search.platformPlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in platformOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.vendor")
          }}</span>
          <ElInput
            v-model="searchForm.vendor"
            :placeholder="t('gameManage.search.vendorPlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.gameName")
          }}</span>
          <ElInput
            v-model="searchForm.name"
            :placeholder="t('gameManage.search.gameNamePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.gameCode")
          }}</span>
          <ElInput
            v-model="searchForm.code"
            :placeholder="t('gameManage.search.gameCodePlaceholder')"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.gameType")
          }}</span>
          <ElSelect
            v-model="searchForm.style"
            :placeholder="t('gameManage.search.gameTypePlaceholder')"
            clearable
            style="width: 120px"
          >
            <ElOption
              v-for="item in styleOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.hot")
          }}</span>
          <ElSelect
            v-model="searchForm.hot"
            :placeholder="t('gameManage.search.hotPlaceholder')"
            clearable
            style="width: 100px"
          >
            <ElOption
              v-for="item in hotOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.recommend")
          }}</span>
          <ElSelect
            v-model="searchForm.recommend"
            :placeholder="t('gameManage.search.recommendPlaceholder')"
            clearable
            style="width: 100px"
          >
            <ElOption
              v-for="item in recommendOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.isNew")
          }}</span>
          <ElSelect
            v-model="searchForm.is_new"
            :placeholder="t('gameManage.search.isNewPlaceholder')"
            clearable
            style="width: 100px"
          >
            <ElOption
              v-for="item in isNewOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600 whitespace-nowrap">{{
            t("gameManage.search.status")
          }}</span>
          <ElSelect
            v-model="searchForm.status"
            :placeholder="t('gameManage.search.statusPlaceholder')"
            clearable
            style="width: 100px"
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
          <ElButton type="primary" @click="handleSearch">{{
            t("gameManage.search.query")
          }}</ElButton>
          <ElButton @click="handleReset">{{
            t("gameManage.search.reset")
          }}</ElButton>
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
      >
        <ElTableColumn
          :label="t('gameManage.table.gameId')"
          prop="id"
          width="80"
        />
        <ElTableColumn
          :label="t('gameManage.table.platform')"
          prop="platform"
          width="90"
        />
        <ElTableColumn
          :label="t('gameManage.table.vendor')"
          prop="vendor"
          width="80"
        />
        <ElTableColumn
          :label="t('gameManage.table.gameImage')"
          width="150"
          align="center"
        >
          <template #default="{ row }">
            <ElImage
              v-if="row.img"
              :src="row.img"
              :preview-src-list="[row.img]"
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
          :label="t('gameManage.table.gameName')"
          prop="name"
          width="160"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('gameManage.table.gameCode')"
          prop="code"
          width="110"
          show-overflow-tooltip
        />
        <ElTableColumn
          :label="t('gameManage.table.gameType')"
          prop="style"
          width="100"
        />
        <ElTableColumn
          :label="t('gameManage.table.sort')"
          prop="sort"
          width="80"
          align="center"
        />
        <ElTableColumn
          :label="t('gameManage.table.hot')"
          width="60"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.hot === 1 ? 'success' : 'info'" size="small">
              {{
                row.hot === 1
                  ? t("gameManage.options.yes")
                  : t("gameManage.options.no")
              }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('gameManage.table.recommend')"
          width="80"
          align="center"
        >
          <template #default="{ row }">
            <ElTag
              :type="row.recommend === 1 ? 'success' : 'info'"
              size="small"
            >
              {{
                row.recommend === 1
                  ? t("gameManage.options.yes")
                  : t("gameManage.options.no")
              }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('gameManage.table.isNew')"
          width="60"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.is_new === 1 ? 'success' : 'info'" size="small">
              {{
                row.is_new === 1
                  ? t("gameManage.options.yes")
                  : t("gameManage.options.no")
              }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('gameManage.table.status')"
          width="100"
          align="center"
        >
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{
                row.status === 1
                  ? t("gameManage.options.enabled")
                  : t("gameManage.options.disabled")
              }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="t('gameManage.table.actions')"
          width="120"
          fixed="right"
        >
          <template #default="{ row }">
            <ElButton link type="primary" size="small" @click="handleEdit(row)">
              {{ t("gameManage.table.actions") }}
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

    <!-- 编辑对话框 -->
    <ElDialog
      v-model="editDialogVisible"
      :title="t('gameManage.dialog.editTitle')"
      width="600px"
      :close-on-click-modal="false"
    >
      <EditForm />
      <template #footer>
        <ElButton @click="editDialogVisible = false">{{
          t("gameManage.dialog.cancel")
        }}</ElButton>
        <ElButton type="primary" @click="editFormApi.submitForm()">
          {{ t("gameManage.dialog.save") }}
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
:deep(.vben-form) {
  .el-form-item {
    margin-bottom: 16px;
  }

  .el-form-item__label {
    font-weight: 500;
    color: #374151;
  }
}
</style>
