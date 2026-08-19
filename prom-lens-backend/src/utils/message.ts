import { ElMessage, type MessageOptions } from "element-plus";

export function message(
  message: string | undefined,
  options: Partial<MessageOptions> = {}
) {
  return ElMessage({
    message: message || "操作失败",
    type: options.type || "error",
    duration: options.duration ?? 3000,
    ...options
  });
}
