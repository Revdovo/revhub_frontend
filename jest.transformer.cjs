const tsJest = require('ts-jest').default;

const transformer = tsJest.createTransformer({
  tsconfig: 'tsconfig.spec.json',
});

module.exports = {
  process(sourceText, sourcePath, options) {
    const patched = sourceText.includes('import.meta')
      ? sourceText.replace(/\bimport\.meta\b/g, '({ env: process.env })')
      : sourceText;
    return transformer.process(patched, sourcePath, options);
  },
  getCacheKey(sourceText, sourcePath, options) {
    return transformer.getCacheKey(sourceText, sourcePath, options);
  },
};
