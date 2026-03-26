// ---------------------------------------------------------------------------
// Metro config for the admin app (monorepo-aware)
// ---------------------------------------------------------------------------
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Watch all packages in the monorepo
config.watchFolders = [monorepoRoot];

// Resolve modules from both the app and the monorepo root
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

// Ensure we don't have duplicate React / React Native
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
