# Valyria Frontend

**中文** | [English](./README.en-US.md)

Valyria 平台前端，覆盖 Kubernetes 集群运维、发布流水线、Prometheus 监控、认证与审计。基于 [vue-pure-admin](https://github.com/pure-admin/vue-pure-admin) 精简版二次开发。

仓库：<https://github.com/tauinfra/valyria-frontend>

## 功能模块

| 模块               | 说明                                             |
| ------------------ | ------------------------------------------------ |
| 控制面板           | 平台概览                                         |
| Kubernetes         | 集群、节点、命名空间、工作负载、网络、存储、RBAC |
| 发布系统（Dragon） | 项目、流水线、发布、审核、凭据、Tekton           |
| Prometheus         | 规则、分组、采集目标                             |
| 认证管理           | 用户、角色、权限、菜单                           |
| 审计管理           | 登录日志、操作日志                               |

## 技术栈

- Vue 3 + TypeScript + Vite
- Element Plus
- Pinia
- Vue Router
- pnpm

## 环境要求

- Node.js 18+
- pnpm（`package.json` 中 `preinstall` 仅允许 pnpm）

## 快速开始

```bash
git clone git@github.com:tauinfra/valyria-frontend.git
cd valyria-frontend
pnpm install
pnpm dev
```

默认开发端口为 `8848`，可在 `.env.development` 中修改 `VITE_PORT`。

## 常用命令

```bash
pnpm dev            # 本地开发
pnpm build          # 生产构建
pnpm build:staging  # staging 构建
pnpm preview        # 预览构建产物
pnpm lint           # ESLint + Prettier + Stylelint
pnpm typecheck      # 类型检查
```

## 环境变量

| 文件               | 用途                            |
| ------------------ | ------------------------------- |
| `.env`             | 公共配置（如 `VITE_HIDE_HOME`） |
| `.env.development` | 开发环境                        |
| `.env.staging`     | staging                         |
| `.env.production`  | 生产环境                        |

## 上游框架

UI 与工程骨架来自 [pure-admin-thin](https://github.com/pure-admin/pure-admin-thin)。框架文档见 [vue-pure-admin](https://pure-admin.cn/)。

## 许可证

[MIT](./LICENSE)
