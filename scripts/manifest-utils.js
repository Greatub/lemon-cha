function parseTarget(argv) {
  const flag = argv.find((arg) => arg === "--target" || arg.startsWith("--target="));
  const target = flag?.includes("=") ? flag.split("=")[1] : argv[argv.indexOf(flag) + 1];
  if (!flag || !target) return "all";
  if (["all", "chrome", "firefox"].includes(target)) return target;
  throw new Error(`Unsupported target: ${target}`);
}

function createManifest(baseManifest, browserTarget) {
  const manifest = structuredClone(baseManifest);

  if (browserTarget === "firefox") {
    delete manifest.side_panel;
    manifest.permissions = manifest.permissions.filter((permission) => permission !== "sidePanel");
    manifest.background = {
      scripts: ["src/model-parameters.js", "src/workspace-text.js", baseManifest.background?.service_worker].filter(Boolean)
    };
    manifest.browser_specific_settings = {
      ...(manifest.browser_specific_settings || {}),
      gecko: {
        id: "lemon-cha@georgehuang.local",
        data_collection_permissions: {
          required: ["none"]
        },
        strict_min_version: "113.0",
        ...(manifest.browser_specific_settings?.gecko || {})
      }
    };
  }

  return manifest;
}

module.exports = { parseTarget, createManifest };
