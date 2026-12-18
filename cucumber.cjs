module.exports = {
  default: {
    paths: ['e2e/features/**/*.feature'],
    import: ['e2e/support/**/*.mjs', 'e2e/step-definitions/**/*.mjs'],
    format: ['progress-bar', 'json:reports/cucumber-report.json'],
    publishQuiet: true,
  },
};
