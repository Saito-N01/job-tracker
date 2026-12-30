import { expect, it } from "vitest";
import { allowedMoves } from "./status";
import type { Status } from "./types";

it.each<[Status, [string, string | undefined, string][]]>([
  ["considering", [
    ["screening", undefined, "書類選考へ進める"],
    ["interviewing", undefined, "面接へ進める"],
    ["offered", undefined, "内定へ進める"],
    ["closed", "withdrawn", "応募見送りで終了"],
  ]],
  ["screening", [
    ["interviewing", undefined, "面接へ進める"],
    ["offered", undefined, "内定へ進める"],
    ["closed", "rejected", "不合格で終了"],
    ["closed", "withdrawn", "選考辞退で終了"],
  ]],
  ["interviewing", [
    ["offered", undefined, "内定へ進める"],
    ["closed", "rejected", "不合格で終了"],
    ["closed", "withdrawn", "選考辞退で終了"],
  ]],
  ["offered", [["closed", "declined", "内定辞退で終了"]]],
  ["closed", []],
])("%s から選べる変更は、設計書の表どおり", (status, expected) => {
  expect(allowedMoves(status).map(({ to, reason, label }) => [to, reason, label])).toEqual(expected);
});
