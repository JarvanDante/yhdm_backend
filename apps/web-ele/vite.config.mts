import { defineConfig } from "@vben/vite-config";

import ElementPlus from "unplugin-element-plus/vite";

export default defineConfig(async () => {
  return {
    application: {},
    vite: {
      plugins: [
        ElementPlus({
          format: "esm",
        }),
      ],
      server: {
        host: "0.0.0.0",
        proxy: {
          "/api": {
            changeOrigin: true,
            // 保留 /api 前缀：yhdm_service 的路由挂在 /api/backend 下
            rewrite: (path) => path,
            // yhdm_service 跑在宿主机 :8100；本前端在 node 容器内运行，
            // 通过 host.docker.internal 访问宿主机。
            target: "http://host.docker.internal:8100",
            ws: true,
          },
        },
      },
    },
  };
});
