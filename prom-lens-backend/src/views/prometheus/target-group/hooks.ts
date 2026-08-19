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

export function useTargets() {
  const route = useRoute();
  const router = useRouter();
  const getParameter =
    Object.keys(route.params).length > 0 ? route.params : route.query;
  function goToTargets(
    parameter: LocationQueryRaw | RouteParamsRaw,
    model: "query" | "params"
  ) {
    const params = normalizeParams(parameter);
    if (model === "params") router.push({ name: "PromTarget", params });
  }
  const initToTargets = (model: "params") => goToTargets(getParameter, model);
  return { goToTargets, initToTargets, getParameter, router };
}
