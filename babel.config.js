// Reanimated's worklets plugin MUST be last. On Reanimated 4 (SDK 54+) the plugin
// lives in react-native-worklets; on Reanimated 3 use 'react-native-reanimated/plugin'.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: ["react-native-worklets/plugin"],
  };
};
