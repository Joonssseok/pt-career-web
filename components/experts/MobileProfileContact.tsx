"use client";

import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
} from "react";
import { ExternalLinkButtons } from "@/components/profile-editor/ExternalLinksPreview";
import { normalizePostLink } from "@/lib/profile-post-document";
import {
  contactHref,
  type PublicContactInquiry,
} from "@/lib/profile-versions/contact-inquiry";
import styles from "./ExpertProfileView.module.css";

function isBackdropPress(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, top, right, bottom } =
    event.currentTarget.getBoundingClientRect();
  const { clientX, clientY } = event;
  return (
    clientX < left || clientX >= right || clientY < top || clientY >= bottom
  );
}

export function MobileProfileContact({
  phone,
  email,
  inquiry,
  externalLinks = [],
}: {
  phone?: string | null;
  email?: string;
  inquiry?: PublicContactInquiry["inquiry"];
  externalLinks?: ComponentProps<typeof ExternalLinkButtons>["links"];
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = useRef(false);
  const [open, setOpen] = useState(false);
  const phoneHref = contactHref("phone", phone ?? "");
  const emailHref = contactHref("email", email ?? "");
  const inquiryHref = contactHref("inquiry", inquiry?.url ?? "");
  const hasExternalLinks = externalLinks.some(({ url }) =>
    normalizePostLink(url),
  );
  if (!phoneHref && !emailHref && !inquiryHref && !hasExternalLinks)
    return null;

  return (
    <>
      <button
        type="button"
        className={styles.mobileContactButton}
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          heading.current?.focus({ preventScroll: true });
        }}
      >
        <span lang="en">contact</span>
      </button>
      <dialog
        id={id}
        ref={dialog}
        className={styles.mobileContactSheet}
        aria-labelledby={`${id}-title`}
        onPointerDown={(event) => {
          pressedBackdrop.current =
            event.button === 0 && isBackdropPress(event);
        }}
        onPointerCancel={() => {
          pressedBackdrop.current = false;
        }}
        onClick={(event) => {
          if (pressedBackdrop.current && isBackdropPress(event)) {
            event.currentTarget.close();
          }
          pressedBackdrop.current = false;
        }}
        onClose={() => setOpen(false)}
      >
        <div className={styles.mobileContactHeading}>
          <h2 id={`${id}-title`} ref={heading} lang="en" tabIndex={-1}>
            contact
          </h2>
          <form method="dialog">
            <button
              type="submit"
              className="sr-only end-0 focus-visible:not-sr-only"
            >
              닫기
            </button>
          </form>
        </div>
        {open && (
          <div className={styles.mobileContactLinks}>
            {phoneHref && (
              <a href={phoneHref} data-profile-contact>
                <strong>전화 연결</strong>
                <span>{phone}</span>
              </a>
            )}
            {emailHref && (
              <a href={emailHref} data-profile-contact>
                <strong>이메일 보내기</strong>
                <span>{email}</span>
              </a>
            )}
            {inquiryHref && (
              <a
                href={inquiryHref}
                data-profile-contact
                target="_blank"
                rel="noopener noreferrer"
              >
                <strong>{inquiry?.label || "문의 링크 열기"}</strong>
              </a>
            )}
            <ExternalLinkButtons links={externalLinks} />
          </div>
        )}
      </dialog>
    </>
  );
}
