// Babel settings used only by Jest. Vite does its own build, so this does not change the app.
module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
  ],
  plugins: ["babel-plugin-transform-vite-meta-env"],
};
