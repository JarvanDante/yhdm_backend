# yhdm_backend

樱花动漫（yhdm）后台管理前端。基于 [Vben Admin](https://doc.vben.pro) v5.5.9（Vue3 + Vite + Element Plus + TypeScript），
以 `jh_backend` 的 `web-ele` 为模板搭建，前后端分离，后端为 `yhdm_service`（Go/Gin）。

## 运行环境

在 `/Users/wangdante/D/mydocker` 的 **node 容器**（node:20-alpine，pnpm 10.x）内运行。
宿主的 `/Users/wangdante/D/kugou/` 挂载到容器 `/var/www/html/`，故本项目在容器内路径为
`/var/www/html/dm/yhdm_backend`。

## 启动

```bash
# 1) 先在宿主机启动后端 yhdm_service（监听 :8100）
#    cd ../yhdm_service && make dev   （或用本机 configs/config.local.yaml）

# 2) 容器内安装依赖并启动前端 dev（端口 5778）
docker exec node sh -lc 'cd /var/www/html/dm/yhdm_backend && pnpm install'
docker exec node sh -lc 'cd /var/www/html/dm/yhdm_backend && pnpm dev:ele'
```

浏览器访问 `http://localhost:5778`。

## 关键配置

- `apps/web-ele/.env.development`
  - `VITE_PORT=5778`（避免与 jh_backend 的 5777 冲突）
  - `VITE_GLOB_API_URL=/api/backend`（对齐 yhdm_service 路由前缀）
- `apps/web-ele/vite.config.mts`
  - 代理 `/api` → `http://host.docker.internal:8100`（容器内访问宿主机的 yhdm_service）
  - 保留 `/api` 前缀（后端路由挂在 `/api/backend` 下）

## 接口约定（与 yhdm_service 对齐）

统一响应 `{code,message,data}`，成功码 `code===0`；鉴权头 `Authorization: Bearer <token>`。
登录 `/app/login`、用户信息 `/app/get-info`、权限码 `/auth/codes`、菜单 `/app/menus`。

> 说明：仓库内 README.md 为 Vben 模板原始说明，本文件为 yhdm 项目专属说明。
