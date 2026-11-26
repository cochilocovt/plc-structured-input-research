'use strict';

const fs = require('node:fs');
const Motion = require('../../core');
const {plan} = require('../../keyence');

if (require.main === module) {
  try {
    const [path, ...extra] = process.argv.slice(2);
    if (extra.length) throw Error('Usage: node plan.js [motion-neutral-rungs.json]');
    const graph = require('../fixtures.json').graph;
    const bundle = path === undefined ? {schema:'neutral-rungs/v1', graph, rungs:Motion.compile(graph)} : JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
    process.stdout.write(plan(bundle).text);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = {plan};
