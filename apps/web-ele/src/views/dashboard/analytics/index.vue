<script lang="ts" setup>
import { ElCard } from "element-plus";

// yhdm 后台首页（欢迎页）。原 jh 博彩「运营概览」调用的统计接口与本项目无关，
// 已替换为不发起任何请求的静态欢迎页，待「系统统计」模块迁移后再接入真实数据。
const modules = [
  { name: "系统管理", desc: "管理员、角色、权限资源" },
  { name: "文章管理", desc: "文章、分类、模块位置" },
  { name: "用户管理", desc: "会员、用户组、任务、优惠券（迁移中）" },
  { name: "视频/漫画/小说", desc: "内容与分类、标签（迁移中）" },
];
</script>

<template>
  <div class="p-5">
    <ElCard shadow="never" class="mb-4">
      <div class="text-xl font-bold mb-1">樱花动漫 · 后台管理</div>
      <div class="text-gray-500 text-sm">
        欢迎回来。后端已由 PHP 迁移至 Go（Gin），当前为迁移过渡期，左侧菜单随模块逐步开放。
      </div>
    </ElCard>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <ElCard
        v-for="m in modules"
        :key="m.name"
        shadow="hover"
        class="!rounded-xl"
      >
        <div class="text-base font-semibold">{{ m.name }}</div>
        <div class="mt-1 text-xs text-gray-500">{{ m.desc }}</div>
      </ElCard>
    </div>
  </div>
</template>
