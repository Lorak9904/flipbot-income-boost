const { readFileSync } = require('node:fs');
const Module = require('node:module');
const { dirname, join } = require('node:path');
const ts = require('typescript');

const root = join(__dirname, '../src');
function load(path) {
  const filename = path + '.ts';
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = module.paths;
  loaded.require = name => {
    if (name.startsWith('@/')) return load(join(root, name.slice(2)));
    if (name.startsWith('.')) return load(join(dirname(path), name));
    return require(name);
  };
  loaded._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText, filename);
  return loaded.exports;
}

module.exports = path => load(join(root, path));
