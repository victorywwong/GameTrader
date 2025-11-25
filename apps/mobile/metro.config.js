const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.server = {
  ...config.server,
  port: 8083,
};

config.resolver.assetExts = [...config.resolver.assetExts, 'bin'];

module.exports = config;
