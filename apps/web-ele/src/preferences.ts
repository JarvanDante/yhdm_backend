import { defineOverridesPreferences } from "@vben/preferences";

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * !!! 更改配置后请清空缓存，否则可能不生效
 */

// 从 localStorage 获取站点名称（登录后会保存）
const getSiteName = () => {
  try {
    const siteName = localStorage.getItem("VBEN_SITE_NAME");
    if (siteName) {
      return siteName;
    }
  } catch (e) {
    console.error("获取站点名称失败:", e);
  }
  return import.meta.env.VITE_APP_TITLE;
};

export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    name: getSiteName(),
    authPageLayout: "panel-center",
    //#确保当前模式为后端访问控制模式
    accessMode: "backend",
  },
  theme: {
    builtinType: "violet",
    colorPrimary: "hsl(245 82% 67%)",
  },
  // 添加 logo 配置
  logo: {
    enable: true,
    source: "/logo.png", // 亮色主题 logo
  },
});
