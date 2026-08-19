<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  CircleCheckFilled,
  CircleCloseFilled,
  Loading,
  Refresh
} from "@element-plus/icons-vue";
import {
  getRelease,
  getReviewQueue,
  getReviews,
  updateReview,
  type ReviewQueueView
} from "@/api/dragon";
import { formatDate } from "@/utils/date";
import { message } from "@/utils/message";
import {
  usePaginatedSearch,
  type Pagination
} from "@/utils/hooks/usePaginatedSearch";
import { useDetailRoutes } from "@/utils/hooks/useDetailRoute";

defineOptions({ name: "DRGReviewsQueue" });

interface ApiResponse<T = any> {
  data?: T;
  pagination?: Pagination;
  code: number;
  msg?: string;
  success: boolean;
}

type ReviewQueueItem = Record<string, any> & {
  id?: number;
  reviewId?: number;
  releaseId?: number;
  releaseID?: number;
  pipelineId?: number;
  pipelineID?: number;
  environmentId?: number;
  environmentID?: number;
  projectId?: number;
  projectID?: number;
  projectName?: string;
  environmentName?: string;
  pipelineName?: string;
  creator?: string;
  status?: string;
  displayStatus?: string;
  createdAt?: string;
  updatedAt?: string;
};

type ReleaseDetail = {
  id: number;
  taskID?: string;
  projectName?: string;
  environmentName?: string;
  pipelineName?: string;
  gitRef?: string;
  gitRefType?: string;
  gitCommit?: string;
  description?: string;
  creator?: string;
  displayStatus?: string;
  approvalStatus?: string;
  createdAt?: string;
  updatedAt?: string;
};

type ReviewItem = {
  id: number;
  step: number;
  status?: string;
  comment?: string;
  reviewer?: string;
  reviewerName?: string;
  approver?: string;
  approverName?: string;
  operator?: string;
  operatorName?: string;
  creator?: string;
  createdAt?: string;
  updatedAt?: string;
  reviewedAt?: string;
};

const view = ref<ReviewQueueView>("todo");
const viewOptions: Array<{ label: string; value: ReviewQueueView }> = [
  { label: "待我审批", value: "todo" },
  { label: "我已处理", value: "handled" },
  { label: "我发起的", value: "created" }
];

const { goToReleases } = useDetailRoutes();

const data = ref<ReviewQueueItem[]>([]);
const drawerVisible = ref(false);
const drawerLoading = ref(false);
const reviewSubmitting = ref(false);
const currentRow = ref<ReviewQueueItem | null>(null);
const releaseDetail = ref<ReleaseDetail | null>(null);
const reviewList = ref<ReviewItem[]>([]);
const reviewComment = ref("");

async function fetchQueue(p: Pagination) {
  try {
    const res = (await getReviewQueue({
      page: p.page,
      size: p.size,
      sortBy: p.sortBy,
      sortOrder: p.sortOrder,
      keyword: p.keyword,
      view: view.value
    })) as ApiResponse<ReviewQueueItem[]>;

    if (res?.success !== true) {
      message(res?.msg || "获取审批队列失败", { type: "error" });
      data.value = [];
      pagination.value.total = 0;
      return;
    }
    data.value = res.data ?? [];
    pagination.value.total = res.pagination?.total ?? res.data?.length ?? 0;
  } catch (error) {
    message(error instanceof Error ? error.message : "获取审批队列失败", {
      type: "error"
    });
    data.value = [];
    pagination.value.total = 0;
  }
}

const { pagination, refresh } = usePaginatedSearch(fetchQueue, {
  debounceTime: 800,
  initialPage: 1,
  initialSize: 10,
  initialSortBy: "updatedAt",
  initialSortOrder: "desc"
});

onMounted(() => {
  refresh();
});

watch(view, () => {
  pagination.value.page = 1;
  refresh();
});

const tableData = computed(() => data.value ?? []);

function extractIds(row: Partial<ReviewQueueItem>) {
  const projectId = row.projectId ?? row.projectID;
  const environmentId = row.environmentId ?? row.environmentID;
  const pipelineId = row.pipelineId ?? row.pipelineID;
  const releaseId = row.releaseId ?? row.releaseID;
  return { projectId, environmentId, pipelineId, releaseId };
}

function openRelease(row: ReviewQueueItem) {
  const { projectId, environmentId, pipelineId } = extractIds(row);
  if (projectId == null || environmentId == null || pipelineId == null) {
    message("缺少项目/环境/流水线信息，无法跳转", { type: "warning" });
    return;
  }
  goToReleases({ projectId, environmentId, pipelineId });
}

function openCurrentRelease() {
  if (!currentRow.value) return;
  openRelease(currentRow.value);
}

async function openReviewDrawer(row: ReviewQueueItem) {
  const { projectId, environmentId, pipelineId, releaseId } = extractIds(row);
  if (
    projectId == null ||
    environmentId == null ||
    pipelineId == null ||
    releaseId == null
  ) {
    message("缺少发布定位信息，无法加载审批详情", { type: "warning" });
    return;
  }

  currentRow.value = row;
  drawerVisible.value = true;
  drawerLoading.value = true;
  reviewComment.value = "";

  try {
    const [releaseRes, reviewsRes] = (await Promise.all([
      getRelease(projectId, environmentId, pipelineId, releaseId),
      getReviews(projectId, environmentId, pipelineId, releaseId, {
        page: 1,
        size: 100
      })
    ])) as [ApiResponse<ReleaseDetail>, ApiResponse<ReviewItem[]>];

    if (releaseRes?.success !== true) {
      throw new Error(releaseRes?.msg || "获取发布详情失败");
    }
    if (reviewsRes?.success !== true) {
      throw new Error(reviewsRes?.msg || "获取审批记录失败");
    }

    releaseDetail.value = releaseRes.data ?? null;
    reviewList.value = reviewsRes.data ?? [];
  } catch (error) {
    message(error instanceof Error ? error.message : "获取审批详情失败", {
      type: "error"
    });
    drawerVisible.value = false;
    releaseDetail.value = null;
    reviewList.value = [];
  } finally {
    drawerLoading.value = false;
  }
}

function handleDrawerClosed() {
  drawerLoading.value = false;
  reviewSubmitting.value = false;
  reviewComment.value = "";
  currentRow.value = null;
  releaseDetail.value = null;
  reviewList.value = [];
}

const normalizeQueueStatus = (status?: string) =>
  (status ?? "").toString().trim().toLowerCase();

const isQueueApproved = (status?: string) => {
  const v = normalizeQueueStatus(status);
  return (
    ["approved", "pass", "passed", "success"].includes(v) ||
    v.includes("发布成功") ||
    v.includes("审批通过") ||
    v.includes("已通过")
  );
};

const isQueueRejected = (status?: string) => {
  const v = normalizeQueueStatus(status);
  return (
    ["rejected", "reject", "failed", "fail", "error", "denied"].includes(v) ||
    v.includes("发布失败") ||
    v.includes("审批拒绝") ||
    v.includes("已拒绝")
  );
};

const isQueuePending = (status?: string) => {
  const v = normalizeQueueStatus(status);
  if (!v) return true;
  return (
    [
      "pending",
      "process",
      "processing",
      "wait",
      "waiting",
      "todo",
      "to_do",
      "in_progress",
      "in-progress"
    ].includes(v) ||
    v.includes("审批中") ||
    v.includes("待审批")
  );
};

type QueueStatusTag = {
  label: string;
  type: "success" | "warning" | "danger" | "info";
};

function getQueueStatusDisplay(row: {
  status?: string;
  displayStatus?: string;
}): QueueStatusTag {
  const displayLabel = (row.displayStatus ?? "").trim();
  const statusLabel = (row.status ?? "").trim();
  const raw = displayLabel || statusLabel;
  let label = raw || "-";

  if (view.value === "handled" && isQueuePending(raw)) {
    const hasDetailedHandledLabel =
      displayLabel.includes("审批中") ||
      displayLabel.includes("流程中") ||
      displayLabel.includes("第") ||
      displayLabel.includes("已完成");

    if (!hasDetailedHandledLabel) {
      label = "已审批（流程中）";
    }
  }

  if (isQueueApproved(raw)) return { label, type: "success" };
  if (isQueueRejected(raw)) return { label, type: "danger" };
  if (isQueuePending(raw)) return { label, type: "warning" };
  return { label, type: "info" };
}

function formatDateTime(value?: string) {
  return value ? formatDate(value) : "-";
}

const isTodoView = computed(() => view.value === "todo");

const sortedReviewList = computed(() =>
  [...reviewList.value].sort((a, b) => a.step - b.step)
);

const pendingReview = computed(() => {
  if (!isTodoView.value || hasRejected.value) return null;
  return (
    sortedReviewList.value.find(item => isQueuePending(item.status)) ?? null
  );
});

const hasRejected = computed(() =>
  sortedReviewList.value.some(item => isQueueRejected(item.status))
);

const canApprove = computed(
  () => !!pendingReview.value && !reviewSubmitting.value
);

const currentStage = computed(() => {
  if (!sortedReviewList.value.length) return "申请提交";
  if (hasRejected.value) return "审批拒绝";
  const pending = sortedReviewList.value.find(item =>
    isQueuePending(item.status)
  );
  if (pending) return `审批中（第 ${pending.step} 步）`;
  return "审批完成";
});

type ApprovalCardStatus = "wait" | "process" | "success" | "error";

function getReviewCardStatus(status?: string): ApprovalCardStatus {
  if (isQueueApproved(status)) return "success";
  if (isQueueRejected(status)) return "error";
  if (isQueuePending(status)) return "process";
  return "wait";
}

const submitStepStatus = (): "wait" | "process" | "success" =>
  sortedReviewList.value.length > 0 ? "success" : "process";

const rejectedStep = computed(() => {
  const rejected = sortedReviewList.value.find(item =>
    isQueueRejected(item.status)
  );
  return rejected?.step ?? -1;
});

const approvalStageCards = computed(() => {
  const submitter =
    releaseDetail.value?.creator || currentRow.value?.creator || "-";
  const submittedAt = formatDateTime(
    releaseDetail.value?.createdAt || currentRow.value?.createdAt
  );

  const cards: Array<{
    key: string;
    title: string;
    status: ApprovalCardStatus;
    description: string;
  }> = [
    {
      key: "submit",
      title: "申请提交",
      status: submitStepStatus(),
      description: `发起人员：${submitter}\n提交时间：${submittedAt}`
    }
  ];

  sortedReviewList.value.forEach(item => {
    const desc = [
      `审批人员：${getReviewerName(item)}`,
      `审批时间：${
        getReviewCardStatus(item.status) === "process"
          ? "待审批"
          : getReviewActionTime(item)
      }`
    ];

    if (item.comment?.trim()) {
      desc.push(
        `${isQueueRejected(item.status) ? "拒绝原因" : "审批备注"}：${item.comment.trim()}`
      );
    }

    cards.push({
      key: `step-${item.id}`,
      title: `第 ${item.step} 步审批`,
      status: getReviewCardStatus(item.status),
      description: desc.join("\n")
    });
  });

  return cards;
});

const visibleApprovalStageCards = computed(() => {
  if (hasRejected.value && rejectedStep.value >= 0) {
    return approvalStageCards.value.slice(0, rejectedStep.value + 2);
  }
  return approvalStageCards.value;
});

const currentHighlightIndex = computed(() => {
  if (hasRejected.value && visibleApprovalStageCards.value.length > 0) {
    return visibleApprovalStageCards.value.length - 1;
  }
  const processIndex = visibleApprovalStageCards.value.findIndex(
    item => item.status === "process"
  );
  if (processIndex >= 0) return processIndex;
  return Math.max(visibleApprovalStageCards.value.length - 1, 0);
});

const drawerStatusTag = computed(() =>
  currentRow.value
    ? getQueueStatusDisplay(currentRow.value)
    : { label: "-", type: "info" as const }
);

const drawerTitle = computed(() => {
  const row = currentRow.value;
  return row
    ? `${isTodoView.value ? "审批" : "审批详情"} · ${row.projectName || "-"} / ${row.pipelineName || "-"}`
    : "审批详情";
});

function getReviewerName(review?: ReviewItem | null) {
  if (!review) return "-";
  return (
    review.reviewerName ||
    review.reviewer ||
    review.approverName ||
    review.approver ||
    review.operatorName ||
    review.operator ||
    review.creator ||
    "-"
  );
}

function getReviewActionTime(review?: ReviewItem | null) {
  if (!review) return "-";
  return formatDateTime(
    review.reviewedAt || review.updatedAt || review.createdAt
  );
}

function formatCommit(commit?: string) {
  return commit ? commit.slice(0, 8) : "-";
}

async function submitReview(status: "approved" | "rejected") {
  const row = currentRow.value;
  const targetReview = pendingReview.value;
  const { projectId, environmentId, pipelineId, releaseId } = extractIds(
    row ?? {}
  );

  if (
    row == null ||
    targetReview == null ||
    projectId == null ||
    environmentId == null ||
    pipelineId == null ||
    releaseId == null
  ) {
    message("缺少审批所需参数", { type: "warning" });
    return;
  }

  if (status === "rejected" && !reviewComment.value.trim()) {
    message("拒绝时必须填写审批备注", { type: "warning" });
    return;
  }

  reviewSubmitting.value = true;
  try {
    const res = (await updateReview(
      projectId,
      environmentId,
      pipelineId,
      releaseId,
      targetReview.id,
      {
        status,
        comment: reviewComment.value.trim()
      }
    )) as ApiResponse;

    if (res?.success !== true) {
      message(res?.msg || "审批失败", { type: "error" });
      return;
    }

    message(status === "approved" ? "审批已通过" : "审批已拒绝", {
      type: status === "approved" ? "success" : "error"
    });
    drawerVisible.value = false;
    refresh();
  } catch (error) {
    message(error instanceof Error ? error.message : "审批失败", {
      type: "error"
    });
  } finally {
    reviewSubmitting.value = false;
  }
}
</script>

<template>
  <div class="app-container">
    <div class="filter-container">
      <el-select v-model="view" style="width: 180px" placeholder="选择视图">
        <el-option
          v-for="opt in viewOptions"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        />
      </el-select>
      <el-button type="info" plain style="margin-left: 8px" @click="refresh">
        <el-icon><Refresh /></el-icon>
        <span>刷 新</span>
      </el-button>

      <div style=" float: right;min-width: 350px; margin-bottom: 10px">
        <el-input v-model="pagination.keyword" placeholder="输入关键字搜索" />
      </div>
    </div>

    <el-table :data="tableData" stripe>
      <el-table-column prop="projectName" label="项目" show-overflow-tooltip />
      <el-table-column
        prop="environmentName"
        label="环境"
        show-overflow-tooltip
      />
      <el-table-column
        prop="pipelineName"
        label="应用"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="displayStatus" label="状态">
        <template #default="{ row }">
          <el-tag :type="getQueueStatusDisplay(row).type">
            {{ getQueueStatusDisplay(row).label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="creator" label="发起人" show-overflow-tooltip />
      <el-table-column
        prop="updatedAt"
        label="更新时间"
        width="160"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          {{ formatDateTime(row.updatedAt) }}
        </template>
      </el-table-column>

      <el-table-column
        fixed="right"
        label="操作"
        width="150"
        align="right"
        header-align="right"
      >
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            size="small"
            @click="openReviewDrawer(row)"
          >
            {{ view === "todo" ? "审批" : "查看" }}
          </el-button>
          <el-button link type="primary" size="small" @click="openRelease(row)">
            打开发布
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="pagination.page"
      v-model:page-size="pagination.size"
      background
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next,"
      :total="pagination.total"
      style="float: right"
    />

    <el-drawer
      v-model="drawerVisible"
      :title="drawerTitle"
      size="45%"
      destroy-on-close
      @closed="handleDrawerClosed"
    >
      <div v-loading="drawerLoading" class="review-drawer">
        <template v-if="currentRow">
          <div class="review-drawer__header">
            <div class="review-drawer__section-title" style="margin-bottom: 0">
              基本信息
            </div>
          </div>

          <el-descriptions :column="2" border>
            <el-descriptions-item label="项目">
              {{ releaseDetail?.projectName || currentRow.projectName || "-" }}
            </el-descriptions-item>
            <el-descriptions-item label="环境">
              {{
                releaseDetail?.environmentName ||
                currentRow.environmentName ||
                "-"
              }}
            </el-descriptions-item>
            <el-descriptions-item label="流水线">
              {{
                releaseDetail?.pipelineName || currentRow.pipelineName || "-"
              }}
            </el-descriptions-item>
            <el-descriptions-item label="任务 ID">
              {{ releaseDetail?.taskID || "-" }}
            </el-descriptions-item>
            <el-descriptions-item label="分支 / Tag">
              {{ releaseDetail?.gitRef || "-" }}
            </el-descriptions-item>
            <el-descriptions-item label="Commit">
              {{ formatCommit(releaseDetail?.gitCommit) }}
            </el-descriptions-item>
            <el-descriptions-item label="发起人">
              {{ releaseDetail?.creator || currentRow.creator || "-" }}
            </el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="drawerStatusTag.type">
                {{ drawerStatusTag.label }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="创建时间">
              {{
                formatDateTime(releaseDetail?.createdAt || currentRow.createdAt)
              }}
            </el-descriptions-item>
            <el-descriptions-item label="更新时间">
              {{
                formatDateTime(releaseDetail?.updatedAt || currentRow.updatedAt)
              }}
            </el-descriptions-item>
          </el-descriptions>

          <div v-if="releaseDetail?.description" class="review-drawer__section">
            <div class="review-drawer__section-title">发布说明</div>
            <div class="review-drawer__description">
              {{ releaseDetail.description }}
            </div>
          </div>

          <div class="review-drawer__section">
            <div class="review-drawer__section-title">审批流程</div>
            <div class="approval-stage-cards">
              <div
                v-for="(item, index) in visibleApprovalStageCards"
                :key="item.key"
                class="approval-stage-card"
                :class="{ 'is-current': index === currentHighlightIndex }"
              >
                <div
                  class="approval-stage-card__status"
                  :class="'is-' + item.status"
                >
                  <el-icon v-if="item.status === 'success'">
                    <CircleCheckFilled />
                  </el-icon>
                  <el-icon v-else-if="item.status === 'error'">
                    <CircleCloseFilled />
                  </el-icon>
                  <el-icon v-else-if="item.status === 'process'">
                    <Loading />
                  </el-icon>
                  <span v-else class="approval-stage-card__dot" />
                </div>
                <div class="approval-stage-card__body">
                  <div class="approval-stage-card__title">{{ item.title }}</div>
                  <div class="approval-stage-card__desc">
                    {{ item.description }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="isTodoView" class="review-drawer__section">
            <div class="review-drawer__section-title">审批备注</div>
            <el-input
              v-model="reviewComment"
              type="textarea"
              :rows="4"
              placeholder="通过可选填，拒绝时必填"
            />
          </div>
        </template>
      </div>

      <template #footer>
        <div class="review-drawer__footer">
          <el-button @click="openCurrentRelease">打开发布</el-button>
          <div class="review-drawer__footer-actions">
            <el-button
              v-if="isTodoView"
              type="danger"
              :loading="reviewSubmitting"
              :disabled="!canApprove"
              @click="submitReview('rejected')"
            >
              拒绝
            </el-button>
            <el-button
              v-if="isTodoView"
              type="primary"
              :loading="reviewSubmitting"
              :disabled="!canApprove"
              @click="submitReview('approved')"
            >
              通过
            </el-button>
          </div>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped lang="scss">
.review-drawer {
  min-height: 240px;
}

.review-drawer__header {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
  font-size: 18px;
  font-weight: 600;
}

.review-drawer__section {
  margin-top: 20px;
}

.review-drawer__section-title {
  margin-bottom: 10px;
  font-size: 16px;
  font-weight: 600;
}

.review-drawer__description {
  padding: 12px;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}

.approval-stage-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}

.approval-stage-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.approval-stage-card.is-current {
  background: #fdf6ec;
  border-color: #e6a23c;
  box-shadow: 0 0 0 1px #e6a23c;
}

.approval-stage-card__status {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 18px;
  border-radius: 50%;
}

.approval-stage-card__status.is-success {
  color: #67c23a;
}

.approval-stage-card__status.is-error {
  color: #f56c6c;
}

.approval-stage-card__status.is-process {
  color: #e6a23c;
}

.approval-stage-card__status.is-wait .approval-stage-card__dot {
  display: block;
  width: 10px;
  height: 10px;
  background: #fff;
  border: 2px solid #dcdfe6;
  border-radius: 50%;
}

.approval-stage-card__body {
  flex: 1;
  min-width: 0;
}

.approval-stage-card__title {
  margin-bottom: 6px;
  font-weight: 600;
  color: #303133;
}

.approval-stage-card.is-current .approval-stage-card__title {
  color: #e6a23c;
}

.approval-stage-card__desc {
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.5;
  color: #606266;
  white-space: pre-line;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

.review-drawer__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.review-drawer__footer-actions {
  display: flex;
  gap: 8px;
}
</style>
