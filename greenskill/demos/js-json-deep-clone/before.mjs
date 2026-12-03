/**
 * Anti-pattern: JSON.parse(JSON.stringify(x)) as a deep clone (CPU + GC pressure).
 */
function buildTree(depth, breadth) {
  if (depth === 0) {
    return { v: breadth, tags: ["a", "b", "c"], flag: false, n: 1.5 };
  }
  const children = [];
  for (let i = 0; i < breadth; i++) {
    children.push(buildTree(depth - 1, breadth));
  }
  return { depth, children, meta: { depth, breadth } };
}

const root = buildTree(5, 5);
const clones = 40;
let checksum = 0;

for (let i = 0; i < clones; i++) {
  const copy = JSON.parse(JSON.stringify(root));
  checksum += copy.children.length + copy.meta.depth + copy.children[0].children.length;
}

console.log(JSON.stringify({ clones, checksum, sample: root.meta }));
