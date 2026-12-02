/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MobileProfileContact } from "@/components/experts/MobileProfileContact";

test("does not offer contact for empty or invalid public contact methods", () => {
  render(
    <MobileProfileContact
      phone="invalid"
      inquiry={{ label: "연락", url: "javascript:alert(1)" }}
    />,
  );
  expect(screen.queryByRole("button", { name: "연락하기" })).toBeNull();
});

test("opening mobile contact reveals only valid contact methods", () => {
  const original = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  try {
    render(
      <MobileProfileContact phone="02-000-0000" email="profile@example.test" />,
    );
    expect(screen.queryByText("02-000-0000")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "연락하기" }));
    const links = within(
      screen.getByRole("dialog", { name: "연락하기" }),
    ).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "tel:020000000",
      "mailto:profile%40example.test",
    ]);
  } finally {
    if (original)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  }
});
