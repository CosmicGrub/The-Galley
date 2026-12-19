// Dynamic layer over app.json. Only adds what has to vary per build:
// EXPO_BASE_URL lets the web/PWA build be hosted under a sub-path
// (e.g. GitHub Pages project sites: EXPO_BASE_URL=/the-galley).
module.exports = ({ config }) => {
  const baseUrl = (process.env.EXPO_BASE_URL || "").replace(/\/+$/, "");
  return {
    ...config,
    experiments: { ...config.experiments, ...(baseUrl ? { baseUrl } : {}) },
  };
};
