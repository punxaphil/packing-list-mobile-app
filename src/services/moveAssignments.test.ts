import { describe, expect, it } from "vitest";
import type { PackItem } from "~/types/PackItem.ts";
import { countAssignments, planAssignmentMove } from "./moveAssignments.ts";

const item = (id: string, members: PackItem["members"], checked = false): PackItem => ({
  id,
  name: id,
  checked,
  members,
  category: "category",
  packingList: "list",
  rank: 1,
});

describe("planAssignmentMove", () => {
  it("moves a simple assignment to the other member", () => {
    const moves = planAssignmentMove([item("a", [{ id: "from", checked: false }])], "from", "to");
    expect(moves).toHaveLength(1);
    expect(moves[0].members).toEqual([{ id: "to", checked: false }]);
    expect(moves[0].checked).toBe(false);
    expect(moves[0].action).toBe("assigned");
  });

  it("carries the ticked state over to the target member", () => {
    const moves = planAssignmentMove(
      [
        item(
          "a",
          [
            { id: "from", checked: true },
            { id: "other", checked: true },
          ],
          true
        ),
      ],
      "from",
      "to"
    );
    expect(moves[0].members).toEqual([
      { id: "to", checked: true },
      { id: "other", checked: true },
    ]);
    expect(moves[0].checked).toBe(true);
  });

  it("keeps the target in place when replacing, preserving member order", () => {
    const moves = planAssignmentMove(
      [
        item("a", [
          { id: "other", checked: false },
          { id: "from", checked: true },
          { id: "third", checked: false },
        ]),
      ],
      "from",
      "to"
    );
    expect(moves[0].members.map((member) => member.id)).toEqual(["other", "to", "third"]);
  });

  it("removes only the source when both are assigned, ticked if either was", () => {
    const cases = [
      { from: true, to: false, expected: true },
      { from: false, to: true, expected: true },
      { from: true, to: true, expected: true },
      { from: false, to: false, expected: false },
    ];
    for (const { from, to, expected } of cases) {
      const moves = planAssignmentMove(
        [
          item("a", [
            { id: "from", checked: from },
            { id: "to", checked: to },
          ]),
        ],
        "from",
        "to"
      );
      expect(moves).toHaveLength(1);
      expect(moves[0].members).toEqual([{ id: "to", checked: expected }]);
      expect(moves[0].checked).toBe(expected);
      expect(moves[0].action).toBe("unassigned");
    }
  });

  it("leaves items without the source member untouched", () => {
    const moves = planAssignmentMove(
      [item("a", [{ id: "to", checked: true }]), item("b", []), item("c", [{ id: "other", checked: false }])],
      "from",
      "to"
    );
    expect(moves).toEqual([]);
  });

  it("normalizes legacy member shapes (bare id string and { memberId })", () => {
    const legacy = [
      item("a", ["from"] as unknown as PackItem["members"], true),
      item("b", [{ memberId: "from", checked: false }] as unknown as PackItem["members"]),
    ];
    const moves = planAssignmentMove(legacy, "from", "to");
    expect(moves.map((move) => move.members)).toEqual([[{ id: "to", checked: true }], [{ id: "to", checked: false }]]);
  });

  it("keeps the existing target position when both are assigned", () => {
    const moves = planAssignmentMove(
      [
        item("a", [
          { id: "from", checked: true },
          { id: "other", checked: false },
          { id: "to", checked: false },
        ]),
      ],
      "from",
      "to"
    );
    expect(moves[0].members).toEqual([
      { id: "other", checked: false },
      { id: "to", checked: true },
    ]);
  });

  it("merges repeated source/target entries but preserves unrelated repeats", () => {
    const moves = planAssignmentMove(
      [
        item("a", [
          { id: "from", checked: true },
          { id: "other", checked: true },
          { id: "other", checked: false },
        ]),
        item("b", [
          { id: "from", checked: false },
          { id: "from", checked: true },
          { id: "to", checked: false },
          { id: "to", checked: false },
        ]),
      ],
      "from",
      "to"
    );
    expect(moves[0].members).toEqual([
      { id: "to", checked: true },
      { id: "other", checked: true },
      { id: "other", checked: false },
    ]);
    expect(moves[0].checked).toBe(false);
    expect(moves[1].members).toEqual([{ id: "to", checked: true }]);
    expect(moves[1].action).toBe("unassigned");
  });

  it("handles an empty list and moving to the same member", () => {
    expect(planAssignmentMove([], "from", "to")).toEqual([]);
    expect(planAssignmentMove([item("a", [{ id: "from", checked: true }])], "from", "from")).toEqual([]);
  });

  it("recomputes the item checked state from all members", () => {
    const moves = planAssignmentMove(
      [
        item("a", [
          { id: "from", checked: true },
          { id: "other", checked: false },
        ]),
      ],
      "from",
      "to"
    );
    expect(moves[0].checked).toBe(false);
  });
});

describe("countAssignments", () => {
  it("counts assigned items per member, once per item", () => {
    const counts = countAssignments([
      item("a", [
        { id: "from", checked: false },
        { id: "to", checked: false },
      ]),
      item("b", [{ id: "from", checked: true }]),
      item("c", []),
    ]);
    expect(counts.get("from")).toBe(2);
    expect(counts.get("to")).toBe(1);
    expect(counts.get("other")).toBeUndefined();
  });
});
