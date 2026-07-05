<script lang="ts" setup>
import { ref, onMounted, computed } from "vue";
import { ElMessage, ElSwitch, ElCard } from "element-plus";
import { requestClient } from "#/api/request";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

// 游戏类型映射 - 使用国际化
const gameTypeMap = computed<Record<number, string>>(() => ({
  1: t("gameManage.gameClass.categories.1"),
  2: t("gameManage.gameClass.categories.2"),
  3: t("gameManage.gameClass.categories.3"),
  4: t("gameManage.gameClass.categories.4"),
  5: t("gameManage.gameClass.categories.5"),
}));

// 游戏数据类型
interface Game {
  id: number;
  name: string;
  platform: string;
  image_code: string;
  db_name: string;
  sort: number;
  status: number;
  type: number;
}

// 游戏分类数据
interface GameCategory {
  type: number;
  title: string;
  games: Game[];
}

// 数据
const loading = ref(false);

// 存储每个分类的游戏数据
const gamesData = ref<Record<number, Game[]>>({
  1: [],
  2: [],
  3: [],
  4: [],
  5: [],
});

// 游戏分类 - 使用国际化
const categories = computed<GameCategory[]>(() => [
  {
    type: 1,
    title: t("gameManage.gameClass.categories.1"),
    games: gamesData.value[1],
  },
  {
    type: 2,
    title: t("gameManage.gameClass.categories.2"),
    games: gamesData.value[2],
  },
  {
    type: 3,
    title: t("gameManage.gameClass.categories.3"),
    games: gamesData.value[3],
  },
  {
    type: 4,
    title: t("gameManage.gameClass.categories.4"),
    games: gamesData.value[4],
  },
  {
    type: 5,
    title: t("gameManage.gameClass.categories.5"),
    games: gamesData.value[5],
  },
]);

// 获取游戏列表
async function fetchGames() {
  loading.value = true;
  try {
    const response = await requestClient.get<any>("/game/games", {
      params: {
        site_id: 1,
        search_balance: true,
      },
    });

    console.log("游戏列表响应:", response);

    // 处理响应数据 - requestClient 已经返回 data
    const gameData = response.data || {};

    console.log("游戏数据:", gameData);

    // 根据类型分配游戏到对应分类
    Object.keys(gameData).forEach((typeKey) => {
      const type = Number.parseInt(typeKey);
      const categoryData = gameData[typeKey];
      const games = categoryData?.games || [];

      console.log(`类型 ${type} 的游戏:`, games);

      if (gamesData.value[type] !== undefined) {
        gamesData.value[type] = games;
      }
    });

    console.log("分类后的数据:", categories.value);
  } catch (error) {
    console.error("获取游戏列表失败:", error);
    ElMessage.error(t("gameManage.gameClass.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 切换游戏状态
async function handleStatusChange(game: Game) {
  const originalStatus = game.status === 1 ? 0 : 1; // 保存原状态用于回滚

  try {
    console.log("切换游戏状态:", game);

    const params = {
      site_id: 1,
      data: [
        {
          id: game.id,
          status: game.status,
          sort: game.sort,
        },
      ],
    };

    console.log("更新参数:", params);

    await requestClient.post("/game/update-games", params);

    const statusText =
      game.status === 1
        ? t("gameManage.gameClass.message.enabled")
        : t("gameManage.gameClass.message.disabled");
    ElMessage.success(`${game.name} ${statusText}`);
  } catch (error: any) {
    console.error("更新游戏状态失败:", error);
    // 恢复原状态
    game.status = originalStatus;
    ElMessage.error(
      error.message || t("gameManage.gameClass.message.updateFailed"),
    );
  }
}

// 页面加载时获取数据
onMounted(() => {
  fetchGames();
});
</script>

<template>
  <div class="p-4">
    <div v-loading="loading" class="game-categories">
      <div
        v-for="category in categories"
        :key="category.type"
        class="category-column"
      >
        <ElCard shadow="never" class="category-card">
          <template #header>
            <div class="category-header">
              <span class="category-title">{{ category.title }}</span>
            </div>
          </template>

          <div class="game-list">
            <div
              v-for="game in category.games"
              :key="game.id"
              class="game-item"
            >
              <span class="game-name">{{ game.name }}</span>
              <span class="game-platform">{{ game.platform }}</span>
              <ElSwitch
                v-model="game.status"
                :active-value="1"
                :inactive-value="0"
                @change="handleStatusChange(game)"
              />
            </div>

            <div v-if="category.games.length === 0" class="empty-text">
              {{ t("gameManage.gameClass.emptyText") }}
            </div>
          </div>
        </ElCard>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.game-categories {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
  min-height: 400px;

  // 保持5列布局，不响应式
  @media (max-width: 1200px) {
    gap: 12px;
  }
}

.category-column {
  display: flex;
  flex-direction: column;
  min-width: 0; // 防止内容溢出
}

.category-card {
  height: 100%;
  display: flex;
  flex-direction: column;

  :deep(.el-card__header) {
    padding: 16px 20px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    border-bottom: none;
  }

  :deep(.el-card__body) {
    padding: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
  }
}

.category-header {
  display: flex;
  align-items: center;
  justify-content: center;
}

.category-title {
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 1px;
}

.game-list {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.game-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  border-bottom: 1px solid #f0f0f0;
  transition: background-color 0.2s;

  &:hover {
    background-color: #f9fafb;
  }

  &:last-child {
    border-bottom: none;
  }
}

.game-name {
  flex: 1;
  font-size: 14px;
  color: #333;
  font-weight: 500;
  margin-right: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-platform {
  font-size: 12px;
  color: #999;
  margin-right: 12px;
  min-width: 60px;
  text-align: right;
}

.empty-text {
  padding: 40px 20px;
  text-align: center;
  color: #999;
  font-size: 14px;
}

:deep(.el-switch) {
  --el-switch-on-color: #13ce66;
  --el-switch-off-color: #dcdfe6;
}
</style>
