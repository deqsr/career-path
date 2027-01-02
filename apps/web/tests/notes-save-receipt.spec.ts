import { expect, test } from "@playwright/test";
import { confirmsNoteSave } from "../components/notes/confirmNoteSave";

test("confirmation requires the exact submitted note including a cleared module", () => {
  const draft = { title: "Note", content_markdown: "edited", node_id: null, tags: ["a"], is_pinned: false };
  const ok = { id: "note", ...draft };
  expect(confirmsNoteSave(ok, "note", draft)).toBe(true);
  for (const changed of [{id:"other"}, {node_id:"old"}, {node_id:undefined}, {title:"old"}, {content_markdown:"old"}, {tags:[]}, {tags:["b"]}, {is_pinned:true}]) {
    expect(confirmsNoteSave({...ok, ...changed}, "note", draft)).toBe(false);
  }
});
