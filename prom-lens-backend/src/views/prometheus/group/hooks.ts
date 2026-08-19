import {
  useRoute,
  useRouter,
  type LocationQueryRaw,
  type RouteParamsRaw
} from "vue-router";

function normalizeParams(parameter: LocationQueryRaw | RouteParamsRaw) {
  const normalized: RouteParamsRaw = {};
  Object.keys(parameter).forEach(key => {
    const value = parameter[key];
    if (value == null) return;
    normalized[key] = Array.isArray(value)
      ? value.map(item => String(item))
      : String(value);
  });
  return normalized;
}

export function useRules() {
  const route = useRoute();
  const router = useRouter();
  const getParameter =
    Object.keys(route.params).length > 0 ? route.params : route.query;
  function goToRules(
    parameter: LocationQueryRaw | RouteParamsRaw,
    model: "query" | "params"
  ) {
    const params = normalizeParams(parameter);
    if (model === "params") router.push({ name: "PromRule", params });
  }
  const initToRules = (model: "params") => goToRules(getParameter, model);
  return { goToRules, initToRules, getParameter, router };
}
