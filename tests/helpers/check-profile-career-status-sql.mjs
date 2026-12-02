// Synthetic in-memory PostgreSQL only; never connects to an application database.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { PGlite } = await import(
  pathToFileURL(
    resolve(
      "../introduction-sql-check/node_modules/@electric-sql/pglite/dist/index.js",
    ),
  ).href
);
const db = await PGlite.create();
let checks = 0;
function eq(a, b) {
  assert.deepEqual(a, b);
  checks++;
}
try {
  await db.exec("create role anon; create role authenticated;");
  await db.exec(
    await readFile(
      "supabase/migrations/20261202090000_profile_career_status.sql",
      "utf8",
    ),
  );
  for (const [period, expected] of [
    ["2025. 10. ~ 현재", "current"],
    ["2025년 10월 ~ 2026년 10월", "previous"],
    ["2025-10 ~ 2027-10", "current"],
    ["2025년 ~ 2026년", "current"],
    ["2026-12-01 ~ 2026-12-02", "current"],
    ["2026-12-01 ~ 2026-12-01", "previous"],
    ["2027-01 ~ 현재", null],
    ["2026-10 ~ 2025-01", null],
    ["2026-02-30 ~ 현재", null],
    ["오래전", null],
    ["", null],
    ["202510~202610", "previous"],
    ["2025–2026", "current"],
    ["2025-2026", "current"],
    ["25.10 ~ 현재", "current"],
    ["2025.01 - 2026.10", "previous"],
  ]) {
    const r = await db.query(
      "select public.profile_activity_career_status($1::jsonb,date '2026-12-02') status",
      [JSON.stringify({ category: "경력", period })],
    );
    eq(r.rows[0].status, expected);
  }
  const source = {
    id: "private-source",
    category: "경력",
    title: "기관",
    period: "2020.01 ~ 현재",
    organizer: "비공개 기관 정보",
    description: "비공개 설명",
    learning: "비공개 기록",
    presentation: {
      title: true,
      organizer: false,
      period: false,
      description: "hidden",
    },
  };
  const before = JSON.stringify(source);
  const [{ shown }] = (
    await db.query("select public.profile_activity_public($1::jsonb) shown", [
      before,
    ])
  ).rows;
  eq(shown.careerStatus, "current");
  eq(shown.title, "기관");
  for (const key of ["period", "organizer", "description", "learning"])
    eq(shown[key], "");
  eq(JSON.stringify(source), before);
  const allHidden = {
    ...source,
    presentation: { ...source.presentation, title: false },
  };
  eq(
    (
      await db.query(
        "select public.profile_activity_has_content($1::jsonb) visible",
        [JSON.stringify(allHidden)],
      )
    ).rows[0].visible,
    false,
  );
  eq(
    (
      await db.query(
        "select public.profile_activity_career_status($1::jsonb,date '2026-12-02') status",
        [JSON.stringify({ ...source, category: "교육·연수" })],
      )
    ).rows[0].status,
    null,
  );
  for (const name of [
    "profile_career_date_boundary(text,boolean)",
    "profile_activity_career_status(jsonb,date)",
    "profile_activity_public(jsonb)",
    "profile_activity_has_content(jsonb)",
  ])
    for (const role of ["anon", "authenticated"])
      eq(
        (
          await db.query(
            "select has_function_privilege($1,$2,'execute') allowed",
            [role, "public." + name],
          )
        ).rows[0].allowed,
        false,
      );
  await db.exec(
    await readFile("supabase/rollback/profile_career_status.sql", "utf8"),
  );
  const rolled = (
    await db.query("select public.profile_activity_public($1::jsonb) shown", [
      before,
    ])
  ).rows[0].shown;
  eq(rolled.period, "");
  eq("careerStatus" in rolled, false);
  eq(rolled.title, "기관");
  console.log(JSON.stringify({ checks, isolated: true, rollback: true }));
} finally {
  await db.close();
}
