// Jest setup for the frontend unit tests (Katherine's Login, Register and api tests)
module.exports = {
  testEnvironment: "jsdom",
  transform: { "^.+\\.(js|jsx)$": ["babel-jest", { configFile: "./babel.jest.cjs" }] },
  moduleFileExtensions: ["js", "jsx"],
};
