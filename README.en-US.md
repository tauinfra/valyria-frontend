# Valyria Frontend

**English** | [中文](./README.md)

Frontend for the Valyria platform: Kubernetes operations, release pipelines, Prometheus, authentication, and audit. Built on [vue-pure-admin](https://github.com/pure-admin/vue-pure-admin) Lite.

Repository: <https://github.com/tauinfra/valyria-frontend>

## Modules

| Module     | Description                                                       |
| ---------- | ----------------------------------------------------------------- |
| Dashboard  | Platform overview                                                 |
| Kubernetes | Clusters, nodes, namespaces, workloads, networking, storage, RBAC |
| Dragon     | Projects, pipelines, releases, reviews, credentials, Tekton       |
| Prometheus | Rules, groups, scrape targets                                     |
| Auth       | Users, roles, permissions, menus                                  |
| Audit      | Login logs, operation logs                                        |

## Stack

- Vue 3 + TypeScript + Vite
- Element Plus
- Pinia
- Vue Router
- pnpm

## Requirements

- Node.js 18+
- pnpm (`preinstall` allows pnpm only)

## Getting started

```bash
git clone git@github.com:tauinfra/valyria-frontend.git
cd valyria-frontend
pnpm install
pnpm dev
```

The default port is `8848`. Change `VITE_PORT` in `.env.development` if needed.

## Scripts

```bash
pnpm dev            # local development
pnpm build          # production build
pnpm build:staging  # staging build
pnpm preview        # preview production build
pnpm lint           # ESLint + Prettier + Stylelint
pnpm typecheck      # type check
```

## Environment files

| File               | Purpose                               |
| ------------------ | ------------------------------------- |
| `.env`             | Shared config (e.g. `VITE_HIDE_HOME`) |
| `.env.development` | Development                           |
| `.env.staging`     | Staging                               |
| `.env.production`  | Production                            |

## Upstream

UI and scaffolding come from [pure-admin-thin](https://github.com/pure-admin/pure-admin-thin). See [vue-pure-admin docs](https://pure-admin.cn/).

## License

[MIT](./LICENSE)
