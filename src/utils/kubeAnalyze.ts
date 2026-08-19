import type { K8sGptIssueItem, KubeAnalyzeResult } from "@/api/kubernetes";

const emptySummary = (): KubeAnalyzeResult["summary"] => ({
  policyFail: 0,
  policyError: 0,
  policyWarn: 0,
  k8sgptIssues: 0
});

const emptyMeta = (): NonNullable<KubeAnalyzeResult["meta"]> => ({
  policyChecked: false,
  k8sgptChecked: false
});

/** 兼容新结构对象与旧版 k8sgpt 数组 */
export function normalizeKubeAnalyzeResult(
  data: unknown
): KubeAnalyzeResult | null {
  if (!data) return null;

  if (Array.isArray(data)) {
    const k8sgpt = data as K8sGptIssueItem[];
    return {
      summary: { ...emptySummary(), k8sgptIssues: k8sgpt.length },
      policy: [],
      k8sgpt,
      meta: { policyChecked: false, k8sgptChecked: true }
    };
  }

  if (typeof data !== "object") return null;

  const raw = data as Partial<KubeAnalyzeResult>;
  const policy = raw.policy ?? [];
  const k8sgpt = raw.k8sgpt ?? [];

  return {
    summary: raw.summary ?? {
      ...emptySummary(),
      policyFail: policy.filter(p => p.result?.toLowerCase() === "fail").length,
      policyWarn: policy.filter(p =>
        ["warn", "warning"].includes((p.result || "").toLowerCase())
      ).length,
      policyError: policy.filter(p => p.result?.toLowerCase() === "error")
        .length,
      k8sgptIssues: k8sgpt.length
    },
    policy,
    k8sgpt,
    meta: raw.meta ?? emptyMeta()
  };
}

export interface ParsedAiExplanation {
  summary: string;
  solution: string;
}

/** 从 aiExplanation 拆分 Error / Solution 段 */
export function parseAiExplanation(text: string): ParsedAiExplanation {
  const raw = (text || "").trim();
  if (!raw) return { summary: "", solution: "" };
  const m = raw.match(/\n\nSolution[：:]\s*/i);
  if (m && m.index != null) {
    return {
      summary: raw
        .slice(0, m.index)
        .replace(/^Error[：:]\s*/i, "")
        .trim(),
      solution: raw.slice(m.index + m[0].length).trim()
    };
  }
  return {
    summary: raw.replace(/^Error[：:]\s*/i, "").trim(),
    solution: ""
  };
}

/** 卡片标题：优先 errorType，否则资源定位 */
export function k8sgptIssueTitle(item: K8sGptIssueItem): string {
  const err = (item.errorType || "").trim();
  if (err) return err;
  return `${item.kind}/${item.resourceName}`;
}

/** 标签行：kind · status · lifecycle（过滤空值） */
export function k8sgptIssueTags(item: K8sGptIssueItem): string[] {
  return [item.kind, item.status, item.lifecycle].filter(Boolean);
}

/** 从修复说明中提取首条 kubectl 命令（含代码块内） */
export function extractKubectlCommand(text: string): string {
  const raw = (text || "").trim();
  if (!raw) return "";

  const fences = [...raw.matchAll(/```[\s\S]*?\n([\s\S]*?)```/g)];
  for (const m of fences) {
    const body = m[1].trim();
    const line = body.split("\n").find(l => /^\s*kubectl\b/i.test(l));
    if (line) return line.trim();
    if (/^kubectl\b/i.test(body)) return body.split("\n")[0].trim();
  }

  const line = raw.split("\n").find(l => /^\s*kubectl\b/i.test(l));
  return line?.trim() || "";
}

export function k8sgptIssueKey(item: K8sGptIssueItem, index: number): string {
  return item.contentHash || `k8sgpt-${index}`;
}

export function k8sgptOriginalMessage(item: K8sGptIssueItem): string {
  return (item.originalError || item.errorType || "").trim();
}

/** 策略 / 诊断均已检查且无问题项 */
export function isKubeAnalyzeAllHealthy(
  data: KubeAnalyzeResult | null
): boolean {
  if (!data?.meta) return false;
  const { policyChecked, k8sgptChecked } = data.meta;
  return (
    policyChecked &&
    k8sgptChecked &&
    data.policy.length === 0 &&
    data.k8sgpt.length === 0
  );
}
