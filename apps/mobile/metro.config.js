const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

/*
 * Metro does not follow a monorepo by default. The app imports `@rota/api` for
 * its tRPC types and the workspace hoists most packages to the repository
 * root, so Metro has to watch the root and look for modules in both places.
 */
const workspaceRoot = path.resolve(__dirname, '../..');
const config = getDefaultConfig(__dirname);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
