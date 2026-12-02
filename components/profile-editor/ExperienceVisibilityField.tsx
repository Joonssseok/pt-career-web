"use client";
import { useId } from "react";
import styles from "./ExperienceVisibilityField.module.css";

export function ExperienceVisibilityField({
  value,
  years,
  onChange,
}: {
  value: boolean;
  years: number | null;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.heading}>
        <h3 id={`${id}-title`}>경력 공개</h3>
        <span>
          합산 경력{" "}
          <strong>{years === null ? "기간 미등록" : `${years}년`}</strong>
        </span>
      </div>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={value}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>총 경력 공개</span>
      </label>
      <p className={styles.feedback} role="status">
        {value
          ? years === null
            ? "기간이 있는 경력을 등록하면 합산해 표시합니다."
            : `프로필 카드에 ‘경력 ${years}년’이 표시됩니다.`
          : "프로필 카드에서 총 경력을 숨깁니다."}
      </p>
    </section>
  );
}
