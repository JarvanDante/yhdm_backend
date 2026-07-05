<script lang="ts" setup>
import type { NotificationItem } from "@vben/layouts";

import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";

import { AuthenticationLoginExpiredModal } from "@vben/common-ui";
import { VBEN_DOC_URL, VBEN_GITHUB_URL } from "@vben/constants";
import { useWatermark } from "@vben/hooks";
import { BookOpenText, CircleHelp, SvgGithubIcon } from "@vben/icons";
import {
  BasicLayout,
  LockScreen,
  Notification,
  UserDropdown,
} from "@vben/layouts";
import { preferences } from "@vben/preferences";
import { useAccessStore, useUserStore } from "@vben/stores";
import { openWindow } from "@vben/utils";

import { $t } from "#/locales";
import { useAuthStore } from "#/store";
import LoginForm from "#/views/_core/authentication/login.vue";

const notifications = ref<NotificationItem[]>([
  {
    id: 1,
    avatar: "https://avatar.vercel.sh/vercel.svg?text=VB",
    date: "3小时前",
    isRead: true,
    message: "描述信息描述信息描述信息",
    title: "收到了 14 份新周报",
  },
  {
    id: 2,
    avatar: "https://avatar.vercel.sh/1",
    date: "刚刚",
    isRead: false,
    message: "描述信息描述信息描述信息",
    title: "朱偏右 回复了你",
  },
  {
    id: 3,
    avatar: "https://avatar.vercel.sh/1",
    date: "2024-01-01",
    isRead: false,
    message: "描述信息描述信息描述信息",
    title: "曲丽丽 评论了你",
  },
  {
    id: 4,
    avatar: "https://avatar.vercel.sh/satori",
    date: "1天前",
    isRead: false,
    message: "描述信息描述信息描述信息",
    title: "代办提醒",
  },
  {
    id: 5,
    avatar: "https://avatar.vercel.sh/satori",
    date: "1天前",
    isRead: false,
    message: "描述信息描述信息描述信息",
    title: "跳转Workspace示例",
    link: "/workspace",
  },
  {
    id: 6,
    avatar: "https://avatar.vercel.sh/satori",
    date: "1天前",
    isRead: false,
    message: "描述信息描述信息描述信息",
    title: "跳转外部链接示例",
    link: "https://doc.vben.pro",
  },
]);

const router = useRouter();
const userStore = useUserStore();
const authStore = useAuthStore();
const accessStore = useAccessStore();
const { destroyWatermark, updateWatermark } = useWatermark();
const showDot = computed(() =>
  notifications.value.some((item) => !item.isRead)
);

// 使用 ref 而不是 computed，以便强制更新
const siteName = ref(
  localStorage.getItem("VBEN_SITE_NAME") || preferences.app.name
);

// 创建一个持续监控并更新 logo 的函数
const updateLogoText = (newSiteName: string) => {
  const titleElements = document.querySelectorAll("[class*='title']");
  let updated = false;

  titleElements.forEach((el) => {
    const text = el.textContent?.trim() || "";
    if (text === "Back Admin Ele" || text.includes("Vben")) {
      el.textContent = newSiteName;
      el.innerHTML = newSiteName;
      (el as HTMLElement).innerText = newSiteName;
      updated = true;
    }
  });

  if (!updated) {
    const allTextElements = document.querySelectorAll("*");
    allTextElements.forEach((el) => {
      if (el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) {
        const text = el.textContent?.trim() || "";
        if (text === "Back Admin Ele") {
          el.textContent = newSiteName;
        }
      }
    });
  }
};

// 使用 MutationObserver 监控 DOM 变化，确保 logo 始终显示正确的站点名称
let observer: MutationObserver | null = null;

const startObserver = (targetSiteName: string) => {
  if (observer) {
    observer.disconnect();
  }

  observer = new MutationObserver(() => {
    const titleElements = document.querySelectorAll("[class*='title']");
    titleElements.forEach((el) => {
      const text = el.textContent?.trim() || "";
      if (text === "Back Admin Ele" || text.includes("Back")) {
        el.textContent = targetSiteName;
        el.innerHTML = targetSiteName;
        (el as HTMLElement).innerText = targetSiteName;
      }
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
};

// 页面挂载时立即启动observer
onMounted(() => {
  const storedSiteName = localStorage.getItem("VBEN_SITE_NAME");
  if (storedSiteName) {
    siteName.value = storedSiteName;
    nextTick(() => {
      updateLogoText(storedSiteName);
      startObserver(storedSiteName);
    });
  }
});

// 监听 userInfo 变化，直接更新 siteName
watch(
  () => userStore.userInfo,
  (newUserInfo) => {
    if ((newUserInfo as any)?.site_name) {
      const newSiteName = (newUserInfo as any).site_name;
      siteName.value = newSiteName;
      localStorage.setItem("VBEN_SITE_NAME", newSiteName);

      nextTick(() => {
        updateLogoText(newSiteName);
        startObserver(newSiteName);
      });
    } else {
      const fromStorage = localStorage.getItem("VBEN_SITE_NAME");
      if (fromStorage) {
        siteName.value = fromStorage;
        nextTick(() => {
          updateLogoText(fromStorage);
          startObserver(fromStorage);
        });
      }
    }
  },
  { deep: true, immediate: true }
);

const menus = computed(() => []);

const avatar = computed(() => {
  return userStore.userInfo?.avatar ?? preferences.app.defaultAvatar;
});

async function handleLogout() {
  await authStore.logout(false);
}

function handleNoticeClear() {
  notifications.value = [];
}

function markRead(id: number | string) {
  const item = notifications.value.find((item) => item.id === id);
  if (item) {
    item.isRead = true;
  }
}

function remove(id: number | string) {
  notifications.value = notifications.value.filter((item) => item.id !== id);
}

function handleMakeAll() {
  notifications.value.forEach((item) => (item.isRead = true));
}
watch(
  () => ({
    enable: preferences.app.watermark,
    content: preferences.app.watermarkContent,
  }),
  async ({ enable, content }) => {
    if (enable) {
      await updateWatermark({
        content:
          content ||
          `${userStore.userInfo?.username} - ${userStore.userInfo?.realName}`,
      });
    } else {
      destroyWatermark();
    }
  },
  {
    immediate: true,
  }
);
</script>

<template>
  <BasicLayout @clear-preferences-and-logout="handleLogout">
    <template #logo>
      <div class="flex items-center gap-2">
        <img
          v-if="preferences.logo.source"
          :src="preferences.logo.source"
          class="size-8"
        />
        <span class="text-lg font-semibold" :key="siteName">{{
          siteName
        }}</span>
      </div>
    </template>
    <template #user-dropdown>
      <UserDropdown
        :avatar
        :menus
        :text="userStore.userInfo?.realName"
        description="ann.vben@gmail.com"
        tag-text="Pro"
        @logout="handleLogout"
      />
    </template>
    <template #notification>
      <Notification
        :dot="showDot"
        :notifications="notifications"
        @clear="handleNoticeClear"
        @read="(item) => item.id && markRead(item.id)"
        @remove="(item) => item.id && remove(item.id)"
        @make-all="handleMakeAll"
      />
    </template>
    <template #extra>
      <AuthenticationLoginExpiredModal
        v-model:open="accessStore.loginExpired"
        :avatar
      >
        <LoginForm />
      </AuthenticationLoginExpiredModal>
    </template>
    <template #lock-screen>
      <LockScreen :avatar @to-login="handleLogout" />
    </template>
  </BasicLayout>
</template>
