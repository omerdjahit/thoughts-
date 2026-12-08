// Builds src/data/seed.generated.json from content/starter-content.md.
// Format (see the "How to edit" notes at the top of that file):
//   ## Topic                     top-level territory
//   **Sub** or **Sub / Deeper**   subtopic path under the current topic, any depth
//   - Q|P|I: text                a thought; indent 2 spaces per level for replies
//   - P[+]: text / P[-]: text    a reply that agrees / disagrees with the thought above it
import { readFileSync, writeFileSync } from "node:fs";

const md = readFileSync(new URL("../content/starter-content.md", import.meta.url), "utf8");
const TYPES = { Q: "question", P: "perspective", I: "idea" };
const slug = (s) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Deterministic, skewed vote counts: most items get a few, some get lots, some are divisive.
function demoVotes(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  const r1 = ((h >>> 0) % 1000) / 1000;
  const r2 = ((Math.imul(h, 2654435761) >>> 0) % 1000) / 1000;
  const total = Math.round(2 + Math.pow(r1, 2.4) * 140);
  const agreeShare = 0.15 + r2 * 0.8;
  const agree = Math.round(total * agreeShare);
  return { agree, disagree: total - agree };
}

const topics = [];
const topicLinks = [];
const contributions = [];
const ensureTopic = (id, name, parentId) => {
  let t = topics.find((x) => x.id === id);
  if (!t) topics.push((t = { id, name, parentId }));
  return t;
};

let section = null; // "topics" | "bridges" | null
let topic = null; // current top-level topic
let current = null; // most specific topic for new thoughts
let n = 0;
const stack = []; // ancestry of the reply chain being read

for (const raw of md.split("\n")) {
  const line = raw.replace(/\s+$/, "");
  const h2 = line.match(/^## (.+)$/);
  if (h2) {
    const name = h2[1].trim();
    if (/^Cross-topic bridges/i.test(name)) section = "bridges";
    else if (/^How to edit/i.test(name)) section = null;
    else {
      section = "topics";
      topic = current = ensureTopic(slug(name), name, null);
    }
    stack.length = 0;
    continue;
  }
  if (section === "topics") {
    const sub = line.match(/^\*\*(.+)\*\*$/);
    if (sub) {
      let parent = topic;
      for (const part of sub[1].split("/").map((p) => p.trim())) {
        parent = ensureTopic(`${parent.id}--${slug(part)}`, part, parent.id);
      }
      current = parent;
      stack.length = 0;
      continue;
    }
    const item = line.match(/^( *)- ([QPI])(?:\[([+-])\])?: (.+)$/);
    if (item && current) {
      const depth = item[1].length / 2;
      if (!Number.isInteger(depth) || depth > stack.length) throw new Error(`Bad indent: ${line}`);
      stack.length = depth;
      const parent = stack[depth - 1];
      // most specific first, then its ancestors, so a thought appears under every level
      const topicIds = [];
      for (let t = current; t; t = topics.find((x) => x.id === t.parentId)) topicIds.push(t.id);
      const c = {
        id: `t${++n}`,
        type: TYPES[item[2]],
        body: item[4].trim(),
        parentId: parent ? parent.id : null,
        rootId: parent ? (parent.rootId ?? parent.id) : null,
        topicIds,
        authorName: "Thoughts Team", // the house account that posts seed content
        isSeed: true,
      };
      if (item[3]) c.stance = item[3] === "+" ? 1 : -1; // agrees / disagrees with the thought it replies to
      // Demo engagement so bubble sizes vary (see docs/decisions.md). Questions are never voted on.
      if (c.type !== "question") c.seedVotes = demoVotes(c.id + c.body);
      contributions.push(c);
      stack.push(c);
    }
  } else if (section === "bridges") {
    const m = line.match(/^- (.+?) ↔ (.+?)$/);
    if (m) {
      const id = (label) => {
        const parts = label.split("·").map((p) => slug(p.trim()));
        const tid = parts.join("--");
        if (!topics.some((x) => x.id === tid)) throw new Error(`Unknown topic in bridge: ${label}`);
        return tid;
      };
      topicLinks.push({ source: id(m[1]), target: id(m[2]), relation: "related" });
    }
  }
}

writeFileSync(
  new URL("../src/data/seed.generated.json", import.meta.url),
  JSON.stringify({ topics, topicLinks, contributions }, null, 2) + "\n",
);
const roots = contributions.filter((c) => !c.parentId).length;
console.log(
  `Seed: ${topics.filter((t) => !t.parentId).length} big topics, ${topics.length} topics in total, ` +
    `${topicLinks.length} bridges, ${roots} thoughts, ${contributions.length - roots} replies`,
);
