<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { Monitor, SetUp } from "@element-plus/icons-vue";

const route = useRoute();
const activeMenu = computed(() =>
  route.path.startsWith("/prometheus/target-groups")
    ? "/prometheus/target-groups"
    : "/prometheus/groups"
);
</script>

<template>
  <el-container class="layout">
    <el-aside width="220px" class="layout-aside">
      <div class="brand">Prom Lens</div>
      <el-menu router :default-active="activeMenu" class="layout-menu">
        <el-menu-item index="/prometheus/groups"
          ><el-icon><Monitor /></el-icon><span>规则组</span></el-menu-item
        >
        <el-menu-item index="/prometheus/target-groups"
          ><el-icon><SetUp /></el-icon><span>Target Groups</span></el-menu-item
        >
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="layout-header"><span>Prometheus 管理</span></el-header>
      <el-main class="layout-main"><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<style scoped lang="scss">
.layout {
  min-height: 100vh;
}

.layout-aside {
  color: #fff;
  background: #0f172a;
}

.brand {
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 20px;
  font-size: 18px;
  font-weight: 700;
  border-bottom: 1px solid rgb(255 255 255 / 10%);
}

.layout-menu {
  background: transparent;
  border-right: none;
}

.layout-menu :deep(.el-menu-item) {
  color: rgb(255 255 255 / 78%);
}

.layout-menu :deep(.el-menu-item.is-active),
.layout-menu :deep(.el-menu-item:hover) {
  color: #fff;
  background: rgb(255 255 255 / 10%);
}

.layout-header {
  display: flex;
  align-items: center;
  font-weight: 600;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.layout-main {
  padding: 0;
}
</style>
