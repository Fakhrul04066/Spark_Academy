export const workspaceParam = "workspace";

export function workspaceApi(
  url: string,
  teacher = typeof window !== "undefined" && window.location.pathname.split("/")[1] === "teacher",
) {
  if (!teacher) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}${workspaceParam}=teacher`;
}
