export const exampleSources = import.meta.glob<string>("../../examples/*.jpu", {
  eager: true,
  query: "?raw",
  import: "default",
});
