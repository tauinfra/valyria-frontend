<script setup lang="ts">
import type {
  K8sGptIssueItem,
  KubeAnalyzeResult,
  KubePolicyItem
} from "@/api/kubernetes";
import { k8sgptOriginalMessage, parseAiExplanation } from "@/utils/kubeAnalyze";
import { formatDate } from "@/utils/date";
import { computed, ref, watch } from "vue";
import {
  CircleCheck,
  InfoFilled,
  Refresh,
  WarningFilled
} from "@element-plus/icons-vue";

defineOptions({
  name: "KubeAnalyzeDrawer"
});

const props = defineProps<{
  visible: boolean;
  loading: boolean;
  error: string;
  data: KubeAnalyzeResult | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  refresh: [];
}>();

const activeTab = ref<"policy" | "k8sgpt">("policy");
const expandedK8sgpt = ref<string[]>([]);

const isEmpty = computed(() => !props.data);

const summary = computed(() => props.data?.summary ?? emptySummary());

const policyList = computed(() => {
  const list = props.data?.policy;
  return Array.isArray(list) ? list : [];
});

const k8sgptList = computed(() => {
  const list = props.data?.k8sgpt;
  return Array.isArray(list) ? list : [];
});

const meta = computed(() => props.data?.meta);

const policyChecked = computed(() => !!meta.value?.policyChecked);
const k8sgptChecked = computed(() => !!meta.value?.k8sgptChecked);

const policyCount = computed(() => policyList.value.length);
const k8sgptCount = computed(() => k8sgptList.value.length);

const totalIssues = computed(() => {
  const s = summary.value;
  return s.policyFail + s.policyError + s.policyWarn + s.k8sgptIssues;
});

/** 已执行检查且 policy 列表为空 */
const policyHealthy = computed(
  () => policyChecked.value && policyCount.value === 0
);

/** 已执行检查且 k8sgpt 列表为空 */
const k8sgptHealthy = computed(
  () => k8sgptChecked.value && k8sgptCount.value === 0
);

/** meta.policyChecked && meta.k8sgptChecked && 双列表均为空 */
const allHealthy = computed(() => policyHealthy.value && k8sgptHealthy.value);

function emptySummary(): KubeAnalyzeResult["summary"] {
  return {
    policyFail: 0,
    policyError: 0,
    policyWarn: 0,
    k8sgptIssues: 0
  };
}

const dedupedK8sgpt = computed(() => {
  const list = k8sgptList.value;
  const map = new Map<string, K8sGptIssueItem>();
  for (const item of list) {
    const key =
      item.contentHash ||
      `${item.kind}/${item.namespace}/${item.resourceName}/${item.errorType}`;
    const prev = map.get(key);
    if (!prev || String(item.updatedAt) > String(prev.updatedAt)) {
      map.set(key, item);
    }
  }
  return [...map.values()];
});

const k8sgptDedupedCount = computed(() =>
  Math.max(0, k8sgptCount.value - dedupedK8sgpt.value.length)
);

const policyFailCount = computed(
  () => (summary.value?.policyFail ?? 0) + (summary.value?.policyError ?? 0)
);

const policyWarnCount = computed(() => summary.value?.policyWarn ?? 0);

const hasIssues = computed(() => {
  if (!props.data) return false;
  if (allHealthy.value) return false;
  if (policyFailCount.value > 0 || policyWarnCount.value > 0) return true;
  if (policyChecked.value && policyCount.value > 0) return true;
  if (k8sgptChecked.value && k8sgptCount.value > 0) return true;
  return (summary.value.k8sgptIssues ?? 0) > 0;
});

/** 后端未标记任一检查项已执行（未接入 / 未跑完） */
const bothUnchecked = computed(
  () => !!props.data && !policyChecked.value && !k8sgptChecked.value
);

/** 仅部分检查项有 meta 标记 */
const partialUnchecked = computed(
  () =>
    !!props.data &&
    !bothUnchecked.value &&
    (!policyChecked.value || !k8sgptChecked.value)
);

const overviewMsg = computed(() => {
  if (allHealthy.value) return "未发现明显风险";
  if (bothUnchecked.value) return "尚未获取检查结果";
  if (hasIssues.value) return `${totalIssues.value} 项需关注`;
  if (partialUnchecked.value) return "部分检查项未完成";
  return "等待检查完成";
});

const partialUncheckedTip = computed(() => {
  const parts: string[] = [];
  if (!policyChecked.value) parts.push("策略合规");
  if (!k8sgptChecked.value) parts.push("智能诊断");
  return `${parts.join("、")}未返回检查结果，请确认后端对应模块已启用。`;
});

const tabsKey = computed(
  () =>
    `${policyChecked.value}-${k8sgptChecked.value}-${policyCount.value}-${k8sgptCount.value}-${policyHealthy.value}-${k8sgptHealthy.value}`
);

watch(
  () => props.data,
  data => {
    if (!data) return;
    const pLen = policyList.value.length;
    const kLen = k8sgptList.value.length;
    activeTab.value = pLen > 0 ? "policy" : kLen > 0 ? "k8sgpt" : "policy";
    expandedK8sgpt.value =
      dedupedK8sgpt.value.length > 0
        ? [k8sgptPanelName(dedupedK8sgpt.value[0], 0)]
        : [];
  },
  { immediate: true }
);

function getPolicyResultTagType(
  result: string
): "success" | "warning" | "info" | "danger" {
  const r = (result || "").toLowerCase();
  if (r === "pass" || r === "success") return "success";
  if (r === "warn" || r === "warning") return "warning";
  if (r === "fail" || r === "failed" || r === "error") return "danger";
  return "info";
}

function policyResultLabel(result: string) {
  const r = (result || "").toLowerCase();
  if (r === "fail" || r === "failed") return "失败";
  if (r === "warn" || r === "warning") return "警告";
  if (r === "error") return "错误";
  if (r === "pass" || r === "success") return "通过";
  return result || "-";
}

function getPolicyRowClass({ row }: { row: KubePolicyItem }) {
  const r = (row.result || "").toLowerCase();
  if (r === "fail" || r === "failed" || r === "error") return "row-fail";
  if (r === "warn" || r === "warning") return "row-warn";
  return "";
}

function formatScope(item: KubePolicyItem) {
  return `${item.scopeNamespace}/${item.scopeName}`;
}

function k8sgptPanelName(item: K8sGptIssueItem, index: number) {
  return item.contentHash || `k8sgpt-${index}`;
}

function k8sgptErrorSummary(item: K8sGptIssueItem) {
  return (item.errorType || item.originalError || "未知错误").trim();
}

function k8sgptFaultTitle(item: K8sGptIssueItem, index: number) {
  const summary = k8sgptErrorSummary(item);
  const text = summary.length > 72 ? `${summary.slice(0, 72)}…` : summary;
  return `${index + 1}. ${text}`;
}

function hasK8sgptAiContent(item: K8sGptIssueItem) {
  if ((item.aiSolution || "").trim()) return true;
  const exp = (item.aiExplanation || "").trim();
  if (!exp) return false;
  const { summary, solution } = parseAiExplanation(exp);
  return !!(summary || solution);
}

function aiParts(item: K8sGptIssueItem) {
  return parseAiExplanation(item.aiExplanation || "");
}

function aiSolutionText(item: K8sGptIssueItem) {
  const direct = (item.aiSolution || "").trim();
  if (direct) return direct;
  return aiParts(item).solution;
}

function hasAiSummarySection(item: K8sGptIssueItem) {
  if (aiParts(item).summary) return true;
  if (aiSolutionText(item)) return false;
  return !!(item.aiExplanation || "").trim();
}

function hasAiSolutionSection(item: K8sGptIssueItem) {
  return !!aiSolutionText(item);
}

function formatIssueUpdatedAt(value: string) {
  return formatDate(value, "YYYY-MM-DD HH:mm:ss") || "-";
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    size="720px"
    class="kube-analyze-drawer"
    destroy-on-close
    @update:model-value="emit('update:visible', $event)"
  >
    <template #header>
      <div class="drawer-header">
        <span class="drawer-title">策略合规 · K8sGPT 诊断</span>
        <el-button
          text
          type="primary"
          :loading="loading"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <el-icon class="el-icon--left"><Refresh /></el-icon>
          重新分析
        </el-button>
      </div>
    </template>

    <div v-loading="loading" class="drawer-body">
      <template v-if="!loading && error">
        <el-alert
          type="error"
          :closable="false"
          show-icon
          :title="error"
          class="drawer-alert"
        />
        <el-empty class="fetch-empty" description="无法获取分析数据">
          <p class="fetch-empty-tip">
            请检查网络与后端 analyze 接口是否正常，或稍后重试。
          </p>
          <el-button type="primary" @click="emit('refresh')">
            重新分析
          </el-button>
        </el-empty>
      </template>

      <template v-else-if="!loading && isEmpty">
        <el-empty class="fetch-empty" description="未返回分析数据">
          <p class="fetch-empty-tip">
            接口已响应但无有效内容，请确认后端 analyze 实现。
          </p>
          <el-button type="primary" @click="emit('refresh')">
            重新分析
          </el-button>
        </el-empty>
      </template>

      <template v-else-if="!loading && data">
        <el-alert
          v-if="bothUnchecked"
          type="info"
          :closable="false"
          show-icon
          class="drawer-alert"
          title="尚未获取检查结果"
          description="后端未标记 policyChecked / k8sgptChecked，可能尚未接入分析能力。请确认服务已部署后点击「重新分析」。"
        />
        <el-alert
          v-else-if="partialUnchecked"
          type="warning"
          :closable="false"
          show-icon
          class="drawer-alert"
          title="部分检查未完成"
          :description="partialUncheckedTip"
        />
        <div
          class="overview"
          :class="
            allHealthy
              ? 'overview--ok'
              : hasIssues
                ? 'overview--warn'
                : 'overview--pending'
          "
        >
          <el-icon :size="22">
            <CircleCheck v-if="allHealthy" />
            <InfoFilled v-else-if="bothUnchecked || partialUnchecked" />
            <WarningFilled v-else />
          </el-icon>
          <span class="overview-msg">{{ overviewMsg }}</span>
          <template v-if="bothUnchecked">
            <el-tag type="info" effect="plain">策略合规 · 未检查</el-tag>
            <el-tag type="info" effect="plain">智能诊断 · 未检查</el-tag>
          </template>
          <template v-else>
            <el-tag v-if="!policyChecked" type="info" effect="plain">
              策略合规 · 未检查
            </el-tag>
            <el-tag v-else-if="policyHealthy" type="success" effect="plain">
              策略合规 · 正常
            </el-tag>
            <template v-else-if="hasIssues && policyChecked">
              <el-tag v-if="policyFailCount > 0" type="danger" effect="plain">
                策略合规 · 失败 {{ policyFailCount }} 项
              </el-tag>
              <el-tag v-if="policyWarnCount > 0" type="warning" effect="plain">
                策略合规 · 警告 {{ policyWarnCount }} 项
              </el-tag>
            </template>
            <el-tag v-if="!k8sgptChecked" type="info" effect="plain">
              智能诊断 · 未检查
            </el-tag>
            <el-tag v-else-if="k8sgptHealthy" type="success" effect="plain">
              智能诊断 · 正常
            </el-tag>
            <el-tag
              v-else-if="k8sgptChecked && summary.k8sgptIssues > 0"
              type="warning"
              effect="plain"
            >
              智能诊断 · {{ summary.k8sgptIssues }} 项
            </el-tag>
          </template>
        </div>

        <el-tabs :key="tabsKey" v-model="activeTab" class="analyze-tabs">
          <el-tab-pane name="policy">
            <template #label>
              <span class="tab-label">策略合规</span>
              <span
                v-if="policyChecked && !policyHealthy && policyCount > 0"
                class="tab-count"
              >
                ({{ policyCount }})
              </span>
            </template>
            <div v-if="!policyChecked" class="health-state health-state--skip">
              <p class="health-state-title">未执行策略合规检查</p>
              <p class="health-state-desc">
                后端未返回 policyChecked，请确认 analyze 接口已接入
              </p>
            </div>
            <div
              v-else-if="policyHealthy"
              class="health-state health-state--ok"
            >
              <el-icon :size="36"><CircleCheck /></el-icon>
              <p class="health-state-title">策略检查通过</p>
              <p class="health-state-desc">未发现策略合规问题</p>
            </div>
            <el-table
              v-else-if="policyCount > 0"
              :data="policyList"
              stripe
              size="small"
              class="policy-table"
              :row-class-name="getPolicyRowClass"
            >
              <el-table-column label="结果" width="64" align="center">
                <template #default="{ row }">
                  <el-tag
                    size="small"
                    :type="getPolicyResultTagType(row.result)"
                  >
                    {{ policyResultLabel(row.result) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="资源" width="120" show-overflow-tooltip>
                <template #default="{ row }">
                  <span class="cell-mono">{{ formatScope(row) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="信息" min-width="220">
                <template #default="{ row }">
                  <el-tooltip
                    :content="row.message"
                    placement="top-start"
                    :show-after="300"
                  >
                    <span class="cell-message">{{ row.message }}</span>
                  </el-tooltip>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane name="k8sgpt" label="智能诊断">
            <div v-if="!k8sgptChecked" class="health-state health-state--skip">
              <p class="health-state-title">未执行智能诊断</p>
              <p class="health-state-desc">
                后端未返回 k8sgptChecked，请确认 analyze 接口已接入
              </p>
            </div>
            <div
              v-else-if="k8sgptHealthy"
              class="health-state health-state--ok"
            >
              <el-icon :size="36"><CircleCheck /></el-icon>
              <p class="health-state-title">诊断检查通过</p>
              <p class="health-state-desc">未发现智能诊断问题</p>
            </div>
            <template v-else>
              <p v-if="k8sgptDedupedCount > 0" class="dedupe-hint">
                已去重 {{ k8sgptDedupedCount }} 条
              </p>
              <el-collapse v-model="expandedK8sgpt" class="k8sgpt-collapse">
                <el-collapse-item
                  v-for="(item, index) in dedupedK8sgpt"
                  :key="k8sgptPanelName(item, index)"
                  :name="k8sgptPanelName(item, index)"
                >
                  <template #title>
                    <span
                      class="collapse-title"
                      :title="k8sgptErrorSummary(item)"
                      >{{ k8sgptFaultTitle(item, index) }}</span
                    >
                  </template>

                  <div class="k8sgpt-panel">
                    <blockquote
                      v-if="k8sgptOriginalMessage(item)"
                      class="detail-quote"
                    >
                      {{ k8sgptOriginalMessage(item) }}
                    </blockquote>

                    <el-divider
                      v-if="hasAiSummarySection(item)"
                      content-position="left"
                    >
                      AI 分析
                    </el-divider>

                    <template v-if="hasK8sgptAiContent(item)">
                      <template v-for="part in [aiParts(item)]" :key="part">
                        <p v-if="part.summary" class="detail-text">
                          {{ part.summary }}
                        </p>
                        <pre
                          v-else-if="
                            !hasAiSolutionSection(item) && item.aiExplanation
                          "
                          class="detail-code"
                          >{{ item.aiExplanation }}</pre
                        >

                        <el-divider
                          v-if="hasAiSolutionSection(item)"
                          content-position="left"
                        >
                          建议修复
                        </el-divider>
                        <pre
                          v-if="hasAiSolutionSection(item)"
                          class="detail-code detail-code--fix"
                          >{{ aiSolutionText(item) }}</pre
                        >
                      </template>
                    </template>

                    <footer class="k8sgpt-fault-meta">
                      更新于 {{ formatIssueUpdatedAt(item.updatedAt) }}
                      <template v-if="item.id != null">
                        · ID {{ item.id }}</template
                      >
                    </footer>
                  </div>
                </el-collapse-item>
              </el-collapse>
            </template>
          </el-tab-pane>
        </el-tabs>
      </template>
    </div>
  </el-drawer>
</template>

<style scoped lang="scss">
.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding-right: 4px;
}

.drawer-title {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
}

.drawer-body {
  min-height: 200px;
  padding-bottom: 16px;
}

.drawer-alert {
  margin-bottom: 12px;
}

.fetch-empty {
  padding: 24px 0;
}

.fetch-empty-tip {
  max-width: 320px;
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
}

.overview {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px 14px;
  margin-bottom: 12px;
  font-size: 14px;
  border-radius: 6px;

  :deep(.el-tag) {
    font-size: 13px;
  }

  &--warn {
    background: var(--el-color-danger-light-9);
    border: 1px solid var(--el-color-danger-light-7);

    > .el-icon {
      color: var(--el-color-danger);
    }
  }

  &--ok {
    background: var(--el-color-success-light-9);
    border: 1px solid var(--el-color-success-light-7);

    > .el-icon {
      color: var(--el-color-success);
    }
  }

  &--pending {
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);

    > .el-icon {
      color: var(--el-text-color-secondary);
    }
  }
}

.overview-msg {
  margin-right: 4px;
  font-size: 14px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.health-state {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  padding: 24px 16px;
  text-align: center;
  border-radius: 8px;

  &--ok {
    background: var(--el-color-success-light-9);
    border: 1px solid var(--el-color-success-light-7);

    .el-icon {
      color: var(--el-color-success);
    }
  }

  &--skip {
    background: var(--el-fill-color-lighter);
    border: 1px dashed var(--el-border-color);

    .health-state-title {
      color: var(--el-text-color-regular);
    }
  }
}

.health-state-title {
  margin: 4px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.health-state-desc {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.analyze-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 10px;
  }

  :deep(.el-tabs__item) {
    font-size: 13px;
  }
}

.tab-label {
  font-size: 13px;
}

.tab-count {
  margin-left: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.policy-table {
  width: 100%;

  :deep(.row-fail) {
    --el-table-tr-bg-color: var(--el-color-danger-light-9);
  }

  :deep(.row-warn) {
    --el-table-tr-bg-color: var(--el-color-warning-light-9);
  }
}

.cell-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.cell-message {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  font-size: 12px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
}

.dedupe-hint {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.k8sgpt-collapse {
  border: none;

  :deep(.el-collapse-item__header) {
    justify-content: flex-start;
    height: auto;
    min-height: 40px;
    padding: 8px 10px;
    margin-bottom: 6px;
    line-height: 1.4;
    text-align: left;
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  :deep(.el-collapse-item__title) {
    flex: 1;
    justify-content: flex-start;
    min-width: 0;
    text-align: left;
  }

  :deep(.el-collapse-item__arrow) {
    margin-left: auto;
  }

  :deep(.el-collapse-item__wrap) {
    border: none;
  }

  :deep(.el-collapse-item__content) {
    padding: 0 2px 10px;
  }
}

.collapse-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.k8sgpt-panel {
  padding: 0 6px;

  :deep(.el-divider) {
    margin: 10px 0 12px;
  }
}

.detail-quote {
  padding: 8px 12px;
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--el-text-color-regular);
  word-break: break-word;
  white-space: pre-wrap;
  background: var(--el-color-danger-light-9);
  border-left: 3px solid var(--el-color-danger);
}

.k8sgpt-fault-meta {
  padding-top: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  border-top: 1px solid var(--el-border-color-lighter);
}

.detail-text {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--el-text-color-primary);
}

.detail-code {
  padding: 8px 10px;
  margin: 0 0 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-regular);
  word-break: break-word;
  white-space: pre-wrap;
  background: var(--el-fill-color-light);
  border-radius: 4px;

  &:last-child {
    margin-bottom: 0;
  }

  &--error {
    color: var(--el-color-danger-dark-2);
    background: var(--el-color-danger-light-9);
  }

  &--fix {
    color: var(--el-text-color-primary);
    background: var(--el-color-primary-light-9);
  }
}
</style>
