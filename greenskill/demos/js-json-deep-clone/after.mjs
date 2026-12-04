/**
 * Fix: plain recursive deep clone (faster than JSON round-trip on this tree).
 * structuredClone was measured slower here; see README.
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

function deepClone(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    const copy = new Array(value.length);
    for (let i = 0; i < value.length; i++) {
      copy[i] = deepClone(value[i]);
    }
    return copy;
  }
  const copy = {};
  for (const key of Object.keys(value)) {
    copy[key] = deepClone(value[key]);
  }
  return copy;
}

const root = buildTree(5, 5);
const clones = 40;
let checksum = 0;

for (let i = 0; i < clones; i++) {
  const copy = deepClone(root);
  checksum += copy.children.length + copy.meta.depth + copy.children[0].children.length;
}

console.log(JSON.stringify({ clones, checksum, sample: root.meta }));
