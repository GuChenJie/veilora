export type Target = "work" | "text" | "images";
type Version = { slot: "draft" | "public" };

export function releaseCandidate<Text extends Version, Set extends Version>(
  target: Target,
  texts: Text[],
  sets: Set[],
) {
  const choose = <T extends Version>(rows: T[], includeDraft: boolean) =>
    (includeDraft ? rows.find((row) => row.slot === "draft") : undefined) ??
    rows.find((row) => row.slot === "public");
  return {
    text: choose(texts, target !== "images"),
    set: choose(sets, target !== "text"),
  };
}

export type Revision = { id: string; revision: number };
export type RevisionPair = { text?: Revision; set?: Revision };
export type ReviewRecord = {
  target: string;
  result: string;
  textId: string | null;
  textRevision: number | null;
  setId: string | null;
  setRevision: number | null;
};

export function reviewIdentity(target: Target, candidate: RevisionPair) {
  return {
    textId: target === "images" ? null : (candidate.text?.id ?? null),
    textRevision:
      target === "images" ? null : (candidate.text?.revision ?? null),
    setId: target === "text" ? null : (candidate.set?.id ?? null),
    setRevision: target === "text" ? null : (candidate.set?.revision ?? null),
  };
}

// Rows arrive newest first and only from the current review cycle.
export function hasApproval(
  target: Target,
  candidate: RevisionPair,
  records: ReviewRecord[],
) {
  const key = reviewIdentity(target, candidate);
  return (
    records.find(
      (record) =>
        record.target === target &&
        record.textId === key.textId &&
        record.textRevision === key.textRevision &&
        record.setId === key.setId &&
        record.setRevision === key.setRevision,
    )?.result === "approved"
  );
}
