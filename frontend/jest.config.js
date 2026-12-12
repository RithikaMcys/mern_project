
export default {
  testEnvironment: "jsdom",
  transform: {
    "^.+\\.jsx?$": "babel-jest"
  },
 testMatch: [
  "**/test/app.test.jsx"
],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
};
