import assert from "node:assert/strict";
import test from "node:test";
import { hasApproval, reviewIdentity } from "./release";

test("a review is tied to the exact candidate revisions", () => {
  const candidate = {
    text: { id: "text-a", revision: 2 },
    set: { id: "set-a", revision: 4 },
  };
  const record = {
    target: "work",
    result: "approved",
    ...reviewIdentity("work", candidate),
  };
  assert.equal(hasApproval("work", candidate, [record]), true);
  assert.equal(
    hasApproval(
      "work",
      { ...candidate, text: { ...candidate.text, revision: 3 } },
      [record],
    ),
    false,
  );
  assert.equal(hasApproval("text", candidate, [record]), false);
});

test("text and image reviews only bind the relevant revision", () => {
  const candidate = {
    text: { id: "text-a", revision: 1 },
    set: { id: "set-a", revision: 1 },
  };
  const textReview = {
    target: "text",
    result: "approved",
    ...reviewIdentity("text", candidate),
  };
  const imageReview = {
    target: "images",
    result: "approved",
    ...reviewIdentity("images", candidate),
  };
  assert.equal(
    hasApproval("text", { ...candidate, set: { id: "set-b", revision: 9 } }, [
      textReview,
    ]),
    true,
  );
  assert.equal(
    hasApproval(
      "images",
      { ...candidate, text: { id: "text-b", revision: 9 } },
      [imageReview],
    ),
    true,
  );
});
