const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const sdkRoot = path.resolve(projectRoot, "../../packages/sdk");
const ownerAssistantRoot = path.resolve(projectRoot, "../../packages/owner-assistant");
const securityRoot = path.resolve(projectRoot, "../../packages/security");
const agentsRoot = path.resolve(projectRoot, "../../packages/agents");
const config = getDefaultConfig(projectRoot);

config.watchFolders = [...(config.watchFolders || []), sdkRoot, ownerAssistantRoot, securityRoot, agentsRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(projectRoot, "../../node_modules")
];

module.exports = config;
