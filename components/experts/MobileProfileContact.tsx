"use client";

import { useId, useRef, useState } from "react";
import {
  contactHref,
  type PublicContactInquiry,
} from "@/lib/profile-versions/contact-inquiry";
import styles from "./ExpertProfileView.module.css";

export function MobileProfileContact({
  phone,
  email,
  inquiry,
}: {
  phone?: string | null;
  email?: string;
  inquiry?: PublicContactInquiry["inquiry"];
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const phoneHref = contactHref("phone", phone ?? "");
  const emailHref = contactHref("email", email ?? "");
  const inquiryHref = contactHref("inquiry", inquiry?.url ?? "");
  if (!phoneHref && !emailHref && !inquiryHref) return null;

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
        }}
      >
        연락하기
      </button>
      <dialog
        id={id}
        ref={dialog}
        className={styles.mobileContactSheet}
        aria-labelledby={`${id}-title`}
        onClose={() => setOpen(false)}
      >
        <div className={styles.mobileContactHeading}>
          <h2 id={`${id}-title`}>연락하기</h2>
          <form method="dialog">
            <button type="submit" autoFocus>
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
          </div>
        )}
      </dialog>
    </>
  );
}
