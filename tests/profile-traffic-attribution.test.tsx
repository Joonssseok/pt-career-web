/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { SiteStatistics } from "@/components/SiteStatistics";
import { trackEvent } from "@/lib/analytics";
import { readShareSource } from "@/lib/traffic-sources";
import { ProfileTrafficPanel } from "@/app/admin/ProfileTrafficPanel";

let mockPath: string;
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));
jest.mock("@/lib/analytics", () => ({
  ...jest.requireActual("@/lib/analytics"),
  trackEvent: jest.fn(),
}));

test("uses only allowlisted share channels with one marker", () => {
  expect(readShareSource("?pt_source=qr-poster")).toBe("qr-poster");
  for (const query of [
    "?pt_source=unknown",
    "?pt_source=qr&pt_source=share",
    "?pt_source=internal",
    "?pt_source=constructor",
    "?pt_source=person%40example.com",
  ]) {
    expect(readShareSource(query)).toBeUndefined();
  }
});

test("attributes contact after a tab change to the opened QR and distinguishes internal navigation", () => {
  jest.mocked(trackEvent).mockClear();
  mockPath = "/experts/11111111-1111-4111-8111-111111111111";
  window.history.replaceState(null, "", mockPath + "?pt_source=qr-card");
  const example = (
    <>
      <SiteStatistics />
      <div data-profile-contact>
        <a href="tel:01000000000" onClick={(event) => event.preventDefault()}>
          연락하기
        </a>
      </div>
    </>
  );
  const { rerender } = render(example);
  expect(trackEvent).toHaveBeenCalledWith(
    "pageview",
    undefined,
    expect.objectContaining({ source: "qr-card" }),
  );

  window.history.replaceState(null, "", mockPath + "?tab=detail");
  fireEvent.click(screen.getByRole("link", { name: "연락하기" }));
  expect(trackEvent).toHaveBeenCalledWith(
    "contact",
    undefined,
    expect.objectContaining({ source: "qr-card" }),
  );

  mockPath = "/experts/22222222-2222-4222-8222-222222222222";
  window.history.pushState(null, "", mockPath);
  rerender(
    <>
      <SiteStatistics />
      <div data-profile-contact />
    </>,
  );
  expect(trackEvent).toHaveBeenLastCalledWith(
    "pageview",
    undefined,
    expect.objectContaining({ source: "internal" }),
  );
});

test("shows channel metrics and distinguishes missing configuration from zero visits", () => {
  const { rerender } = render(
    <ProfileTrafficPanel
      report={{
        status: "ready",
        rows: [{ source: "qr-card", visitors: 10, views: 12, contacts: 3 }],
      }}
    />,
  );
  expect(screen.getByRole("rowheader", { name: "실물 명함 QR" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "3" })).toBeVisible();
  rerender(
    <ProfileTrafficPanel report={{ status: "unavailable", rows: [] }} />,
  );
  expect(screen.getByText("유입 경로별 집계 연결 전입니다.")).toBeVisible();
});
