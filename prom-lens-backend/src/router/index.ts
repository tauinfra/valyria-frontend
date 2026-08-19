import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw
} from "vue-router";
import Layout from "@/layout/index.vue";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    component: Layout,
    redirect: "/prometheus/groups",
    children: [
      {
        path: "/prometheus/groups",
        name: "PromGroup",
        component: () => import("@/views/prometheus/group/index.vue"),
        meta: { title: "规则组" }
      },
      {
        path: "/prometheus/groups/:id/rules",
        name: "PromRule",
        component: () => import("@/views/prometheus/rule/index.vue"),
        meta: { title: "告警规则" }
      },
      {
        path: "/prometheus/target-groups",
        name: "PromTargetGroup",
        component: () => import("@/views/prometheus/target-group/index.vue"),
        meta: { title: "Target Groups" }
      },
      {
        path: "/prometheus/target-groups/:id/targets",
        name: "PromTarget",
        component: () => import("@/views/prometheus/target/index.vue"),
        meta: { title: "Target 实例" }
      }
    ]
  },
  { path: "/:pathMatch(.*)*", redirect: "/prometheus/groups" }
];

const router = createRouter({ history: createWebHashHistory(), routes });
router.afterEach(to => {
  document.title = `${String(to.meta.title || "Prom Lens")} | Prom Lens`;
});
export default router;
