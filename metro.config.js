// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Bundle the offline dictionary (assets/dictionary/wordy-en.db) as an asset.
config.resolver.assetExts.push('db');

module.exports = config;
